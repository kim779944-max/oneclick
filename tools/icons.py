#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
KTS 아이콘·아바타 생성기  (2026-12-13 · 지시서큐 026 / 510번)

한 장의 원본 사진만 넣으면 홈 화면 아이콘·애플터치 아이콘·마스커블 아이콘·
회의실 아바타까지 같은 규칙으로 다시 만들어 준다.

  assets/avatars/src/<key>.jpg      ← 원본 (비율 아무거나, 얼굴이 위쪽 중앙)
  assets/avatars/<key>.jpg          ← 512×512 정사각 (회의실 아바타)
  assets/avatars/<key>-192.jpg      ← 192×192 (목록·칩)
  assets/avatars/<key>-96.jpg       ← 96×96  (말풍선 배지)
  assets/icons/<key>-512.png        ← 홈 화면 아이콘 (안드로이드 크롬)
  assets/icons/<key>-192.png
  assets/icons/<key>-180.png        ← 애플터치 (아이폰·아이패드)
  assets/icons/<key>-maskable-512.png  ← 안드로이드 마스커블(원형·물방울 잘림 대응)
  assets/icons/<key>-32.png         ← 파비콘

쓰는 법
  python3 tools/icons.py all              # 아바타 + 아이콘 전부
  python3 tools/icons.py avatars          # 아바타만
  python3 tools/icons.py icons            # 아이콘만 (원본 없으면 이름 글자로 자동 생성)
  python3 tools/icons.py one slope        # 한 개만

원본이 없으면: `assets/icons/keys.json` 의 이름·색으로 **모노그램 아이콘**을 만든다
(딥네이비 바탕 + 오렌지 점 + 흰 글자). 그래서 39개 바로가기가 전부 서로 다르게 보인다.
나중에 `assets/icons/src/<key>.png` 를 넣고 다시 돌리면 그 아이콘으로 교체된다.

