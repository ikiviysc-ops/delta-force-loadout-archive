"""Public spreadsheet reader. Uses public anonymous data only; never stores credentials."""
import base64
import csv
import hashlib
import html
import http.cookiejar
import io
import ipaddress
import json
import re
import socket
import subprocess
import urllib.parse
import urllib.request
import zlib
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / '.local-data'
ALLOWED = ('docs.qq.com', 'kdocs.cn', 'feishu.cn', 'larksuite.com')
CODE = re.compile(r'([^\s<>"\x00-\x1f]{1,50}?)-(烽火地带|全面战场|黑潮爆破)-([A-Za-z0-9]{16,40})(?![A-Za-z0-9])')
EMBEDDED_CODE = re.compile(r'(?P<weapon>[^\s<>"|]{1,40}?)-(?P<mode>烽火地带|全面战场)-(?P<code>[A-Za-z0-9]{16,40})')
CODE_TOKEN = re.compile(r'[A-Za-z0-9]{16,40}')


def is_code(value):
    """Return true for the alphanumeric code shape used by public build tables."""
    token = str(value).strip()
    return bool(CODE_TOKEN.fullmatch(token) and re.search(r'[A-Za-z]', token))


WEAPON_SUFFIX = re.compile(r'\s*(?:突击步枪|战斗步枪|冲锋枪|射手步枪|狙击枪|机枪|轻机枪|霰弹枪|手枪|弓弩)$')
STRATEGY_LABELS = {'', '其它', '其他', '步枪', '冲锋枪', '机枪', '步枪', '射手步枪以及狙击步枪', '霰弹枪以及其它', '霰弹枪及其它'}
WEAPON_ALIASES = {
    'AR57': 'AR-57', 'AR58突击步枪': 'AR57', 'AR59突击步枪': 'AR57', '汤姆逊': '汤姆逊',
    'AS VAL': 'AS Val', 'AS VAL步枪': 'AS Val', 'ASH-12': 'ASH-12', 'Ash-12': 'ASH-12',
    'QBZ-95': 'QBZ-95', 'QBZ95': 'QBZ-95', 'SG-552': 'SG-552', 'SMG-45': 'SMG-45',
    'SR3M': 'SR-3M', 'SR25': 'SR-25', 'AK12': 'AK-12', 'MCX-LT': 'MCX-LT',
    'M82': '巴雷特', '沙鹰': '沙鹰', '杠杆': '杠杆', '杠杆步枪': '杠杆',
    '巴雷特': '巴雷特', 'PSG-1': 'PSG-1', 'SVCH': 'SVCH', '复合弓': '复合弓',
    '野牛': '野牛', '勇士': '勇士', '腾龙': '腾龙', 'M7战斗步枪': 'M7',
    'SMG45': 'SMG-45', 'MCX LT': 'MCX-LT', 'SG552': 'SG-552', 'AR-57': 'AR-57'
}
KNOWN_CATEGORIES = {
    '突击步枪': {'AN94','MDR','RM277','AR-57','AR57','M4A1','AK-12','AUG','K416','SCAR-H','AS Val','腾龙','K437','MK47','QBZ-95','MCX-LT','MCX LT','CAR-15','M16A4','AKM','AKS-74U','PTR-32','KC17','SR-3M','SG552','SG-552'},
    '冲锋枪': {'汤姆逊','QCQ171','MP7','勇士','SMG45','SMG-45','野牛','UZI','Vector','P90','MP5','MK4'},
    '射手步枪': {'SVCH','M14','PSG-1','SVD','Mini-14','VSS','SR-25','SR25','SKS','SR9','杠杆'}, 
    '狙击枪': {'M700','AWM','R93','SV-98','M82','巴雷特'}, '机枪': {'M250','PKM','QJB201','M249'},
    '霰弹枪': {'S12K','M1014','725','FS-12','M870'}, '手枪': {'沙鹰','沙漠之鹰','左轮','93R','M1911','G18'},
    '弓弩': {'复合弓','弓'}, '战斗步枪': {'M7','ASH-12','G3','SCAR-H'}
}
CATEGORY_LOOKUP = {weapon.lower(): category for category, names in KNOWN_CATEGORIES.items() for weapon in names}
CATEGORY_LOOKUP.update({key.lower(): CATEGORY_LOOKUP.get(value.lower(), '其他') for key, value in WEAPON_ALIASES.items()})


