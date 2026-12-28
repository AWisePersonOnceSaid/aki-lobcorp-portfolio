#!/usr/bin/env python3
"""
Selectively extract Dawn Ordeal enemy sprites directly from the LobCorp archive
into public/assets/lobcorp/ordeals/ without unzipping the full 697 MB archive.

Outputs:
  - public/assets/lobcorp/ordeals/crimson_dawn.png  (assembled Crimson Dawn Clown)
  - public/assets/lobcorp/ordeals/purple_dawn.png   (trimmed Purple Ordeal Eye)
"""

import io
import os
import zipfile
from PIL import Image

ZIP_PATH = '/tmp/lobcorp_assets.zip'
OUT_DIR = '/home/antigravity/aki-sato-portfolio/public/assets/lobcorp/ordeals'


def extract_ordeals() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)

    with zipfile.ZipFile(ZIP_PATH, 'r') as zf:
        # 1. Crimson Dawn Clown — assemble from official Spine atlas parts
        clown_atlas = Image.open(
            io.BytesIO(
                zf.read(
                    'Sorted Image Files for LobCorp/Ordeals/Red Ordeal/tjzjtm-resources.assets-1173.png'
                )
            )
        ).convert('RGBA')

        # Measured connected-component boxes from tjzjtm-resources.assets-1173.png (1024x256):
        head = clown_atlas.crop((3, 6, 238, 243))         # stitched grinning clown head
        body = clown_atlas.crop((242, 9, 456, 243))       # striped jester suit body
        hat_dark = clown_atlas.crop((463, 74, 661, 243))  # dark jester horn + bell
        hat_red = clown_atlas.crop((666, 67, 843, 243))   # checkered red-white jester horn + bell
        arm_l = clown_atlas.crop((847, 38, 981, 138))     # curly thin clown arm/leg
        arm_r = clown_atlas.crop((847, 142, 981, 242))    # curly thin clown arm/leg

        # Assemble on a crisp 420x460 canvas matching the in-game Crimson Dawn clown silhouette
        canvas = Image.new('RGBA', (420, 460), (0, 0, 0, 0))

        # Curly arms/legs peeking out from the striped body
        leg_l = arm_l.resize((96, 74), Image.Resampling.LANCZOS).rotate(35, expand=True)
        leg_r = arm_r.resize((96, 74), Image.Resampling.LANCZOS).rotate(-35, expand=True)
        canvas.alpha_composite(leg_l, (108, 344))
        canvas.alpha_composite(leg_r, (206, 344))

        # Back jester horn (dark bell) tilting right
        horn_dark = hat_dark.resize((155, 132), Image.Resampling.LANCZOS).rotate(-22, expand=True)
        canvas.alpha_composite(horn_dark, (226, 22))

        # Front jester horn (red/white checkered bell) tilting left
        horn_red = hat_red.resize((150, 144), Image.Resampling.LANCZOS).rotate(22, expand=True)
        canvas.alpha_composite(horn_red, (36, 18))

        # Striped torso
        body_scaled = body.resize((168, 184), Image.Resampling.LANCZOS)
        canvas.alpha_composite(body_scaled, (126, 232))

        # Big iconic stitched grinning head on top
        head_scaled = head.resize((196, 198), Image.Resampling.LANCZOS)
        canvas.alpha_composite(head_scaled, (112, 82))

        bbox = canvas.getbbox()
        if bbox:
            canvas = canvas.crop(bbox)
        canvas.thumbnail((240, 240), Image.Resampling.LANCZOS)
        crimson_out = os.path.join(OUT_DIR, 'crimson_dawn.png')
        canvas.save(crimson_out, optimize=True)
        print(f'Saved {crimson_out} ({canvas.size})')

        # 2. Purple Ordeal Floating Eye — official complete sprite
        eye_raw = Image.open(
            io.BytesIO(
                zf.read(
                    'Sorted Image Files for LobCorp/Ordeals/Purple Ordeal/Peye_Resize-resources.assets-1489.png'
                )
            )
        ).convert('RGBA')
        eye_bbox = eye_raw.getbbox()
        if eye_bbox:
            eye_raw = eye_raw.crop(eye_bbox)
        eye_raw.thumbnail((240, 240), Image.Resampling.LANCZOS)
        purple_out = os.path.join(OUT_DIR, 'purple_dawn.png')
        eye_raw.save(purple_out, optimize=True)
        print(f'Saved {purple_out} ({eye_raw.size})')


if __name__ == '__main__':
    extract_ordeals()
