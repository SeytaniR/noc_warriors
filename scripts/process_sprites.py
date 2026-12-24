"""
scripts/process_sprites.py

Normalizes raw AI-generated 2D HQ comic-book assets into clean, transparent
RGBA sprite sheets and optimized backgrounds in `public/assets/`.

Key features:
- Copies raw generated `.jpg` outputs from the artifact directory into `assets_raw/`.
- Removes solid `#FF00FF` magenta backgrounds via border flood-fill + enclosed pocket
  cleanup + 1px anti-halo edge decontamination.
- Groups foreground pixels using 8-connected components and assigns each component
  to the nearest of the 4 quadrant pose centers so outstretched weapons (like
  Cledenir's badisco crossing the 50% midline) are NEVER sliced!
- Converts pitch-black VFX backgrounds into smooth luminance alpha.
- Aligns every frame cleanly into a 512x512 (2x2 of 256x256) RGBA PNG.
"""

from collections import deque
from pathlib import Path
import shutil
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "assets_raw"
OUT_DIR = ROOT / "assets"
ARTIFACT_DIR = Path(
    r"C:\Users\Dell\.gemini\antigravity\brain\60b20437-c882-40ce-be29-659159aeec79"
)

RAW_SOURCES = {
    "cledenir_portrait_raw.jpg": ARTIFACT_DIR / "cledenir_portrait_raw_v2_1796419280759.jpg",
    "cledenir_sheet_raw.jpg": ARTIFACT_DIR / "cledenir_sheet_raw_final_1796419318970.jpg",
    "thiago_portrait_raw.jpg": ARTIFACT_DIR / "thiago_portrait_raw_1796421057697.jpg",
    "thiago_sheet_raw.jpg": ARTIFACT_DIR / "thiago_sheet_raw_1796670933264.jpg",
    "filipe_portrait_raw.jpg": ARTIFACT_DIR / "filipe_portrait_raw_1796675478001.jpg",
    "filipe_sheet_raw.jpg": ARTIFACT_DIR / "filipe_sheet_raw_1796675848530.jpg",
    "bruno_portrait_raw.jpg": ARTIFACT_DIR / "bruno_portrait_raw_1796677771014.jpg",
    "bruno_sheet_raw.jpg": ARTIFACT_DIR / "bruno_sheet_raw_1796678077115.jpg",
    "paulo_portrait_raw.jpg": ARTIFACT_DIR / "paulo_portrait_raw_1796846057122.jpg",
    "paulo_sheet_raw.jpg": ARTIFACT_DIR / "paulo_sheet_raw_1796846167108.jpg",
    "fernando_portrait_raw.jpg": ARTIFACT_DIR / "fernando_portrait_raw_1796748048092.jpg",
    "fernando_sheet_raw.jpg": ARTIFACT_DIR / "fernando_sheet_raw_v2_1796845354838.jpg",
    "gilbert_portrait_raw.jpg": ARTIFACT_DIR / "gilbert_portrait_v2_1796927451212.jpg",
    "gilbert_sheet_raw.jpg": ARTIFACT_DIR / "gilbert_sheet_raw_1796928065083.jpg",
    "joao_portrait_raw.jpg": ARTIFACT_DIR / "joao_portrait_preview_1796927638239.jpg",
    "joao_sheet_raw.jpg": ARTIFACT_DIR / "joao_sheet_raw_1796928048715.jpg",
    "field_tech_sheet_raw.jpg": ARTIFACT_DIR / "field_tech_sheet_raw_1796934771179.jpg",
    "sales_rep_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\sales_rep_sheet_raw_1796936319157.jpg"
    ),
    "field_supervisor_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\field_supervisor_valdir_raw_1797012203026.jpg"
    ),
    "sales_supervisor_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\sales_supervisor_sheet_raw_1797012193873.jpg"
    ),
    "hr_analyst_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\hr_analyst_sheet_raw_1797014741727.jpg"
    ),
    "hr_manager_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\hr_manager_sheet_raw_1797014717922.jpg"
    ),
    "giuliano_portrait_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\giuliano_portrait_raw_1797090738376.jpg"
    ),
    "giuliano_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\giuliano_sheet_raw_1797090748043.jpg"
    ),
    "lp_goblin_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\lp_goblin_sheet_raw_1797091825284.jpg"
    ),
    "gi_drone_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\gi_drone_sheet_raw_1797103642662.jpg"
    ),
    "gi_boss_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\gi_boss_sheet_raw_1797103657410.jpg"
    ),
    "bruno_ox_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\bruno_ox_sheet_raw_1798135553013.jpg"
    ),
    "gi_boss_tatiane_sheet_raw.jpg": Path(
        r"C:\Users\Dani\.gemini\antigravity\brain\8a053952-39e2-4c28-acda-c30d708865a7\gi_boss_tatiane_sheet_raw_v2_1798152673542.jpg"
    ),
    "vfx_sheet_raw.jpg": ARTIFACT_DIR / "vfx_sheet_raw_1796419253565.jpg",
    "noc_arena_bg_raw.jpg": ARTIFACT_DIR / "noc_arena_bg_raw_1796419251375.jpg",
}