def canonical_weapon(label):
    value = re.sub(WEAPON_SUFFIX, '', str(label).strip()).strip(' ：:，,')
    value = re.sub(r'\s+(?:冲锋枪|步枪|手枪)$', '', value).strip()
    if value in STRATEGY_LABELS or not value or len(value) > 32 or any(word in value for word in ('每次使用', '链接', '排名', '提交', '金枪客', '保存好', '专栏', '改枪码大全', '移速流')):
        return ''
    if value.lower() in CATEGORY_LOOKUP:
        return WEAPON_ALIASES.get(value, value)
    return ''


def parse_wps_sheets(sheets):
    """Parse public WPS TSV copies with explicit fixed-width weapon/code columns.

    Full-fire workbook: 4 columns per weapon lane (weapon/style/code).
    Battlefield + high-control: 3 columns per lane (weapon/code/style).
    Black Tide: 4 columns per lane (weapon/code/price/style).
    Blank weapon cells inherit only a recent confirmed weapon in that same lane.
    """
    expected = {'烽火地带':'烽火地带', '全面战场':'全面战场', '高手版':'高操控方案', '高操控方案':'高操控方案', '黑潮爆破':'黑潮爆破'}
    output, warnings = [], []
    skipped = Counter()
    for sheet in sheets:
        label = str(sheet.get('name', '')).strip()
        mode = expected.get(label)
        if not mode:
            warnings.append(f'未知分页「{label}」未导入。')
            continue
        raw_rows = list(csv.reader(io.StringIO(sheet.get('tsv', ''), newline=''), delimiter='\t'))
        if not raw_rows:
            warnings.append(f'分页「{label}」没有单元格数据，已跳过。')
            continue
        width = max((len(row) for row in raw_rows), default=0)
        step, code_offset = (4, 2) if label == '烽火地带' else (3, 1) if label in ('全面战场', '高手版', '高操控方案') else (4, 1)
        lanes = range(0, width, step)
        anchors = {base: [] for base in lanes}
        category_by_lane = {}
        for row_num, row in enumerate(raw_rows):
            for base in lanes:
                if label == '烽火地带' and base == 4 and row_num == 53:
                    anchors[base].clear()
                cell = row[base].strip() if base < len(row) else ''
                if label == '烽火地带' and cell in ('步枪','冲锋枪','机枪','霰弹枪以及其它','射手步枪以及狙击步枪'):
                    category_by_lane[base] = '射手步枪' if '射手' in cell else '霰弹枪' if '霰弹' in cell else cell
                weapon = canonical_weapon(cell)
                if label == '烽火地带' and base == 4 and row_num >= 53:
                    explicit = re.fullmatch('满改腰射(M14|M7|SG-?552|SCAR-H)', cell, re.I)
                    if explicit:
                        weapon = canonical_weapon(explicit.group(1))
                    elif any(marker in cell for marker in ('金枪客','操控65','一根M16A4','腰射整活','真半改巨浪','S9已修复','0开镜速度PSG-1')):
                        weapon = ''
                    elif not weapon and cell:
                        embedded_name = re.match(r'^(M14|M7|SG-?552|SCAR-H)(?:\\b|战斗步枪)', cell, re.I)
                        if embedded_name:
                            weapon = canonical_weapon(embedded_name.group(1))
                if label == '烽火地带' and base == 4 and row_num >= 60 and base + 2 < len(row) and is_code(row[base + 2].strip()):
                    adjacent = canonical_weapon(row[base + 1])
                    if adjacent:
                        weapon = adjacent
                if weapon:
                    anchors[base].append((row_num, weapon))
            for base in lanes:
                code_col = base + code_offset
                if code_col >= len(row):
                    continue
                code = row[code_col].strip()
                if not is_code(code):
                    # Occasionally a page includes one clearly labeled, self-contained code.
                    if label == '烽火地带':
                        embedded = EMBEDDED_CODE.fullmatch(code)
                        weapon = canonical_weapon(embedded.group('weapon')) if embedded else ''
                        if embedded and weapon:
                            style_col = base + 1
                            desc = row[style_col].strip() if style_col < len(row) else ''
                            _add_wps_build(output, mode, weapon, embedded.group('code'), desc, '', warnings, label)
                    continue
                recent = [(seen, weapon) for seen, weapon in anchors[base] if 0 <= row_num - seen <= 9]
                weapon = recent[-1][1] if recent else ''
                if not weapon:
                    skipped[label] += 1
                    continue
                if label == '烽火地带':
                    desc = row[base + 1].strip() if base + 1 < len(row) else ''
                    price = ''
                    explicit = re.fullmatch(r'满改腰射(M14|M7|SG-?552|SCAR-H)', row[base].strip(), re.I) if base < len(row) else None
                    if explicit:
                        desc = '满改腰射'
                    if base == 4 and row_num >= 60 and canonical_weapon(row[base + 1] if base + 1 < len(row) else '') == weapon:
                        desc = '金枪客版' if row[base].strip() == '金枪客' else '基础方案'
                    if base == 4 and row_num >= 53 and not desc and row_num + 1 < len(raw_rows):
                        next_row = raw_rows[row_num + 1]
                        desc = next_row[base + 1].strip() if base + 1 < len(next_row) else ''
                elif label in ('全面战场', '高手版', '高操控方案'):
                    desc_col = base + 2
                    desc = row[desc_col].strip() if desc_col < len(row) else ''
                    price_col = base + 2 if label == '全面战场' else -1
                    price = (row[price_col].strip() if price_col < len(row) else '') if price_col >= 0 else ''
                else:
                    price = row[base + 2].strip() if base + 2 < len(row) else ''
                    desc = row[base + 3].strip() if base + 3 < len(row) else ''
                _add_wps_build(output, mode, weapon, code, desc, price, warnings, label, category_by_lane.get(base, ''))
        if not any(item['mode'] == mode for item in output):
            warnings.append(f'分页「{label}」没有可安全识别的改枪码，已跳过。')
        if skipped[label]:
            warnings.append(f'分页「{label}」有 {skipped[label]} 个代码无法归属到明确枪名，已跳过。')
    unique = {}
    for item in output:
        unique[item['id']] = item
    if not unique:
        raise ValueError('公开金山文档未包含可安全匹配的枪械名称与改枪码。')
    return list(unique.values()), warnings


