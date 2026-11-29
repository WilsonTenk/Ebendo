"""Category thumbnails for the Ebendo homepage.

Groups 2-3 of the category's own product cutouts (public/products) on one
baseline with soft contact shadows, like goods on a shop shelf. Output: a
transparent 800x600 WebP per category, shown on the site's warm tile colour.
Run from the project root: python scripts/category-thumbnails.py (needs Pillow)
"""
import os
import sys

from PIL import Image, ImageDraw, ImageFilter

SRC = "public/products"
OUT = sys.argv[1] if len(sys.argv) > 1 else "public/categories"
W, H = 800, 600
BASE = 0.86  # shared floor line, as a fraction of height

# Back to front: (file, height as a fraction of H, x-centre as a fraction of W, optional crop box in fractions,
# optional wall height: the item's bottom edge as a fraction of H, for wall units, drawn without a floor shadow)
LAYOUT = {
    "kitchen": [("bruhm-bbl-2000-blender", .66, .30, None), ("bruhm-baf-55-airfryer", .52, .66, None), ("bruhm-bek-17g-kettle", .38, .45, None)],
    "cooking": [("nasco-ngc-604-standing-cooker", .70, .37, None), ("bruhm-bmw-25d-microwave", .36, .69, None)],
    "cooling": [("hisense-as-12tg-inverter-ac", .17, .64, (0, 0, 1, .36), .40), ("binatone-a-1695-standing-fan", .74, .33, None)],
    "fridges-laundry": [("hisense-rd-21dr4-double-door-fridge", .76, .37, None), ("nasco-nwm-70tt-washing-machine", .48, .66, None)],
    "tv-audio": [("samsung-cu7000-43inch-4k-smart-tv", .56, .38, None), ("sigma-sg-32d-32inch-tv", .38, .76, None)],
    "home-care": [("handheld-portable-garment-steamer-1500w", .48, .28, None), ("nasco-nvc-180-vacuum-cleaner", .62, .68, None), ("binatone-si-2205-steam-iron", .26, .46, None)],
    "gas": [("lpg-gas-cylinder-13kg-steel", .70, .38, None), ("lpg-gas-cylinder-6kg-with-burner", .48, .65, None)],
}


def cutout(name, crop):
    im = Image.open(os.path.join(SRC, name + ".webp")).convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    if crop:
        im = im.crop((int(im.width * crop[0]), int(im.height * crop[1]), int(im.width * crop[2]), int(im.height * crop[3])))
        im = im.crop(im.getchannel("A").getbbox())
    return im


def render(items):
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    shadow = Image.new("L", (W, H), 0)
    floor = H * BASE
    placed = []
    for name, hf, xc, crop, *wall in items:
        im = cutout(name, crop)
        h = int(H * hf)
        w = int(im.width * h / im.height)
        if w > W * .56:
            w = int(W * .56)
            h = int(im.height * w / im.width)
        im = im.resize((w, h), Image.LANCZOS)
        x, y = int(W * xc - w / 2), int((H * wall[0] if wall else floor) - h)
        placed.append((im, x, y))
        if wall:  # soft shadow on the wall just below the unit
            ImageDraw.Draw(shadow).rounded_rectangle([x + w * .06, y + h - 4, x + w * .94, y + h + 14], 8, fill=45)
            continue
        ImageDraw.Draw(shadow).ellipse([x + w * .1, floor - 9, x + w * .9, floor + 11], fill=90)
    shadow = shadow.filter(ImageFilter.GaussianBlur(13))
    tint = Image.new("RGBA", (W, H), (60, 42, 26, 255))  # warm brown shadow, not grey
    tint.putalpha(shadow)
    canvas.alpha_composite(tint)
    for im, x, y in placed:
        canvas.alpha_composite(im, (x, y))
    return canvas


os.makedirs(OUT, exist_ok=True)
for cat, items in LAYOUT.items():
    path = os.path.join(OUT, f"{cat}.webp")
    render(items).save(path, "WEBP", quality=86, method=6)
    print(cat, os.path.getsize(path) // 1024, "KB")
