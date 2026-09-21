"""Turn the raw painted artwork in `assets/originals/` into named files.

Two outputs, both fully regenerated on every run:

- `assets/masters/<category>/<name>.png` — one subject per file at native
  resolution, alpha cleaned, trimmed to the artwork.
- `apps/mobile/assets/...` — the sized files the app and `app.config.ts` load.

Requires Python 3 with Pillow, NumPy and SciPy:

    python scripts/build-assets.py
"""

from __future__ import annotations

import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
ORIGINALS = ROOT / "assets" / "originals"
MASTERS = ROOT / "assets" / "masters"
APP = ROOT / "apps" / "mobile" / "assets"

# Sheets: several subjects in one file, named row by row, left to right.
SHEETS: dict[str, tuple[str, list[list[str]]]] = {
    "sheet-chores-kitchen-cleaning.png": (
        "chore-icons",
        [
            ["dishes", "cooking-pot", "fridge", "table", "trash"],
            ["extra/laundry-basket", "broom", "extra/spray-bottle", "extra/plant", "extra/watering-can-teal"],
        ],
    ),
    "sheet-chores-rooms.png": ("chore-icons", [["duster", "window", "bed"], ["toilet", "shower"]]),
    "sheet-chores-outdoors-pets.png": (
        "chore-icons",
        [["watering-can", "recycling", "lawn"], ["pet-bowl", "dog-walk"]],
    ),
    "sheet-chores-generic.png": (
        "chore-icons",
        [["car", "baby", "book", "wrench"], ["lightbulb", "bottle", "cat"]],
    ),
    "sheet-chores-laundry-floors.png": (
        "chore-icons",
        [["washing-machine", "hanger", "iron"], ["vacuum", "mop"]],
    ),
    "sheet-chores-errands.png": ("chore-icons", [["litter-box", "groceries"], ["mailbox", "box"]]),
    "sheet-botanicals.png": ("botanicals", [["sprig", "eucalyptus", "lavender"], ["fern", "olive", "chamomile"]]),
}

# Sheets the generator delivered opaque, with a fake transparency checkerboard painted in.
CHECKERBOARD = {"sheet-chores-errands.png"}

# Single-subject files: original name → master path (without extension).
SINGLES: dict[str, str] = {
    "tabby-sitting.png": "mascots/tabby-sitting",
    "calico-sitting.png": "mascots/calico-sitting",
    "tabby-peeking.png": "mascots/tabby-peeking",
    "calico-sleeping.png": "mascots/calico-sleeping",
    "both-sitting.png": "mascots/both-sitting",
    "tabby-sitting-content.png": "mascots/tabby-sitting-content",
    "calico-sitting-content.png": "mascots/calico-sitting-content",
    "splash.png": "app/splash",
    "shortcut-scan.png": "shortcuts/scan",
    "shortcut-chore-1.png": "shortcuts/chore-1",
    "shortcut-chore-2.png": "shortcuts/chore-2",
    "shortcut-chore-3.png": "shortcuts/chore-3",
    "leaf.png": "chore-icons/leaf",
    "heart.png": "chore-icons/heart",
    "sparkle.png": "chore-icons/sparkle",
    "star.png": "chore-icons/star",
}

# Opaque squares: copied as they are.
OPAQUE: dict[str, str] = {"icon.png": "app/icon", "icon-tabby.png": "app/icon-tabby"}


def clean_alpha(image: Image.Image) -> Image.Image:
    """The generator leaves the body at alpha ~252 and the void at ~1; stretch both to the rails."""
    rgba = np.array(image.convert("RGBA"))
    alpha = rgba[..., 3].astype(np.float32)
    rgba[..., 3] = (np.clip((alpha - 4.0) / (248.0 - 4.0), 0.0, 1.0) * 255.0 + 0.5).astype(np.uint8)
    return Image.fromarray(rgba)


