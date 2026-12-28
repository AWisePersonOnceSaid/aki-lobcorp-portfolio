#!/usr/bin/env python3
"""
Extract ONLY Angela's standing character sprites (compositing official facial
expressions onto Angela's standing base) and Angela's monitor-room background
directly from `Sorted Image Files for LobCorp-*.zip` using zipfile + Pillow
(without unzipping the full archive).
"""

import io
import os
import sys
import zipfile
from PIL import Image

DEFAULT_ZIP_CANDIDATES = [
    "/tmp/lobcorp_assets.zip",
    os.path.join(os.getcwd(), "Sorted Image Files for LobCorp-20261227T062447Z-1-001.zip"),
]

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANGELA_DIR = os.path.join(ROOT_DIR, "public", "assets", "lobcorp", "angela")
PREFIX = "Sorted Image Files for LobCorp/"

# Expression grid cells in Angela-resources.assets-2638.png (256x256 cells starting at x=1024)
EXPRESSIONS = {
    "angela_smile.png": (1, 0),      # Closed eyes, polite smile (Day 19 expression)
    "angela_talking.png": (1, 1),    # Closed eyes, warm speaking mouth
    "angela_neutral.png": (2, 0),    # Closed eyes, calm neutral expression
    "angela_open_eyes.png": (0, 0),  # Golden open eyes, composed gaze
    "angela_serious.png": (0, 3),    # Golden open eyes, stern warning gaze
}


def load_from_zip(zf: zipfile.ZipFile, rel_path: str) -> Image.Image:
    with zf.open(PREFIX + rel_path) as f:
        return Image.open(io.BytesIO(f.read())).convert("RGBA")


def main() -> None:
    zip_path = (
        sys.argv[1]
        if len(sys.argv) > 1
        else next((p for p in DEFAULT_ZIP_CANDIDATES if os.path.exists(p)), None)
    )
    if not zip_path or not os.path.exists(zip_path):
        raise SystemExit("ERROR: Could not locate LobCorp zip archive.")

    os.makedirs(ANGELA_DIR, exist_ok=True)

    with zipfile.ZipFile(zip_path, "r") as zf:
        sheet = load_from_zip(zf, "Sephirah + Ayin & Myo/Angela/Angela-resources.assets-2638.png")

        # Crop Angela's standing body cleanly from the left half of the 2048x2048 sheet
        bx0, by0, bx1, by1 = 260, 304, 780, 1716
        base_body = sheet.crop((bx0, by0, bx1, by1))

        # Face center in original sheet coordinates is ~(436, 578) -> relative to body crop: (176, 274)
        face_cx = 438 - bx0
        face_cy = 582 - by0

        for out_name, (row, col) in EXPRESSIONS.items():
            x0 = 1024 + col * 256
            y0 = row * 256
            cell = sheet.crop((x0, y0, x0 + 256, y0 + 256))
            bb = cell.getbbox()
            if not bb:
                continue
            expr = cell.crop(bb)

            composite = base_body.copy()
            paste_x = int(face_cx - expr.width / 2)
            paste_y = int(face_cy - expr.height / 2)
            composite.alpha_composite(expr, (paste_x, paste_y))

            # Resize neatly to crisp web resolution (~840px tall)
            composite.thumbnail((420, 920), Image.Resampling.LANCZOS)
            out_path = os.path.join(ANGELA_DIR, out_name)
            composite.save(out_path, "PNG", optimize=True)
            print(f"Saved {out_name:24s} ({composite.size[0]}x{composite.size[1]})")

        # Extract Angela's iconic monitor-wall control room background (Day 19 backdrop)
        bg = load_from_zip(
            zf,
            "Sephirah + Ayin & Myo/Angela/AngelaBackground-resources.assets-4709.png",
        ).convert("RGB")
        bg.thumbnail((1600, 900), Image.Resampling.LANCZOS)
        bg_out = os.path.join(ANGELA_DIR, "angela_bg.jpg")
        bg.save(bg_out, "JPEG", quality=84, optimize=True)
        print(f"Saved {'angela_bg.jpg':24s} ({bg.size[0]}x{bg.size[1]})")

    print(f"Done! Extracted Angela sprites into {ANGELA_DIR}")


if __name__ == "__main__":
    main()
