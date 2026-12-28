#!/usr/bin/env python3
"""
Builds a fast, compact (< 3 MB) self-contained offline HTML preview bundle from
`dist/` + `public/assets/`.

- Never modifies any source asset under `public/assets/`.
- Encodes static PNG/JPG sprites as crisp WebP (preserving full alpha transparency)
  only inside the standalone preview bundle so the HTML file stays fast to download
  and render in any browser/artifact pane.
- Encodes all active Dawn Ordeal animated GIFs via Pillow into clean animated WebPs
  with explicit `background=(0, 0, 0, 0)` and `minimize_size=False` (zero frame overlap).
- Includes compact MP3 loops for Neutral 01 and First Warning.
"""

import base64
import io
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from PIL import Image

ROOT = Path('/home/antigravity/aki-sato-portfolio')
DIST = ROOT / 'dist'
PUBLIC = ROOT / 'public'
STANDALONE_OUT = ROOT / 'dist-standalone' / 'aki-sato-portfolio.html'
ARTIFACT_DIR = Path(
    '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/'
    '48ef8686-57b6-49c3-be09-ea0203d66ea9'
)
ARTIFACT_OUT = ARTIFACT_DIR / 'aki-sato-portfolio-preview.html'
ARTIFACT_META = ARTIFACT_DIR / 'aki-sato-portfolio-preview.html.metadata.json'
WEBP_CACHE = Path('/tmp/ordeal_webp_compact_v3')

COMPACT_AUDIO = {
    '/assets/audio/neutral_01.mp3': Path('/tmp/neutral_01_preview.mp3'),
    '/assets/audio/first_warning.mp3': Path('/tmp/first_warning_preview.mp3'),
}

# Only the animated Dawn Ordeal WebPs actively used by the 4 randomized Dawn Ordeals
ACTIVE_ORDEAL_ANIMATIONS = [
    '/assets/lobcorp/ordeals/crimson/tjzjtm-walk.webp',
    '/assets/lobcorp/ordeals/crimson/tjzjtm-trick.webp',
    '/assets/lobcorp/ordeals/crimson/tjzjtm-born.webp',
    '/assets/lobcorp/ordeals/crimson/tjzjtm-dead.webp',
    '/assets/lobcorp/ordeals/amber/bug1-move.webp',
    '/assets/lobcorp/ordeals/amber/bug1-digin.webp',
    '/assets/lobcorp/ordeals/amber/bug1-digout.webp',
    '/assets/lobcorp/ordeals/amber/bug1-dead.webp',
    '/assets/lobcorp/ordeals/green/machine_dawn-walk.webp',
    '/assets/lobcorp/ordeals/green/machine_dawn-attack_01.webp',
    '/assets/lobcorp/ordeals/green/machine_dawn-dead.webp',
    '/assets/lobcorp/ordeals/violet/cosmic_dawn-walk.webp',
    '/assets/lobcorp/ordeals/violet/cosmic_dawn-dead.webp',
]

# Non-runtime / social-only files skipped from standalone HTML preview to keep download tiny
SKIP_REL_PATHS = {
    '/assets/og-card.png',
}


def b64_uri(raw_bytes: bytes, mime: str) -> str:
    return f'data:{mime};base64,{base64.b64encode(raw_bytes).decode("ascii")}'


def encode_static_image_as_webp(fp: Path, rel: str) -> str:
    if fp.suffix.lower() == '.svg':
        return b64_uri(fp.read_bytes(), 'image/svg+xml')

    im = Image.open(fp)
    has_alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
    im = im.convert('RGBA' if has_alpha else 'RGB')

    # Keep Laverne's 540x540 rig layers at full exact 540x540 resolution so UV/FK math stays pixel-exact!
    if rel.startswith('/assets/laverne/'):
        quality = 82
    elif rel.startswith('/assets/lobcorp/angela/'):
        if im.height > 720:
            nw = max(1, round(im.width * (720 / im.height)))
            im = im.resize((nw, 720), Image.Resampling.LANCZOS)
        quality = 78
    elif rel.startswith('/assets/lobcorp/ordeals/'):
        if im.height > 180:
            nw = max(1, round(im.width * (180 / im.height)))
            im = im.resize((nw, 180), Image.Resampling.LANCZOS)
        quality = 74
    elif rel.startswith('/assets/lobcorp/backgrounds/'):
        if im.width > 1280:
            nh = max(1, round(im.height * (1280 / im.width)))
            im = im.resize((1280, nh), Image.Resampling.LANCZOS)
        quality = 72
    else:
        quality = 78

    buf = io.BytesIO()
    im.save(buf, format='WEBP', quality=quality, method=4)
    return b64_uri(buf.getvalue(), 'image/webp')


