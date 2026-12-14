#!/usr/bin/env python3
"""Cache and resize public weapon artwork used by this static site.

Run: python3 -m pip install Pillow && python3 scripts/sync_weapon_images.py
Source URLs live in data/weapon-images.json. No API key is required.
"""
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
from pathlib import Path
import json
import re
import urllib.request
from urllib.parse import urlparse

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / 'assets' / 'weapons'
SOURCE_PAGE = 'https://fpsmeta.gg/delta-force-meta'
COMMUNITY_SOURCE_PAGE = 'https://delta-force-builds.onrender.com/'


def source_page_for(source):
    host = urlparse(source).netloc
    if host == 'ik.imagekit.io':
        return COMMUNITY_SOURCE_PAGE
    if host == 'cdn.dfgqm.com':
        return 'https://www.dfgqm.com/en/weapons'
    return SOURCE_PAGE


def sync(item):
    name, source = item
    slug = re.sub(r'[^a-z0-9]+', '-', name.lower()).strip('-')
    dest = DEST / f'{slug}.webp'
    source_page = source_page_for(source)
    if not dest.exists():
        request = urllib.request.Request(source, headers={
            'User-Agent': 'Mozilla/5.0',
            'Referer': source_page,
        })
        with urllib.request.urlopen(request, timeout=35) as response:
            image = Image.open(BytesIO(response.read())).convert('RGBA')
        bounds = image.getchannel('A').getbbox()
        if not bounds:
            raise ValueError(f'Empty image: {name}')
        image = image.crop(bounds)
        scale = min(2, 880 / image.width, 330 / image.height)
        if scale > 1:
            image = image.resize((round(image.width * scale), round(image.height * scale)), Image.Resampling.LANCZOS)
        else:
            image.thumbnail((880, 330), Image.Resampling.LANCZOS)
        canvas = Image.new('RGBA', (960, 400))
        canvas.alpha_composite(image, ((960 - image.width) // 2, (400 - image.height) // 2))
        canvas.save(dest, 'WEBP', quality=85, method=6)
    return name, {
        'src': f'./assets/weapons/{dest.name}',
        'width': 960,
        'height': 400,
        'sourceUrl': source,
        'sourcePage': source_page,
    }


def main():
    sources = json.loads((ROOT / 'data' / 'weapon-images.json').read_text())
    DEST.mkdir(parents=True, exist_ok=True)
    results, failures = {}, []
    with ThreadPoolExecutor(max_workers=5) as pool:
        futures = {name: pool.submit(sync, (name, source)) for name, source in sources.items()}
        for name, future in futures.items():
            try:
                key, value = future.result()
                results[key] = value
            except Exception as error:
                failures.append(f'{name}: {error}')
    manifest = ROOT / 'data' / 'weapon-assets.json'
    if manifest.exists():
        previous = json.loads(manifest.read_text())
        # Keep verified cached images if the upstream source is temporarily unavailable.
        results = {**{k: v for k, v in previous.items() if k in sources}, **results}
    manifest.write_text(json.dumps(results, ensure_ascii=False, indent=2) + '\n')
    print(f'{len(results)} weapon images cached; {sum(p.stat().st_size for p in DEST.glob("*.webp")) / 1024:.0f} KiB total.')
    for failure in failures:
        print(f'Failed: {failure}')
    if failures:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
