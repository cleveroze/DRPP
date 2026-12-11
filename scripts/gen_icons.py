"""Generates every DRPP brand asset from the source mascot PNG.

The source image already has a transparent background (white mascot, pink bow),
so we only trim the empty margins and re-compose it into the icon shapes.
"""
import os
from PIL import Image, ImageDraw, ImageFilter

SRC = r"C:\Users\FunkyUser\.dsh\attachments\v1\objects\a1\a1ad80fa3ce68669c83ae83ec6f8a0559608711b1af2486fa9609a104c8de98a"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUILD = os.path.join(ROOT, "build")
PUBLIC = os.path.join(ROOT, "public")
SRC_ASSETS = os.path.join(ROOT, "src", "assets")
for folder in (BUILD, PUBLIC, SRC_ASSETS):
    os.makedirs(folder, exist_ok=True)

PINK = (255, 158, 199)
DARK_TOP = (34, 27, 40)
DARK_BOTTOM = (20, 16, 24)


def trimmed() -> Image.Image:
    im = Image.open(SRC).convert("RGBA")
    alpha = im.getchannel("A").point(lambda v: 255 if v > 12 else 0)
    box = alpha.getbbox()
    im = im.crop(box)
    # normalise to a square canvas so scaling never distorts the mascot
    side = max(im.size)
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(im, ((side - im.width) // 2, (side - im.height) // 2), im)
    return square


def radial_glow(size: int, center=(0.72, 0.25), radius=0.75, color=PINK, strength=90) -> Image.Image:
    glow = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    steps = 28
    for i in range(steps, 0, -1):
        t = i / steps
        r = int(size * radius * t)
        a = int(strength * (1 - t) ** 2.2)
        cx, cy = int(size * center[0]), int(size * center[1])
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*color, a))
    return glow.filter(ImageFilter.GaussianBlur(size * 0.06))


def make_icon(size: int, mascot: Image.Image) -> Image.Image:
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    # vertical gradient body
    body = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    bd = ImageDraw.Draw(body)
    for y in range(size):
        t = y / max(1, size - 1)
        col = tuple(int(DARK_TOP[i] + (DARK_BOTTOM[i] - DARK_TOP[i]) * t) for i in range(3))
        bd.line([(0, y), (size, y)], fill=(*col, 255))
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size - 1, size - 1), radius=int(size * 0.225), fill=255)
    canvas.paste(body, (0, 0), mask)

    # pink glow + thin inner border
    canvas.alpha_composite(Image.composite(radial_glow(size), Image.new("RGBA", (size, size), (0, 0, 0, 0)), mask))
    ring = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ImageDraw.Draw(ring).rounded_rectangle(
        (int(size * 0.012), int(size * 0.012), size - 1 - int(size * 0.012), size - 1 - int(size * 0.012)),
        radius=int(size * 0.215), outline=(255, 158, 199, 90), width=max(1, int(size * 0.006)),
    )
    canvas.alpha_composite(ring)

    # mascot, a touch above the optical centre
    target = int(size * 0.70)
    m = mascot.resize((target, target), Image.LANCZOS)
    canvas.alpha_composite(m, ((size - target) // 2, int((size - target) * 0.44)))
    return canvas


def main() -> None:
    mascot = trimmed()

    # transparent brand logo (titlebar, installer, preview avatar)
    for size in (512, 256, 128, 64):
        img = mascot.resize((size, size), Image.LANCZOS)
        img.save(os.path.join(PUBLIC, f"logo-{size}.png"))
        img.save(os.path.join(SRC_ASSETS, "mascot.png")) if size == 256 else None

    big = mascot.resize((1024, 1024), Image.LANCZOS)
    big.save(os.path.join(BUILD, "logo-1024.png"))

    # app icons
    icon_1024 = make_icon(1024, mascot)
    icon_1024.save(os.path.join(BUILD, "icon.png"))
    icon_256 = make_icon(256, mascot)
    icon_256.save(os.path.join(PUBLIC, "icon.png"))
    icon_256.save(os.path.join(PUBLIC, "avatar.png"))

    sizes = [256, 128, 64, 48, 32, 16]
    frames = [make_icon(s, mascot) for s in sizes]
    frames[0].save(os.path.join(BUILD, "icon.ico"), format="ICO", sizes=[(s, s) for s in sizes])

    # tray: transparent, white mascot with a soft pink halo so it reads on any taskbar
    for size in (32, 16):
        tray = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        halo = radial_glow(size, center=(0.5, 0.5), radius=0.55, strength=120)
        tray.alpha_composite(halo)
        m = mascot.resize((int(size * 0.92), int(size * 0.92)), Image.LANCZOS)
        tray.alpha_composite(m, ((size - m.width) // 2, (size - m.height) // 2))
        tray.save(os.path.join(BUILD, f"tray-{size}.png"))
        # colourise the white body slightly so it survives light taskbars
        px = tray.load()
        for y in range(size):
            for x in range(size):
                r, g, b, a = px[x, y]
                if a > 8 and r > 235 and g > 235 and b > 235:
                    px[x, y] = (255, 214, 231, a)

    print("icons ok:", os.listdir(BUILD))


if __name__ == "__main__":
    main()