def _add_wps_build(output, mode, weapon, code, description, price, warnings, sheet, category_hint=''):
    if not is_code(code):
        warnings.append(f'分页「{sheet}」有非标准代码，已跳过。')
        return
    desc = re.sub(r'\s+', ' ', str(description)).strip()
    embedded_price = re.match(r'^(\d{1,5}(?:\.\d+)?\s*(?:[wW万]))(?=\s|\S|$)', desc, re.I)
    if not price and embedded_price:
        price = embedded_price.group(1).strip()
        desc = desc[embedded_price.end():].strip()
    if price and not re.fullmatch(r'\d{1,5}(?:\.\d+)?\s*(?:[wW万])?', str(price), re.I):
        # A label in the price column is a style, not a fabricated cost.
        desc = (str(price).strip() + (' ' + desc if desc else '')).strip()
        price = ''
    category = CATEGORY_LOOKUP.get(weapon.lower(), category_hint if category_hint in KNOWN_CATEGORIES else '其他')
    identity = f'{mode}|{code}|{desc}'
    output.append({'id': hashlib.sha256(identity.encode()).hexdigest()[:20], 'weapon': weapon,
                   'code': code, 'mode': mode, 'category': category,
                   'style': desc or '基础方案', 'tier': '', 'price': str(price).strip()})


def valid_url(url):
    p = urllib.parse.urlparse(url)
    if p.scheme != 'https' or p.port not in (None, 443) or p.username or p.password or not p.hostname or not any(p.hostname == h or p.hostname.endswith('.' + h) for h in ALLOWED):
        raise ValueError('仅支持腾讯文档、金山文档和飞书的 HTTPS 公开表格链接')
    proxy = urllib.parse.urlsplit(urllib.request.getproxies().get('https', ''))
    remote_dns = proxy.hostname in ('127.0.0.1', 'localhost', '::1')
    for entry in socket.getaddrinfo(p.hostname, 443, type=socket.SOCK_STREAM):
        address = ipaddress.ip_address(entry[4][0])
        fake_ip = address.version == 4 and address in ipaddress.ip_network('198.18.0.0/15')
        if not address.is_global and not (remote_dns and fake_ip):
            raise ValueError('目标不是公网地址')
    return p


class SafeRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        valid_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


