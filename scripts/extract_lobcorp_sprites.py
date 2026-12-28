#!/usr/bin/env python3
"""
Extract and cleanly crop ONLY the needed Lobotomy Corporation official sprites,
logo, containment room interiors, and Asiyah/Briah/Atziluth backgrounds directly
from `Sorted Image Files for LobCorp-*.zip` using zipfile + Pillow
(without unzipping the full 697 MB archive).
"""

import io
import os
import sys
import zipfile
from collections import deque
from PIL import Image, ImageFilter

DEFAULT_ZIP_CANDIDATES = [
    "/tmp/lobcorp_assets.zip",
    os.path.join(os.getcwd(), "Sorted Image Files for LobCorp-20261227T062447Z-1-001.zip"),
]

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOBCORP_DIR = os.path.join(ROOT_DIR, "public", "assets", "lobcorp")
UI_DIR = os.path.join(LOBCORP_DIR, "ui")
BG_DIR = os.path.join(LOBCORP_DIR, "backgrounds")

PREFIX = "Sorted Image Files for LobCorp/"


def load_from_zip(zf: zipfile.ZipFile, rel_path: str) -> Image.Image:
    with zf.open(PREFIX + rel_path) as f:
        return Image.open(io.BytesIO(f.read())).convert("RGBA")


def trim_alpha(im: Image.Image, pad: int = 2) -> Image.Image:
    bbox = im.getbbox()
    if not bbox:
        return im
    x0, y0, x1, y1 = bbox
    x0 = max(0, x0 - pad)
    y0 = max(0, y0 - pad)
    x1 = min(im.width, x1 + pad)
    y1 = min(im.height, y1 + pad)
    return im.crop((x0, y0, x1, y1))


def crop_largest_component(
    sheet: Image.Image,
    region: tuple[int, int, int, int],
    alpha_thresh: int = 12,
    pad: int = 2,
) -> Image.Image:
    sub = sheet.crop(region)
    w, h = sub.size
    alpha = sub.getchannel("A")
    px = alpha.load()
    visited = [[False] * w for _ in range(h)]
    components: list[list[tuple[int, int]]] = []

    for y in range(h):
        for x in range(w):
            if px[x, y] > alpha_thresh and not visited[y][x]:
                q = deque([(x, y)])
                visited[y][x] = True
                comp = []
                while q:
                    cx, cy = q.popleft()
                    comp.append((cx, cy))
                    for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and px[nx, ny] > alpha_thresh:
                            visited[ny][nx] = True
                            q.append((nx, ny))
                components.append(comp)

    if not components:
        return trim_alpha(sub, pad=pad)

    components.sort(key=len, reverse=True)
    main = components[0]
    xs = [p[0] for p in main]
    ys = [p[1] for p in main]
    mx0, my0, mx1, my1 = min(xs), min(ys), max(xs), max(ys)

    keep_mask = Image.new("L", (w, h), 0)
    km = keep_mask.load()
    for comp in components:
        cxs = [p[0] for p in comp]
        cys = [p[1] for p in comp]
        cx0, cy0, cx1, cy1 = min(cxs), min(cys), max(cxs), max(cys)
        margin = 18
        if (
            comp is main
            or (cx0 >= mx0 - margin and cx1 <= mx1 + margin and cy0 >= my0 - margin and cy1 <= my1 + margin)
        ):
            for px_x, px_y in comp:
                km[px_x, px_y] = 255

    cleaned = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    cleaned.paste(sub, (0, 0), keep_mask)
    return trim_alpha(cleaned, pad=pad)