필요: Pillow (`python3 -m pip install --user pillow`). 없으면 안내만 하고 멈춘다.
"""
import json
import os
import sys

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:  # pragma: no cover
    sys.exit("Pillow 가 없습니다. 먼저 설치해 주세요:  python3 -m pip install --user pillow")

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AV = os.path.join(ROOT, "assets", "avatars")
AV_SRC = os.path.join(AV, "src")
IC = os.path.join(ROOT, "assets", "icons")
IC_SRC = os.path.join(IC, "src")

NAVY = (11, 30, 61)        # #0B1E3D — 브랜드 딥네이비
NAVY2 = (16, 42, 82)       # 살짝 밝은 결
ORANGE = (255, 107, 0)     # #FF6B00 — 브랜드 오렌지
INK = (234, 240, 250)
FACE_TOP = 0.07            # 정사각 크롭 시작 위치(원본 높이 대비) — 얼굴이 위쪽이라 7%

FONT_CANDIDATES = [
    os.path.join(ROOT, "fonts", "NotoSansKR-VF.ttf"),
    os.path.join(ROOT, "fonts", "NotoSansKR-Regular.ttf"),
    os.path.join(os.path.dirname(ROOT), "fonts", "NotoSansKR-Regular.ttf"),
    "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.ttf",
    "/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc",
    "C:/Windows/Fonts/malgunbd.ttf",
    "C:/Windows/Fonts/malgun.ttf",
    "/System/Library/Fonts/AppleSDGothicNeo.ttc",
]
FONT_CACHE = {}


# 회의실·군단 이름 (아바타 아이콘 아래 이름표) — key: (이름표 글자, 역할 색)
PEOPLE = {
    "jini": ("지니", "#22C55E"),
    "jenny": ("제니", "#A78BFA"),
    "sunny": ("써니", "#F5A524"),
    "code": ("코드", "#4C8DFF"),
    "tiffany": ("티파니", "#0ABAB5"),
}


def font(size):
    if size in FONT_CACHE:
        return FONT_CACHE[size]
    for p in FONT_CANDIDATES:
        if os.path.isfile(p):
            try:
                f = ImageFont.truetype(p, size)
                if f.getbbox("가")[2] > 0:      # 한글이 실제로 그려지는 폰트만 채택
                    FONT_CACHE[size] = f
                    return f
            except Exception:
                continue
    FONT_CACHE[size] = ImageFont.load_default()
    return FONT_CACHE[size]


def digits(n):
    """모노그램 글자: 이름에서 뜻이 서는 1~2글자."""
    s = "".join(ch for ch in n if not ch.isspace())
    s = s.replace("더", "") if len(s) > 2 else s
    return s[:2] if len(s) > 1 else s[:2]


def crop_square(im):
    w, h = im.size
    side = min(w, h)
    left = (w - side) // 2
    top = int(h * FACE_TOP) if h > side else 0
    if top + side > h:
        top = max(0, h - side)
    return im.crop((left, top, left + side, top + side))


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def circle_mask(size):
    m = Image.new("L", (size, size), 0)
    ImageDraw.Draw(m).ellipse([0, 0, size - 1, size - 1], fill=255)
    return m


def plate(size, radius_ratio=0.22, inset=0.0):
    """딥네이비 바탕 판(그라데이션). inset: 마스커블 여백."""
    base = Image.new("RGB", (size, size), NAVY)
    top = Image.new("RGB", (size, size), NAVY2)
    grad = Image.new("L", (1, size))
    for y in range(size):
        grad.putpixel((0, y), int(150 * (1 - y / max(1, size - 1))))
    base = Image.composite(top, base, grad.resize((size, size)))
    return base


def draw_monogram(key, name, color, size=512):
    im = plate(size)
    ring = int(size * 0.045)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=int(size * 0.22), outline=color if color else ORANGE,
                        width=max(2, int(size * 0.012)))
    txt = digits(name)
    fs = int(size * (0.44 if len(txt) == 1 else 0.36))
    f = font(fs)
    bb = d.textbbox((0, 0), txt, font=f)
    tw, th = bb[2] - bb[0], bb[3] - bb[1]
    d.text(((size - tw) / 2 - bb[0], (size - th) / 2 - bb[1] - size * 0.01), txt, font=f, fill=INK)
    # 오른쪽 위 오렌지 점(브랜드 LED)
    r = int(size * 0.055)
    cx, cy = int(size * 0.80), int(size * 0.20)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=ORANGE)
    del ring
    return im


def draw_avatar_icon(src_im, size=512, maskable=False, key=None):
    """사진을 원 안에 넣고, 아래에 이름표를 또렷하게 얹은 아이콘."""
    name, role_color = PEOPLE.get(key, ("", ORANGE))
    im = plate(size)
    d = ImageDraw.Draw(im)
    inset = int(size * (0.06 if maskable else 0.02))
    labelled = bool(name) and size >= 64
    dia = int(size * (0.60 if labelled else 0.84))
    cx = size // 2
    cy = int(size * (0.40 if labelled else 0.50))
    x0, y0 = cx - dia // 2, cy - dia // 2
    face = crop_square(src_im).resize((dia, dia), Image.LANCZOS)
    circle = Image.new("RGB", (dia, dia), NAVY)
    circle.paste(face, (0, 0), circle_mask(dia))
    im.paste(circle, (x0, y0), circle_mask(dia))
    if not maskable:
        d.rounded_rectangle([inset, inset, size - 1 - inset, size - 1 - inset],
                            radius=int(size * 0.22),
                            outline=role_color if role_color else ORANGE,
                            width=max(2, int(size * 0.012)))
    d.ellipse([x0 - int(size * .006), y0 - int(size * .006), x0 + dia + int(size * .006), y0 + dia + int(size * .006)],
              outline=ORANGE, width=max(3, int(size * 0.02)))
    if labelled:
        fs = int(size * (0.175 if len(name) <= 2 else 0.145))
        f = font(fs)
        bb = d.textbbox((0, 0), name, font=f)
        tw, th = bb[2] - bb[0], bb[3] - bb[1]
        ty = int(size * 0.735)
        # 이름 뒤 어두운 판(사진 밝기와 무관하게 또렷하게)
        padx, pady = int(size * 0.035), int(size * 0.012)
        d.rounded_rectangle([cx - tw // 2 - padx, ty - pady, cx + tw // 2 + padx, ty + th + pady + int(size * 0.02)],
                            radius=int(size * 0.045), fill=(6, 12, 26))
        d.text((cx - tw / 2 - bb[0], ty - bb[1]), name, font=f, fill=(255, 255, 255))
        # 이름 밑 짧은 역할 색 선
        bar_w = int(size * 0.16); bar_y = ty + th + pady + int(size * 0.045)
        d.rounded_rectangle([cx - bar_w // 2, bar_y, cx + bar_w // 2, bar_y + max(3, int(size * 0.014))],
                            radius=4, fill=role_color if role_color else ORANGE)
    return im


def save_png(im, path, sizes, mask=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    os.makedirs(os.path.dirname(path), exist_ok=True)


def emit_icons(key, size_map, im_fn):
    for suffix, px in size_map.items():
        path = os.path.join(IC, "%s%s.png" % (key, suffix))
        os.makedirs(os.path.dirname(path), exist_ok=True)
        im = im_fn(px)
        if im.mode != "RGBA":
            im = im.convert("RGBA")
        im.save(path, "PNG", optimize=True)
    print("  icon", key, ",".join(str(v) for v in size_map.values()))


SIZES_FULL = {"-512": 512, "-192": 192, "-180": 180, "-32": 32}
SIZES_MASK = {"-maskable-512": 512}


def build_avatars():
    if not os.path.isdir(AV_SRC):
        print("원본 폴더가 없습니다:", os.path.relpath(AV_SRC, ROOT))
        return
    keys = sorted(f[:-4] for f in os.listdir(AV_SRC) if f.lower().endswith((".jpg", ".png", ".jpeg", ".webp")))
    for key in keys:
        src = None
        for ext in (".jpg", ".png", ".jpeg", ".webp"):
            p = os.path.join(AV_SRC, key + ext)
            if os.path.isfile(p):
                src = p
                break
        im = Image.open(src).convert("RGB")
        sq = crop_square(im)
        for px in (512, 192, 96):
            out = os.path.join(AV, "%s%s.jpg" % (key, "" if px == 512 else "-%d" % px))
            sq.resize((px, px), Image.LANCZOS).save(out, "JPEG", quality=86, optimize=True)
        print("  avatar", key, "512/192/96")
        # 같은 원본으로 홈 화면 아이콘까지 (아래 이름표 포함)
        emit_icons(key, SIZES_FULL, lambda px, im=im, k=key: draw_avatar_icon(im, px, False, k))
        emit_icons(key, SIZES_MASK, lambda px, im=im, k=key: draw_avatar_icon(im, px, True, k))


def build_icons():
    keys = {}
    kj = os.path.join(IC, "keys.json")
    if os.path.isfile(kj):
        keys = json.load(open(kj, encoding="utf-8"))
    names = {k: (v.get("name") or k) for k, v in keys.items()} if isinstance(keys, dict) else {}
    colors = {k: (v.get("color") or "") for k, v in keys.items()} if isinstance(keys, dict) else {}
    # 원본이 있으면 원본, 없으면 keys.json 의 이름으로
    todo = set(names)
    if os.path.isdir(IC_SRC):
        todo |= {f.rsplit(".", 1)[0] for f in os.listdir(IC_SRC)}
    if not todo:
        print("아이콘 대상이 없습니다. assets/icons/keys.json 을 먼저 넣어 주세요.")
        return
    for key in sorted(todo):
        src = None
        if os.path.isdir(IC_SRC):
            for ext in (".png", ".jpg", ".jpeg", ".webp"):
                p = os.path.join(IC_SRC, key + ext)
                if os.path.isfile(p):
                    src = p
                    break
        if src:
            im = Image.open(src).convert("RGB")
            def fn(px, im=im):
                pic = im.resize((px, px), Image.LANCZOS)
                return pic.convert("RGBA")
        else:
            nm = names.get(key) or key
            cl = colors.get(key) or ""
            def fn(px, nm=nm, cl=cl, key=key):
                return draw_monogram(key, nm, cl, px).convert("RGBA")
        emit_icons(key, SIZES_FULL, fn)
        emit_icons(key, SIZES_MASK, lambda px, fn=fn: fn(px))


def main():
    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    if cmd == "all":
        build_avatars()
        build_icons()
    elif cmd == "avatars":
        build_avatars()
    elif cmd == "icons":
        build_icons()
    elif cmd == "one" and len(sys.argv) > 2:
        key = sys.argv[2]
        p = os.path.join(AV_SRC, key + ".jpg")
        if os.path.isfile(p):
            im = Image.open(p).convert("RGB")
            sq = crop_square(im)
            for px in (512, 192, 96):
                sq.resize((px, px), Image.LANCZOS).save(
                    os.path.join(AV, "%s%s.jpg" % (key, "" if px == 512 else "-%d" % px)), "JPEG", quality=86)
            emit_icons(key, SIZES_FULL, lambda px: draw_avatar_icon(im, px, False, key))
            emit_icons(key, SIZES_MASK, lambda px: draw_avatar_icon(im, px, True, key))
        else:
            build_icons()
    else:
        print(__doc__)


if __name__ == "__main__":
    main()