def remove_checkerboard(image: Image.Image) -> Image.Image:
    """Key out a painted-in white/grey checkerboard.

    The checkerboard is neutral (chroma under ~6) and light; every colour in the artwork, the
    creams included, is warm (chroma over ~40). So the backdrop is whatever is grey, light and
    connected to the border — enclosed highlights stay — and the light it bled into the edge
    pixels is un-mixed again, then the alpha pulled in a pixel to drop the last of the fringe.
    """
    rgb = np.array(image.convert("RGB")).astype(np.float32)
    chroma = rgb.max(axis=2) - rgb.min(axis=2)
    value = rgb.max(axis=2)
    backdrop = np.clip((30.0 - chroma) / 20.0, 0.0, 1.0) * np.clip((value - 170.0) / 30.0, 0.0, 1.0)
    labels, _ = ndi.label(backdrop > 0.05)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    alpha = np.where(np.isin(labels, border[border != 0]), 1.0 - backdrop, 1.0)
    alpha = ndi.minimum_filter(alpha, size=3)
    mix = np.clip(alpha, 0.02, 1.0)[..., None]
    colour = np.clip((rgb - (1.0 - mix) * 245.0) / mix, 0.0, 255.0)
    return Image.fromarray(np.dstack([colour, alpha * 255.0]).astype(np.uint8), "RGBA")


def trim(image: Image.Image) -> Image.Image:
    box = image.getchannel("A").point(lambda a: 255 if a > 8 else 0).getbbox()
    return image.crop(box) if box else image


def split(image: Image.Image, rows: list[list[str]]) -> dict[str, Image.Image]:
    """Cut a sheet into its subjects. Loose specks (steam, water drops) join the nearest subject."""
    rgba = np.array(image)
    solid = rgba[..., 3] > 16
    expected = sum(len(row) for row in rows)
    # Grow the shapes so a subject's own specks fuse with it — but no further than keeps
    # neighbouring subjects apart, which on a tightly packed sheet is not far at all.
    for reach in (8, 5, 3, 1, 0):
        grown = ndi.binary_dilation(solid, iterations=reach) if reach else solid
        labels, count = ndi.label(grown)
        indices = list(range(1, count + 1))
        sizes = np.asarray(ndi.sum(solid, labels, indices))
        if (sizes > solid.sum() * 0.02).sum() >= expected:
            break
    centres = np.asarray(ndi.center_of_mass(solid, labels, indices))
    big = [int(i) for i in np.argsort(sizes)[::-1][:expected]]
    for i in range(count):
        if i not in big:
            nearest = min(big, key=lambda b: float(np.hypot(*(centres[i] - centres[b]))))
            labels[labels == i + 1] = nearest + 1

    middle = rgba.shape[0] / 2
    ordered: list[int] = []
    for in_row in (lambda y: y < middle, lambda y: y >= middle):
        ordered += sorted((b for b in big if in_row(centres[b][0])), key=lambda b: centres[b][1])
    names = [name for row in rows for name in row]
    if len(ordered) != len(names) or [len(r) for r in rows][0] != sum(centres[b][0] < middle for b in big):
        raise SystemExit(f"sheet layout mismatch: found {len(ordered)} subjects for {names}")

    pieces: dict[str, Image.Image] = {}
    for name, b in zip(names, ordered):
        piece = rgba.copy()
        piece[labels != b + 1, 3] = 0
        pieces[name] = trim(Image.fromarray(piece))
    return pieces