def add_yellow_outline(im: Image.Image, radius: int = 9, color=(234, 232, 134, 255)) -> Image.Image:
    """Adds a crisp pale-yellow outer outline matching the in-game containment unit frame."""
    pad = radius + 4
    canvas = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(im, (pad, pad), im)
    alpha = canvas.getchannel("A")
    # Dilate alpha mask cleanly using MaxFilter
    dilated = alpha
    steps = max(1, radius // 2)
    for _ in range(steps):
        dilated = dilated.filter(ImageFilter.MaxFilter(5))
    outline = Image.new("RGBA", canvas.size, color)
    outline.putalpha(dilated)
    combined = Image.alpha_composite(outline, canvas)
    return trim_alpha(combined, pad=2)


def extract_official_logo_from_splash(zf: zipfile.ZipFile) -> Image.Image:
    """
    Crops the official red+pale-yellow Lobotomy Corp emblem from
    UI/Lobotom_Notext-sharedassets0.assets-30.png and flood-fills exterior dark
    pixels to transparent while preserving interior black brain sulci lines.
    """
    splash = load_from_zip(zf, "UI/Lobotom_Notext-sharedassets0.assets-30.png")
    # Emblem sits on the left of the centered logo block in the 1920x1080 splash
    crop = splash.crop((510, 360, 765, 618)).copy()
    w, h = crop.size
    px = crop.load()

    def is_bg(r: int, g: int, b: int) -> bool:
        return r < 24 and g < 24 and b < 24

    visited = [[False] * w for _ in range(h)]
    q: deque[tuple[int, int]] = deque()
    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _a = px[x, y]
            if is_bg(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            r, g, b, _a = px[x, y]
            if is_bg(r, g, b) and not visited[y][x]:
                visited[y][x] = True
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _a = px[nx, ny]
                if is_bg(r, g, b):
                    visited[ny][nx] = True
                    q.append((nx, ny))

    return trim_alpha(crop, pad=4)


def main() -> None:
    zip_path = (
        sys.argv[1]
        if len(sys.argv) > 1
        else next((p for p in DEFAULT_ZIP_CANDIDATES if os.path.exists(p)), None)
    )
    if not zip_path or not os.path.exists(zip_path):
        raise SystemExit("ERROR: Could not locate LobCorp zip archive.")

    os.makedirs(UI_DIR, exist_ok=True)
    os.makedirs(BG_DIR, exist_ok=True)

    with zipfile.ZipFile(zip_path, "r") as zf:
        # 1. Official Lobotomy Corporation Brain-L Logo (exact red + pale yellow from splash)
        official_logo = extract_official_logo_from_splash(zf)
        official_logo.save(os.path.join(LOBCORP_DIR, "lcorp_logo.png"))
        print(f"Saved lcorp_logo.png           ({official_logo.size[0]}x{official_logo.size[1]})")

        # 2. Work Emotion symbols (Good / Normal / Bad)
        work_emotions = {
            "work_good.png": "UI/Work Emotion/GoodState-resources.assets-1938.png",
            "work_normal.png": "UI/Work Emotion/NormalState-resources.assets-3293.png",
            "work_bad.png": "UI/Work Emotion/BadState-resources.assets-3698.png",
        }
        for out_name, rel in work_emotions.items():
            im = trim_alpha(load_from_zip(zf, rel), pad=2)
            im.save(os.path.join(UI_DIR, out_name))
            print(f"Saved {out_name:28s} ({im.size[0]}x{im.size[1]})")

        # 3. IsolateRoom_1: Containment Frame, Risk Level Badges, PE/NE-Box cells & Qliphoth dial
        iso1 = load_from_zip(zf, "UI/IsolateRoom_1-resources.assets-4504.png")
        iso1_crops = {
            "containment_frame.png": (0, 20, 1235, 875),
            "risk_aleph.png": (1245, 10, 1435, 125),
            "risk_waw.png": (1440, 10, 1618, 125),
            "risk_he.png": (1625, 10, 1805, 120),
            "risk_teth.png": (1245, 128, 1440, 255),
            "risk_zayin.png": (1442, 128, 1622, 255),
            "risk_unknown.png": (1625, 128, 1815, 255),
            "pe_cell_yellow.png": (1450, 424, 1542, 502),
            "pe_cell_empty.png": (1450, 504, 1542, 575),
            "pe_box_green.png": (1558, 422, 1622, 492),
            "ne_box_red.png": (1558, 498, 1622, 570),
            "qliphoth_box.png": (1710, 420, 1922, 595),
            "gear_dark.png": (45, 1555, 375, 1885),
        }
        for out_name, box in iso1_crops.items():
            im = crop_largest_component(iso1, box, pad=2)
            im.save(os.path.join(UI_DIR, out_name))
            print(f"Saved {out_name:28s} ({im.size[0]}x{im.size[1]})")

        # Yellow-outlined authentic Containment Frame & Gear (matches in-game O-03-03 / Room 27 frame)
        frame_raw = Image.open(os.path.join(UI_DIR, "containment_frame.png")).convert("RGBA")
        frame_yellow = add_yellow_outline(frame_raw, radius=10, color=(234, 232, 134, 255))
        frame_yellow.thumbnail((1100, 760), Image.Resampling.LANCZOS)
        frame_yellow.save(os.path.join(UI_DIR, "containment_frame_yellow.png"))
        print(f"Saved containment_frame_yellow.png ({frame_yellow.size[0]}x{frame_yellow.size[1]})")

        gear_raw = Image.open(os.path.join(UI_DIR, "gear_dark.png")).convert("RGBA")
        gear_yellow = add_yellow_outline(gear_raw, radius=9, color=(234, 232, 134, 255))
        gear_yellow.thumbnail((240, 240), Image.Resampling.LANCZOS)
        gear_yellow.save(os.path.join(UI_DIR, "gear_yellow_outline.png"))
        print(f"Saved gear_yellow_outline.png    ({gear_yellow.size[0]}x{gear_yellow.size[1]})")

        # 4. IsolateRoom_2: Top containment bar
        iso2 = load_from_zip(zf, "UI/IsolateRoom_2-resources.assets-2314.png")
        iso2_bar = crop_largest_component(iso2, (1410, 15, 1980, 210), pad=2)
        iso2_bar.save(os.path.join(UI_DIR, "containment_top_bar.png"))

        # 5. Real In-Game Containment Chamber Interiors (isolate_1..3)
        for idx in (1, 2, 3):
            room = load_from_zip(zf, f"Facility Parts/isolate_{idx}-resources.assets-{'3527' if idx == 1 else '4752' if idx == 2 else '4109'}.png")
            # Tight-crop the actual room interior (remove outer transparent margin)
            room_trimmed = trim_alpha(room, pad=0)
            # Composite on dark background and save crisp JPEG
            rgb = Image.new("RGB", room_trimmed.size, (10, 10, 10))
            rgb.paste(room_trimmed, (0, 0), room_trimmed)
            rgb.thumbnail((960, 720), Image.Resampling.LANCZOS)
            out_room = os.path.join(UI_DIR, f"isolate_room_{idx}.jpg")
            rgb.save(out_room, "JPEG", quality=86, optimize=True)
            print(f"Saved isolate_room_{idx}.jpg         ({rgb.size[0]}x{rgb.size[1]})")

        # 6. Icons_4: Official 4 Work Icons (Instinct, Repression, Insight, Attachment)
        icons4 = load_from_zip(zf, "UI/Icons_4-resources.assets-4064.png")
        work_icon_crops = {
            "work_instinct.png": (0, 0, 128, 128),
            "work_repression.png": (128, 0, 256, 128),
            "work_insight.png": (256, 0, 384, 128),
            "work_attachment.png": (384, 0, 512, 128),
        }
        for out_name, box in work_icon_crops.items():
            im = trim_alpha(icons4.crop(box), pad=2)
            im.save(os.path.join(UI_DIR, out_name))
            print(f"Saved {out_name:28s} ({im.size[0]}x{im.size[1]})")

        # 7. UI-resources: Padlock, Glowing PE orb & Qliphoth Pedestal cluster
        ui_sheet = load_from_zip(zf, "UI/UI-resources.assets-958.png")
        for out_name, box in {
            "lock_icon.png": (1495, 245, 1625, 415),
            "pe_orb_glow.png": (450, 1758, 540, 1850),
        }.items():
            im = crop_largest_component(ui_sheet, box, pad=2)
            im.save(os.path.join(UI_DIR, out_name))
        pedestal = trim_alpha(ui_sheet.crop((700, 950, 975, 1175)), pad=0)
        pedestal.save(os.path.join(UI_DIR, "qliphoth_pedestal.png"))

        # 8. Official Layer Backgrounds: ASIYAH (Upper), BRIAH (Middle), ATZILUTH (Lower)
        # ASIYAH: UI/Deploy_Texture_Upper-resources.assets-3756.png (1920x1080)
        bg_asiyah = load_from_zip(zf, "UI/Deploy_Texture_Upper-resources.assets-3756.png").convert("RGB")
        bg_asiyah.thumbnail((1600, 900), Image.Resampling.LANCZOS)
        bg_asiyah.save(os.path.join(BG_DIR, "bg_asiyah.jpg"), "JPEG", quality=84, optimize=True)
        print(f"Saved bg_asiyah.jpg              ({bg_asiyah.size[0]}x{bg_asiyah.size[1]})")

        # BRIAH: bottom main canvas of UI/MiddleAreaTextures-resources.assets-1416.png
        mid_sheet = load_from_zip(zf, "UI/MiddleAreaTextures-resources.assets-1416.png")
        briah_crop = trim_alpha(mid_sheet.crop((35, 920, 1690, 2030)), pad=0)
        bg_briah = Image.new("RGB", briah_crop.size, (10, 10, 10))
        bg_briah.paste(briah_crop, (0, 0), briah_crop)
        bg_briah.thumbnail((1600, 1080), Image.Resampling.LANCZOS)
        bg_briah.save(os.path.join(BG_DIR, "bg_briah.jpg"), "JPEG", quality=84, optimize=True)
        print(f"Saved bg_briah.jpg               ({bg_briah.size[0]}x{bg_briah.size[1]})")

        # ATZILUTH: bottom main canvas of UI/LowerArea_0-resources.assets-1560.png
        low_sheet = load_from_zip(zf, "UI/LowerArea_0-resources.assets-1560.png")
        atz_crop = trim_alpha(low_sheet.crop((20, 930, 1970, 2035)), pad=0)
        bg_atz = Image.new("RGB", atz_crop.size, (10, 10, 10))
        bg_atz.paste(atz_crop, (0, 0), atz_crop)
        bg_atz.thumbnail((1600, 950), Image.Resampling.LANCZOS)
        bg_atz.save(os.path.join(BG_DIR, "bg_atziluth.jpg"), "JPEG", quality=84, optimize=True)
        print(f"Saved bg_atziluth.jpg            ({bg_atz.size[0]}x{bg_atz.size[1]})")

    print("All official LobCorp sprites, logo, rooms & layer backgrounds extracted cleanly!")


if __name__ == "__main__":
    main()