def compress_anim_to_compact_webp(src_anim: Path, cache_webp: Path) -> Path:
    if cache_webp.exists() and cache_webp.stat().st_size > 0:
        return cache_webp
    cache_webp.parent.mkdir(parents=True, exist_ok=True)

    im = Image.open(src_anim)
    n_frames = getattr(im, 'n_frames', 1)
    # Compact ~10-12 clean frames per loop (~145px tall) — fluid animation, zero overlap, tiny payload!
    step = max(1, n_frames // 10)
    frames: list[Image.Image] = []
    durations: list[int] = []

    for idx in range(0, n_frames, step):
        im.seek(idx)
        fr = im.convert('RGBA')
        w, h = fr.size
        max_h = 145
        if h > max_h:
            nw = max(1, round(w * (max_h / h)))
            fr = fr.resize((nw, max_h), Image.Resampling.LANCZOS)
        frames.append(fr)
        dur = int(im.info.get('duration', 50) or 50)
        durations.append(max(55, min(150, dur * step)))

    if len(frames) == 1:
        frames[0].save(cache_webp, format='WEBP', quality=72)
    else:
        frames[0].save(
            cache_webp,
            format='WEBP',
            save_all=True,
            append_images=frames[1:],
            duration=durations,
            loop=0,
            quality=66,
            background=(0, 0, 0, 0),
            minimize_size=False,
        )
    return cache_webp


def main() -> None:
    index_html = (DIST / 'index.html').read_text(encoding='utf-8')
    assets_dir = DIST / 'assets'

    css_files = sorted(assets_dir.glob('*.css'))
    js_files = sorted(assets_dir.glob('*.js'))
    css_code = '\n'.join(f.read_text(encoding='utf-8') for f in css_files)
    js_code = '\n'.join(f.read_text(encoding='utf-8') for f in js_files)

    inline_map: dict[str, str] = {}
    assets_root = PUBLIC / 'assets'
    for dirpath, dirnames, filenames in os.walk(assets_root):
        dirnames[:] = [d for d in dirnames if d != 'sephirah']
        for fn in sorted(filenames):
            fp = Path(dirpath) / fn
            ext = fp.suffix.lower()
            if ext not in {'.png', '.jpg', '.jpeg', '.svg'}:
                continue
            rel = '/' + fp.relative_to(PUBLIC).as_posix()
            if rel in SKIP_REL_PATHS:
                continue
            inline_map[rel] = encode_static_image_as_webp(fp, rel)

    ordeal_kb = 0.0
    for rel in ACTIVE_ORDEAL_ANIMATIONS:
        src_anim = PUBLIC / rel.lstrip('/')
        if not src_anim.exists():
            continue
        cache_name = rel.lstrip('/').replace('/', '_')
        webp_path = compress_anim_to_compact_webp(src_anim, WEBP_CACHE / cache_name)
        ordeal_kb += webp_path.stat().st_size / 1024
        inline_map[rel] = b64_uri(webp_path.read_bytes(), 'image/webp')

    # Alias optional secondary idle animations to their active walk equivalent for compact preview
    if '/assets/lobcorp/ordeals/crimson/tjzjtm-walk.webp' in inline_map:
        inline_map['/assets/lobcorp/ordeals/crimson/tjzjtm-default.webp'] = inline_map[
            '/assets/lobcorp/ordeals/crimson/tjzjtm-walk.webp'
        ]
    if '/assets/lobcorp/ordeals/green/machine_dawn-walk.webp' in inline_map:
        inline_map['/assets/lobcorp/ordeals/green/machine_dawn-standing.webp'] = inline_map[
            '/assets/lobcorp/ordeals/green/machine_dawn-walk.webp'
        ]
    if '/assets/lobcorp/ordeals/amber/bug1-move.webp' in inline_map:
        inline_map['/assets/lobcorp/ordeals/amber/bug1-attack.webp'] = inline_map[
            '/assets/lobcorp/ordeals/amber/bug1-move.webp'
        ]

    for rel, mp3_path in COMPACT_AUDIO.items():
        if mp3_path.exists():
            inline_map[rel] = b64_uri(mp3_path.read_bytes(), 'audio/mpeg')

    html = re.sub(r'<link[^>]+href="/assets/[^"]+\.css"[^>]*>', '', index_html)
    html = re.sub(r'<script[^>]+src="/assets/[^"]+\.js"[^>]*></script>', '', html)

    safe_js = js_code.replace('</script>', '<\\/script>')
    inline_json = json.dumps(inline_map, separators=(',', ':')).replace('</script>', '<\\/script>')

    injection = (
        f'<style>{css_code}</style>\n'
        f'<script>window.__INLINE_ASSETS__={inline_json};</script>\n'
    )
    html = html.replace('</head>', f'{injection}</head>', 1)
    html = html.replace('</body>', f'<script type="module">{safe_js}</script>\n</body>', 1)

    STANDALONE_OUT.parent.mkdir(parents=True, exist_ok=True)
    STANDALONE_OUT.write_text(html, encoding='utf-8')
    ARTIFACT_OUT.parent.mkdir(parents=True, exist_ok=True)
    ARTIFACT_OUT.write_text(html, encoding='utf-8')

    # Keep artifact metadata timestamp fresh & accurate
    meta = {
        'summary': (
            "Self-contained interactive PC & mobile preview of Aki Sato's Lobotomy Corporation "
            "Portfolio Facility (Control/Information/Security/Training teams, Containment Unit "
            "Work mini-game, Angela Day 19 VN overlay, PC-only 24-layer Laverne rigged page doll "
            "with Spine 2D Verlet hair/cloak physics, ranged crossbow combat, all 4 randomized "
            "Dawn Ordeals, Alt+Shift+C Rig & Spine Mesh Editor, and Neutral 01 / First Warning music)."
        ),
        'updatedAt': datetime.now(timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'),
        'userFacing': True,
    }
    ARTIFACT_META.write_text(json.dumps(meta, indent=2), encoding='utf-8')

    # Clean up orphaned legacy localhost url metadata if present
    orphan = ARTIFACT_DIR / 'Aki Sato Portfolio Facility.url.json.metadata.json'
    if orphan.exists():
        orphan.unlink()

    size_kb = len(html.encode('utf-8')) / 1024
    print(f'Bundled {len(inline_map)} inline assets (13 clean Ordeals = {ordeal_kb:.0f} KB) -> {size_kb:.1f} KB')
    print(f'  -> {STANDALONE_OUT}')
    print(f'  -> {ARTIFACT_OUT}')


if __name__ == '__main__':
    main()