CELL_SIZE = 256
SHEET_SIZE = CELL_SIZE * 2
PADDING = 10


def sync_raw_assets() -> None:
    """Copy generated artifact images into `assets_raw/` if present."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)
    for dest_name, src_path in RAW_SOURCES.items():
        if src_path.exists():
            shutil.copy2(src_path, RAW_DIR / dest_name)


def is_magenta_bg(r: int, g: int, b: int) -> bool:
    """Return True if pixel closely matches balanced chroma-key magenta (#FF00FF), preserving blue-shifted purples."""
    magenta_dominance = ((r + b) * 0.5) - g
    rb_balance = abs(r - b)
    return rb_balance < 45 and (
        (r > 145 and b > 145 and g < 120 and magenta_dominance > 50)
        or (r > 180 and b > 180 and magenta_dominance > 35)
    )


def remove_magenta_whole_sheet(img: Image.Image) -> Image.Image:
    """Flood-fill remove magenta background across the full sheet + enclosed pockets."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = [[False] * w for _ in range(h)]
    queue: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            r, g, b, _ = px[x, y]
            if is_magenta_bg(r, g, b):
                visited[y][x] = True
                queue.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not visited[y][x]:
                r, g, b, _ = px[x, y]
                if is_magenta_bg(r, g, b):
                    visited[y][x] = True
                    queue.append((x, y))

    while queue:
        cx, cy = queue.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                r, g, b, _ = px[nx, ny]
                if is_magenta_bg(r, g, b):
                    visited[ny][nx] = True
                    queue.append((nx, ny))

    # Remove enclosed bright balanced magenta pockets (e.g., loops inside coiled cords)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if (
                a > 0
                and abs(r - b) < 35
                and r > 185
                and b > 185
                and g < 95
                and (((r + b) * 0.5) - g) > 85
            ):
                px[x, y] = (0, 0, 0, 0)

    # 1px anti-halo edge decontamination
    neighbors = ((-1, 0), (1, 0), (0, -1), (0, 1))
    updates: list[tuple[int, int, tuple[int, int, int, int]]] = []
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            touches_bg = any(
                0 <= x + dx < w and 0 <= y + dy < h and px[x + dx, y + dy][3] == 0
                for dx, dy in neighbors
            )
            if touches_bg:
                dom = ((r + b) * 0.5) - g
                if dom > 22:
                    new_r = min(r, g + 16)
                    new_b = min(b, g + 16)
                    new_a = 135 if dom > 45 else 210
                    updates.append((x, y, (new_r, g, new_b, new_a)))

    for x, y, val in updates:
        px[x, y] = val

    return rgba


def extract_4_poses_by_components(cleaned: Image.Image) -> list[Image.Image]:
    """
    Find 8-connected foreground islands and cluster them into the 4 quadrant poses
    so limbs/weapons extending slightly past 50% never get cut off.
    """
    w, h = cleaned.size
    px = cleaned.load()
    seen = [[False] * w for _ in range(h)]
    components: list[dict] = []

    dirs = ((-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1))
    for y in range(h):
        for x in range(w):
            if seen[y][x] or px[x, y][3] == 0:
                continue
            q = deque([(x, y)])
            seen[y][x] = True
            pixels = []
            sum_x = 0
            sum_y = 0
            min_x = max_x = x
            min_y = max_y = y
            while q:
                cx, cy = q.popleft()
                pixels.append((cx, cy))
                sum_x += cx
                sum_y += cy
                if cx < min_x:
                    min_x = cx
                if cx > max_x:
                    max_x = cx
                if cy < min_y:
                    min_y = cy
                if cy > max_y:
                    max_y = cy
                for dx, dy in dirs:
                    nx, ny = cx + dx, cy + dy
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 0:
                        seen[ny][nx] = True
                        q.append((nx, ny))

            area = len(pixels)
            if area >= 6:
                components.append(
                    {
                        "pixels": pixels,
                        "area": area,
                        "cx": sum_x / area,
                        "cy": sum_y / area,
                        "bbox": (min_x, min_y, max_x, max_y),
                    }
                )

    # Ideal centers for the 4 quadrants (TL, TR, BL, BR)
    quad_centers = [
        (w * 0.25, h * 0.25),
        (w * 0.75, h * 0.25),
        (w * 0.25, h * 0.75),
        (w * 0.75, h * 0.75),
    ]

    # Pick the largest component closest to each quadrant center as the 4 body anchors
    anchors: list[dict | None] = [None, None, None, None]
    major_comps = sorted(components, key=lambda c: c["area"], reverse=True)[:12]
    for qi, (qx, qy) in enumerate(quad_centers):
        best = None
        best_score = float("inf")
        for comp in major_comps:
            dist = ((comp["cx"] - qx) ** 2 + (comp["cy"] - qy) ** 2) ** 0.5
            score = dist - (comp["area"] ** 0.5) * 0.4
            if score < best_score:
                best_score = score
                best = comp
        anchors[qi] = best

    # Assign every component (body + tiny cable sparks/motion lines) to nearest anchor bbox
    buckets: list[list[dict]] = [[], [], [], []]
    for comp in components:
        best_q = 0
        best_dist = float("inf")
        for qi, anchor in enumerate(anchors):
            if anchor is None:
                continue
            ax0, ay0, ax1, ay1 = anchor["bbox"]
            dx = max(ax0 - comp["cx"], 0, comp["cx"] - ax1)
            dy = max(ay0 - comp["cy"], 0, comp["cy"] - ay1)
            dist = (dx * dx + dy * dy) ** 0.5
            if dist < best_dist:
                best_dist = dist
                best_q = qi
        buckets[best_q].append(comp)

    frames: list[Image.Image] = []
    for qi in range(4):
        comps = buckets[qi]
        if not comps:
            frames.append(Image.new("RGBA", (CELL_SIZE, CELL_SIZE), (0, 0, 0, 0)))
            continue
        min_x = min(c["bbox"][0] for c in comps)
        min_y = min(c["bbox"][1] for c in comps)
        max_x = max(c["bbox"][2] for c in comps)
        max_y = max(c["bbox"][3] for c in comps)
        frame = Image.new("RGBA", (max_x - min_x + 1, max_y - min_y + 1), (0, 0, 0, 0))
        fpx = frame.load()
        for comp in comps:
            for x, y in comp["pixels"]:
                fpx[x - min_x, y - min_y] = px[x, y]
        frames.append(frame)

    return frames


def remove_black_vfx_bg(quad: Image.Image) -> Image.Image:
    """Convert pure black VFX background into smooth luminance alpha."""
    img = quad.convert("RGBA")
    w, h = img.size
    px = img.load()
    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            lum = max(r, g, b)
            if lum <= 14:
                px[x, y] = (0, 0, 0, 0)
            else:
                alpha = min(255, int((lum - 14) * 1.45))
                px[x, y] = (r, g, b, alpha)
    return img


def pack_magenta_sheet(src_path: Path, dst_path: Path) -> None:
    """Clean magenta background, extract 4 poses safely, and pack 512x512 sheet."""
    raw = Image.open(src_path)
    cleaned = remove_magenta_whole_sheet(raw)
    poses = extract_4_poses_by_components(cleaned)

    out = Image.new("RGBA", (SHEET_SIZE, SHEET_SIZE), (0, 0, 0, 0))
    usable = CELL_SIZE - (PADDING * 2)

    for idx, pose in enumerate(poses):
        bbox = pose.getbbox()
        if not bbox:
            continue
        cropped = pose.crop(bbox)
        cw, ch = cropped.size
        scale = min(usable / cw, usable / ch)
        new_w = max(1, int(round(cw * scale)))
        new_h = max(1, int(round(ch * scale)))
        resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

        col = idx % 2
        row = idx // 2
        dest_x = col * CELL_SIZE + (CELL_SIZE - new_w) // 2
        dest_y = row * CELL_SIZE + CELL_SIZE - PADDING - new_h
        out.paste(resized, (dest_x, dest_y), resized)

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst_path, "PNG", optimize=True)
    print(f"Saved character sheet: {dst_path}")


def pack_vfx_sheet(src_path: Path, dst_path: Path) -> None:
    """Split 2x2 VFX sheet, convert black bg to alpha, and center in 512x512 RGBA PNG."""
    raw = Image.open(src_path).convert("RGBA")
    rw, rh = raw.size
    hw, hh = rw // 2, rh // 2

    out = Image.new("RGBA", (SHEET_SIZE, SHEET_SIZE), (0, 0, 0, 0))
    usable = CELL_SIZE - (PADDING * 2)

    quadrants = [(0, 0, hw, hh), (hw, 0, rw, hh), (0, hh, hw, rh), (hw, hh, rw, rh)]
    for idx, box in enumerate(quadrants):
        cleaned = remove_black_vfx_bg(raw.crop(box))
        bbox = cleaned.getbbox()
        if not bbox:
            continue
        cropped = cleaned.crop(bbox)
        cw, ch = cropped.size
        scale = min(usable / cw, usable / ch)
        new_w = max(1, int(round(cw * scale)))
        new_h = max(1, int(round(ch * scale)))
        resized = cropped.resize((new_w, new_h), Image.Resampling.LANCZOS)

        col = idx % 2
        row = idx // 2
        dest_x = col * CELL_SIZE + (CELL_SIZE - new_w) // 2
        dest_y = row * CELL_SIZE + (CELL_SIZE - new_h) // 2
        out.paste(resized, (dest_x, dest_y), resized)

    dst_path.parent.mkdir(parents=True, exist_ok=True)
    out.save(dst_path, "PNG", optimize=True)
    print(f"Saved VFX sheet: {dst_path}")


def process_simple_image(src_path: Path, dst_path: Path, size: tuple[int, int]) -> None:
    """Resize portrait or background cleanly into `public/assets/`."""
    img = Image.open(src_path).convert("RGBA")
    resized = img.resize(size, Image.Resampling.LANCZOS)
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    resized.save(dst_path, "PNG", optimize=True)
    print(f"Saved image: {dst_path} ({size[0]}x{size[1]})")


def main() -> None:
    sync_raw_assets()
    for sheet_name, out_name in (
        ("cledenir_sheet_raw.jpg", "cledenir_sheet.png"),
        ("thiago_sheet_raw.jpg", "thiago_sheet.png"),
        ("filipe_sheet_raw.jpg", "filipe_sheet.png"),
        ("bruno_sheet_raw.jpg", "bruno_sheet.png"),
        ("paulo_sheet_raw.jpg", "paulo_sheet.png"),
        ("fernando_sheet_raw.jpg", "fernando_sheet.png"),
        ("gilbert_sheet_raw.jpg", "gilbert_sheet.png"),
        ("joao_sheet_raw.jpg", "joao_sheet.png"),
        ("field_tech_sheet_raw.jpg", "field_tech_sheet.png"),
        ("sales_rep_sheet_raw.jpg", "sales_rep_sheet.png"),
        ("field_supervisor_sheet_raw.jpg", "field_supervisor_sheet.png"),
        ("sales_supervisor_sheet_raw.jpg", "sales_supervisor_sheet.png"),
        ("hr_analyst_sheet_raw.jpg", "hr_analyst_sheet.png"),
        ("hr_manager_sheet_raw.jpg", "hr_manager_sheet.png"),
        ("giuliano_sheet_raw.jpg", "giuliano_sheet.png"),
        ("lp_goblin_sheet_raw.jpg", "lp_goblin_sheet.png"),
        ("gi_drone_sheet_raw.jpg", "gi_drone_sheet.png"),
        ("gi_boss_sheet_raw.jpg", "gi_boss_sheet.png"),
        ("bruno_ox_sheet_raw.jpg", "bruno_ox_sheet.png"),
        ("gi_boss_tatiane_sheet_raw.jpg", "gi_boss_tatiane_sheet.png"),
    ):
        if (RAW_DIR / sheet_name).exists():
            pack_magenta_sheet(RAW_DIR / sheet_name, OUT_DIR / out_name)

    if (RAW_DIR / "vfx_sheet_raw.jpg").exists():
        pack_vfx_sheet(RAW_DIR / "vfx_sheet_raw.jpg", OUT_DIR / "vfx_sheet.png")

    for portrait_name, out_name in (
        ("cledenir_portrait_raw.jpg", "cledenir_portrait.png"),
        ("thiago_portrait_raw.jpg", "thiago_portrait.png"),
        ("filipe_portrait_raw.jpg", "filipe_portrait.png"),
        ("bruno_portrait_raw.jpg", "bruno_portrait.png"),
        ("paulo_portrait_raw.jpg", "paulo_portrait.png"),
        ("fernando_portrait_raw.jpg", "fernando_portrait.png"),
        ("gilbert_portrait_raw.jpg", "gilbert_portrait.png"),
        ("joao_portrait_raw.jpg", "joao_portrait.png"),
        ("giuliano_portrait_raw.jpg", "giuliano_portrait.png"),
    ):
        if (RAW_DIR / portrait_name).exists():
            process_simple_image(RAW_DIR / portrait_name, OUT_DIR / out_name, (256, 256))

    if (RAW_DIR / "noc_arena_bg_raw.jpg").exists():
        process_simple_image(RAW_DIR / "noc_arena_bg_raw.jpg", OUT_DIR / "noc_arena_bg.png", (1280, 720))


if __name__ == "__main__":
    main()
