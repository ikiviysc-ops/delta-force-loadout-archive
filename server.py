#!/usr/bin/env python3
"""Run the armory and public spreadsheet API: python3 server.py."""
import argparse
import hashlib
import json
import os
import re
import threading
import urllib.parse
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from scripts.table_import import DATA, ROOT, read_table, valid_url

LOCK = threading.Lock()


def bundled_table_entries():
    manifest = ROOT / 'data' / 'tables.json'
    if not manifest.exists():
        return []
    try:
        entries = json.loads(manifest.read_text())
    except (OSError, json.JSONDecodeError):
        return []
    if not isinstance(entries, list):
        return []
    bundled = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        table_id = entry.get('id')
        data_url = entry.get('dataUrl')
        if not isinstance(table_id, str) or not re.fullmatch(r'tbl_[a-f0-9]+', table_id):
            continue
        if data_url != f'./data/tables/{table_id}.json' or not (ROOT / 'data' / 'tables' / f'{table_id}.json').is_file():
            continue
        bundled.append({**entry, 'dataUrl': f'/api/tables/{table_id}'})
    return bundled


def table_list():
    path = DATA / 'tables.json'
    imported = json.loads(path.read_text()) if path.exists() else []
    by_id = {entry['id']: entry for entry in bundled_table_entries()}
    if isinstance(imported, list):
        by_id.update({entry['id']: entry for entry in imported if isinstance(entry, dict) and isinstance(entry.get('id'), str)})
    return list(by_id.values())


def table_builds(table_id):
    stored = DATA / f'{table_id}.json'
    if stored.is_file():
        return json.loads(stored.read_text())
    if any(entry['id'] == table_id for entry in bundled_table_entries()):
        bundled = ROOT / 'data' / 'tables' / f'{table_id}.json'
        if bundled.is_file():
            return json.loads(bundled.read_text())
    return None


def save_json(path, value):
    temporary = path.with_suffix('.tmp')
    temporary.write_text(json.dumps(value, ensure_ascii=False, indent=2))
    temporary.replace(path)


def import_table(url):
    valid_url(url)
    name, builds, warnings = read_table(url)
    tid = 'tbl_' + hashlib.sha256(url.encode()).hexdigest()[:16]
    table = {'id': tid, 'name': name, 'sourceUrl': url, 'dataUrl': '/api/tables/' + tid}
    with LOCK:
        DATA.mkdir(exist_ok=True)
        tables = [entry for entry in table_list() if entry['id'] != tid] + [table]
        save_json(DATA / (tid + '.json'), builds)
        save_json(DATA / 'tables.json', tables)
    return {'table': table, 'builds': builds, 'warnings': warnings}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def origin_allowed(self):
        origin = self.headers.get('Origin')
        if not origin:
            return True
        configured = {
            item.strip().rstrip('/')
            for item in os.environ.get('IKIVIY_ALLOWED_ORIGINS', '').split(',')
            if item.strip()
        }
        if origin.rstrip('/') in configured:
            return True
        hostname = urllib.parse.urlsplit('http://' + self.headers.get('Host', '')).hostname
        parsed = urllib.parse.urlsplit(origin)
        return parsed.scheme in ('http', 'https') and parsed.hostname == hostname

    def end_headers(self):
        if self.origin_allowed() and self.headers.get('Origin'):
            self.send_header('Access-Control-Allow-Origin', self.headers['Origin'])
            self.send_header('Vary', 'Origin')
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    def respond(self, status, obj):
        content = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(content)))
        self.end_headers()
        self.wfile.write(content)

    def do_OPTIONS(self):
        self.send_response(204 if self.origin_allowed() else 403)
        self.end_headers()

    def do_GET(self):
        path = urllib.parse.urlsplit(self.path).path
        if path == '/api/tables':
            with LOCK:
                return self.respond(200, table_list())
        match = re.fullmatch(r'/api/tables/(tbl_[a-f0-9]+)', path)
        if match:
            with LOCK:
                builds = table_builds(match[1])
                return self.respond(200, builds) if builds is not None else self.respond(404, {'error': '表格不存在'})
        if path.startswith('/api/'):
            return self.respond(404, {'error': '接口不存在'})
        decoded = urllib.parse.unquote(path)
        if any(part.startswith('.') for part in decoded.split('/') if part) or decoded.lstrip('/').split('/')[0] in ('scripts', 'tests', 'server.py', 'node_modules'):
            return self.respond(404, {'error': 'not found'})
        return super().do_GET()

    def do_POST(self):
        if self.path != '/api/import-table':
            return self.respond(404, {'error': '接口不存在'})
        if not self.origin_allowed():
            return self.respond(403, {'error': '请求来源无效'})
        try:
            length = int(self.headers.get('Content-Length', 0))
            if not 0 < length < 10000 or self.headers.get_content_type() != 'application/json':
                raise ValueError('请求格式无效')
            data = json.loads(self.rfile.read(length))
            url = data.get('url') if isinstance(data, dict) else None
            if not isinstance(url, str) or len(url) > 4096:
                raise ValueError('表格链接无效')
            return self.respond(200, import_table(url.strip()))
        except ValueError as error:
            return self.respond(400, {'error': str(error)})
        except Exception:
            return self.respond(502, {'error': '在线表格暂时无法读取，请检查公开访问权限或稍后再试。'})

    def log_message(self, *args):
        pass


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=int(os.environ.get('PORT', '4173')))
    args = parser.parse_args()
    ThreadingHTTPServer(('0.0.0.0', args.port), Handler).serve_forever()