def fit(image: Image.Image, canvas: int, content: float, anchor_bottom: bool = False) -> Image.Image:
    """Centre the trimmed artwork on a transparent square, its longest side `content` of the canvas."""
    subject = trim(image)
    scale = canvas * content / max(subject.size)
    size = (max(1, round(subject.width * scale)), max(1, round(subject.height * scale)))
    subject = subject.resize(size, Image.LANCZOS)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    top = canvas - size[1] if anchor_bottom else (canvas - size[1]) // 2
    out.alpha_composite(subject, ((canvas - size[0]) // 2, top))
    return out


def bounded(image: Image.Image, longest: int) -> Image.Image:
    subject = trim(image)
    scale = longest / max(subject.size)
    return subject.resize((round(subject.width * scale), round(subject.height * scale)), Image.LANCZOS)


def backdrop_colour(image: Image.Image) -> tuple[int, int, int]:
    rgb = np.array(image.convert("RGB"))
    corners = np.concatenate([rgb[:24, :24], rgb[:24, -24:], rgb[-24:, :24], rgb[-24:, -24:]]).reshape(-1, 3)
    return tuple(int(c) for c in np.median(corners, axis=0))


def adaptive_foreground(icon: Image.Image, canvas: int = 1024, content: float = 0.7) -> Image.Image:
    """The app icon, shrunk into Android's safe zone with its square edge feathered away.

    The painting fades into its own flat backdrop, so there is no honest outline to cut along.
    Instead the launcher draws that same backdrop colour (`android.adaptiveIcon.backgroundColor`)
    and the feathered square dissolves into it.
    """
    side = round(canvas * content)
    art = icon.convert("RGBA").resize((side, side), Image.LANCZOS)
    feather = round(side * 0.06)
    ramp = np.clip(np.minimum(np.arange(side), np.arange(side)[::-1]) / feather, 0.0, 1.0)
    alpha = Image.fromarray((np.minimum.outer(ramp, ramp) * 255).astype(np.uint8), "L")
    art.putalpha(alpha)
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    out.alpha_composite(art, ((canvas - side) // 2, (canvas - side) // 2))
    return out


def save(image: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    image.save(path, optimize=True)


def main() -> None:
    for directory in (MASTERS, APP):
        if directory.exists():
            shutil.rmtree(directory)

    masters: dict[str, Image.Image] = {}
    for sheet, (category, rows) in SHEETS.items():
        source = Image.open(ORIGINALS / sheet)
        source = remove_checkerboard(source) if sheet in CHECKERBOARD else clean_alpha(source)
        for name, piece in split(source, rows).items():
            masters[f"{category}/{name}"] = piece
    for original, name in SINGLES.items():
        masters[name] = trim(clean_alpha(Image.open(ORIGINALS / original)))
    for original, name in OPAQUE.items():
        masters[name] = Image.open(ORIGINALS / original).convert("RGB")
    for name, image in masters.items():
        save(image, MASTERS / f"{name}.png")

    for name, image in masters.items():
        category, _, leaf = name.partition("/")
        if category == "chore-icons" and not leaf.startswith("extra/"):
            save(fit(image, 256, 0.92), APP / "chore-icons" / f"{leaf}.png")
        elif category == "mascots":
            # Square and bottom-aligned, so every pose sits on the same baseline at a given size.
            save(fit(image, 512, 1.0, anchor_bottom=True), APP / "mascots" / f"{leaf}.png")
        elif category == "botanicals":
            save(bounded(image, 512), APP / "botanicals" / f"{leaf}.png")
        elif category == "shortcuts":
            # Android masks launcher shortcuts adaptive-style: keep the art in the central 66 %.
            save(fit(image, 432, 0.62), APP / "shortcuts" / f"{leaf}.png")

    icon = masters["app/icon"].resize((1024, 1024), Image.LANCZOS)
    save(icon, APP / "icon.png")
    save(adaptive_foreground(masters["app/icon"]), APP / "adaptive-icon.png")
    side = int(icon.width * 0.86)
    left = (icon.width - side) // 2
    save(icon.crop((left, 40, left + side, 40 + side)).resize((48, 48), Image.LANCZOS), APP / "favicon.png")
    splash = trim(masters["app/splash"])
    save(splash.resize((720, round(splash.height * 720 / splash.width)), Image.LANCZOS), APP / "splash.png")

    print("adaptive icon backgroundColor: #%02X%02X%02X" % backdrop_colour(masters["app/icon"]))
    print(f"{len(masters)} masters -> {MASTERS.relative_to(ROOT)}")
    print(f"{sum(1 for _ in APP.rglob('*.png'))} app files -> {APP.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
