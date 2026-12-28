#!/usr/bin/env python3
"""
Selectively extracts the official Lobotomy Corporation Employee Work Note (clipboard)
and Work Pen sprites directly from `Sorted Image Files for LobCorp/Employee Clothes and Weapons/
skeleton-resources.assets-2438.png` inside `/tmp/lobcorp_assets.zip` into:
  - public/assets/lobcorp/ui/work_note.png
  - public/assets/lobcorp/ui/work_pen.png
"""

import io
import os
import zipfile
from PIL import Image

ZIP_PATH = '/tmp/lobcorp_assets.zip'
ATLAS_PATH = 'Sorted Image Files for LobCorp/Employee Clothes and Weapons/skeleton-resources.assets-2438.png'
OUT_DIR = '/home/antigravity/aki-sato-portfolio/public/assets/lobcorp/ui'


def crop_tight_region(im: Image.Image, search_box: tuple[int, int, int, int]) -> Image.Image:
    sub = im.crop(search_box)
    alpha = sub.split()[3].point(lambda p: 255 if p >= 15 else 0)
    bbox = alpha.getbbox()
    if not bbox:
        raise RuntimeError(f'No opaque pixels found in {search_box}')
    return sub.crop(bbox)


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    with zipfile.ZipFile(ZIP_PATH, 'r') as zf:
        atlas = Image.open(io.BytesIO(zf.read(ATLAS_PATH))).convert('RGBA')

    # Exact regions in skeleton-resources.assets-2438.png (2048x2048):
    # Red-bordered clipboard/work note around (310..460, 770..910)
    work_note = crop_tight_region(atlas, (300, 760, 470, 920))
    # Yellow/black writing pen around (1100..1220, 1300..1400)
    work_pen = crop_tight_region(atlas, (1100, 1290, 1220, 1410))

    note_out = os.path.join(OUT_DIR, 'work_note.png')
    pen_out = os.path.join(OUT_DIR, 'work_pen.png')
    work_note.save(note_out, optimize=True)
    work_pen.save(pen_out, optimize=True)

    print(f'Extracted {note_out} size={work_note.size}')
    print(f'Extracted {pen_out} size={work_pen.size}')


if __name__ == '__main__':
    main()