class Session:
    def __init__(self):
        self.opener = urllib.request.build_opener(SafeRedirect(), urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def fetch(self, url, referer=None):
        valid_url(url)
        headers = {'User-Agent': 'Mozilla/5.0', 'Accept': 'text/html,application/json,*/*'}
        if referer:
            headers['Referer'] = referer
        with self.opener.open(urllib.request.Request(url, headers=headers), timeout=20) as response:
            payload = response.read(8_000_001)
            if len(payload) > 8_000_000:
                raise ValueError('表格响应超过 8 MB')
            return response.geturl(), payload


def fetch(url):
    return Session().fetch(url)


def varint(data, pos):
    number = shift = 0
    while pos < len(data) and shift < 70:
        value = data[pos]
        pos += 1
        number |= (value & 127) << shift
        shift += 7
        if value < 128:
            return number, pos
    raise ValueError('无效的 protobuf varint')


def wire(data):
    fields, pos = [], 0
    while pos < len(data):
        tag, pos = varint(data, pos)
        field, kind = tag >> 3, tag & 7
        if not field:
            raise ValueError('无效 protobuf 字段')
        if kind == 0:
            value, pos = varint(data, pos)
        elif kind in (1, 5, 2):
            if kind == 2:
                size, pos = varint(data, pos)
            else:
                size = 8 if kind == 1 else 4
            value = data[pos:pos + size]
            pos += size
        else:
            raise ValueError('不支持的 protobuf 类型')
        if pos > len(data):
            raise ValueError('protobuf 已截断')
        fields.append((field, kind, value))
    return fields


def many(data, field):
    return [value for key, _, value in wire(data) if key == field]


def one(data, field, default=b''):
    return next(iter(many(data, field)), default)


def tencent_rows(encoded):
    decoder = zlib.decompressobj()
    raw = decoder.decompress(base64.b64decode(encoded), 16_000_001)
    if len(raw) > 16_000_000 or not decoder.eof:
        raise ValueError('腾讯表格数据过大或压缩格式无效')
    cells = {}
    for root in many(raw, 1):
        for operation in many(root, 5):
            for sheet in many(operation, 19):
                pool = [one(item, 1).decode('utf-8') for item in many(one(sheet, 5), 1)]
                for cell in many(sheet, 6):
                    row, col = one(cell, 1, 0), one(cell, 2, 0)
                    value = one(cell, 3)
                    if row > 10000 or col > 500:
                        continue
                    if one(value, 1, 0) == 4:
                        index = one(one(value, 2), 1, 0)
                        if index < len(pool):
                            cells[row, col] = pool[index]
    rows = []
    for row in sorted({r for r, c in cells}):
        width = max(c for r, c in cells if r == row) + 1
        rows.append([cells.get((row, col), '') for col in range(width)])
    return rows


def rows_from(payload):
    text = payload.decode('utf-8-sig', 'replace')
    try:
        value = json.loads(text)
        def walk(obj):
            if isinstance(obj, list) and obj and all(isinstance(x, list) for x in obj):
                return obj
            if isinstance(obj, dict):
                for key in ('rows', 'values', 'data'):
                    result = walk(obj.get(key))
                    if result:
                        return result
            return []
        return walk(value)
    except ValueError:
        pass
    if '<html' in text.lower() or '<!doctype' in text.lower():
        rows = []
        for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', text, re.I | re.S):
            rows.append([html.unescape(re.sub('<[^>]+>', '', cell)).strip() for cell in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>', row, re.I | re.S)])
        return rows
    return list(csv.reader(io.StringIO(text)))


def normalize(rows, mode_hint=''):
    output = []
    for row in rows:
        values = [str(x).strip() for x in row]
        for col, value in enumerate(values):
            for match in CODE.finditer(value):
                prefix, mode, suffix = match.groups()
                if not is_code(suffix):
                    continue
                category = next((c for c in ('突击步枪','战斗步枪','冲锋枪','射手步枪','狙击枪','轻机枪','霰弹枪','手枪','弓弩') if prefix.endswith(c)), '其他')
                weapon = prefix[:-len(category)] if category != '其他' else prefix
                nearby = values[max(0, col - 4):col]
                tier = next((x.upper() for x in nearby if re.fullmatch(r'T\d+', x, re.I)), '')
                price = next((x for x in nearby if re.fullmatch(r'\d+(?:\.\d+)?\s*[wW万]', x)), '')
                style = values[col - 1] if col and values[col - 1] not in (tier, price, weapon) else ''
                code = match.group(0)
                display_mode = mode_hint if mode_hint and ('操控' in mode_hint or '爆破' in mode_hint) else mode
                identity = f'{display_mode}|{code}|{style}'
                output.append({'id': hashlib.sha256(identity.encode()).hexdigest()[:20], 'weapon': weapon, 'code': code, 'mode': display_mode, 'category': category, 'style': style or '基础方案', 'tier': tier, 'price': price})
    unique = {item['id']: item for item in output}
    if not unique:
        raise ValueError('公开响应中没有可识别的三角洲改枪码。请确认表格允许公开读取，并包含完整的“枪名-模式-代码”。')
    return list(unique.values())


def read_table(url):
    session = Session()
    requested = valid_url(url)
    final, payload = session.fetch(url)
    parsed = valid_url(final)
    warnings = []
    if parsed.hostname == 'docs.qq.com' and '/sheet/' in parsed.path:
        doc = parsed.path.rstrip('/').rsplit('/', 1)[-1]
        query = urllib.parse.parse_qs(parsed.query)
        def open_tab(tab):
            endpoint = 'https://docs.qq.com/dop-api/opendoc?' + urllib.parse.urlencode({'id': doc, 'tab': tab, 'normal': 1, 'outformat': 1, 'wb': 1})
            _, content = session.fetch(endpoint, referer=final)
            result = json.loads(content)
            if not result.get('clientVars', {}).get('privilegeAttribute', {}).get('can_read'):
                raise ValueError('此腾讯文档需要登录或没有公开读取权限')
            return result
        initial = open_tab(query.get('tab', [''])[0])
        client = initial['clientVars']
        collab = client['collab_client_vars']
        tabs = [tab for group in collab.get('header', []) for tab in group.get('d', []) if tab.get('type') == 'grid' and not tab.get('hidden')]
        if len(tabs) > 20:
            warnings.append('表格分页超过 20 个，仅读取前 20 个分页。')
        builds = []
        for tab in tabs[:20] or [{'id': collab.get('padSubId', ''), 'name': ''}]:
            result = initial if tab['id'] == collab.get('padSubId') else open_tab(tab['id'])
            cv = result['clientVars']['collab_client_vars']
            if cv.get('isChunked'):
                raise ValueError('此表格采用分块加载，目前无法完整读取；请提供较小的公开表格或导出版本')
            values = cv['initialAttributedText']['text'][0]
            rows = tencent_rows(values['related_sheet'])
            try:
                tab_name = tab.get('name', '')
                mode_hint = '高操控方案' if '高操控' in tab_name else '黑潮爆破' if '爆破' in tab_name else '全面战场' if '全面战场' in tab_name else '烽火地带' if '全枪械方案' in tab_name else ''
                builds.extend(normalize(rows, mode_hint))
            except ValueError:
                warnings.append(f'分页「{tab.get("name", "")}」未识别到完整改枪码，已跳过。')
        if not builds:
            raise ValueError('表格可公开读取，但没有识别到完整改枪码')
        return client.get('title', '腾讯文档导入表'), list({b['id']: b for b in builds}.values()), warnings
    if requested.hostname == 'www.kdocs.cn' and requested.path.startswith('/l/'): 
        import shutil
        node = shutil.which('node')
        if not node or not (ROOT / 'node_modules' / 'playwright-core').is_dir():
            raise ValueError('读取金山公开表格需要安装 Node.js 与 Chromium：在项目中运行 npm install；本次未导入。')
        try:
            completed = subprocess.run([node, str(ROOT / 'scripts' / 'kdocs_reader.cjs'), url], cwd=str(ROOT), capture_output=True, text=True, timeout=130, check=False)
        except subprocess.TimeoutExpired:
            raise ValueError('金山公开表格读取超时；本次未导入。')
        if completed.returncode:
            reason = completed.stderr.strip()
            if reason == 'chrome':
                raise ValueError('读取金山公开表格需要本机已安装的 Google Chrome；本次未导入。')
            if reason == 'large':
                raise ValueError('金山文档工作簿超出安全读取上限；本次未导入。')
            raise ValueError('无法通过访客方式读取此金山文档的公开工作表；请检查分享权限或稍后重试。本次未导入。')
        try:
            workbook = json.loads(completed.stdout)
            builds, warnings = parse_wps_sheets(workbook.get('sheets', []))
        except (ValueError, KeyError, TypeError, json.JSONDecodeError):
            raise ValueError('无法识别金山文档的公开工作表结构；本次未导入。')
        return workbook.get('title', '金山文档导入表'), builds, warnings
    rows = rows_from(payload)
    if not rows:
        provider = '飞书' if 'feishu' in parsed.hostname or 'larksuite' in parsed.hostname else '金山文档'
        raise ValueError(f'{provider}链接未公开返回单元格数据，可能需要登录或通过官方授权读取；本次未导入。')
    return parsed.hostname + ' 导入表', normalize(rows), warnings
