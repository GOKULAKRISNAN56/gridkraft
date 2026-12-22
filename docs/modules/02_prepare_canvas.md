# Module 02 — Prepare Canvas (Ref Page 2: "Prepare Canvas!")

**Editor Tab:** Tab 1 (Square icon — active in bottom blue bar)

## 1. Exact UI Layout (As Shown in Updated Reference Images)

- **Top Canvas Stage (`#525252` dark gray background):**
  - Displays the **entire uncropped image** behind the crop rectangle; areas outside the crop box are dimmed with a translucent scrim.
  - Inside the crop frame: full-brightness image + border frame + live grid preview clipped to the inner drawable area.
  - **Crop Overlay:** thick solid white **L-shaped corner handles** (4) + white **straight midpoint edge bars** (4). Dragging inside the box pans the crop window.
- **Control Panel (`#17283D` dark navy slate panel above bottom tabs):**
  - **Row 1 — Transform Bar:**
    - Left: **Horizontal Flip** icon (solid left box | center divider | dashed right box).
    - Center: **Fine Rotation / Straighten Slider** (light gray track + solid white circular thumb).
    - Right: **90° Rotate** icon (diamond inside clockwise curved arrow).
  - **Row 2 — Joined Black `Canvas` & `Border` Boxes (`#000000` fill, `#6E7885` border):**
    - Left (`Canvas` caption): Preset (**`A4`**) + dimensions (**`21.0 x 29.7 cm`**) | **`▼`** dropdown segment | **Portrait/Landscape Swap** icon segment.
    - Right (`Border` caption): Numeric input (**`0`**) | Unit dropdown (**`cm ▼`**) | **Checkerboard Border Color & Transparency Swatch** button.
  - **Canvas Preset & Custom Size Popup (Blue `#2A76D9`):**
    - Row 1 (6 columns): `A0`, `A1`, `A2`, `A3`, `A4`, `A5`
    - Row 2 (3 columns): `9x12 inch`, `11x14 inch`, `14x17 inch`
    - Row 3 (3 columns): `18x24 inch`, `Default` (source image pixel dimensions, e.g., `736.0 x 1308.0 px`), `FreeSize`
    - Active preset outlined in white.
    - Divider + `Custom` row: underlined Width input `x` underlined Height input + unit dropdown (`px`, `cm`, `mm`, `inch`).
  - **Border Unit Popup (Blue `#2A76D9`):**
    - Exact vertical options: **`cm`**, **`mm`**, **`inch`**, **`px`**.
  - **Border Color Picker Popup (Blue `#2A76D9`):**
    - Solid blue (`#2A76D9`) floating popup with rounded corners.
    - **2D Saturation/Value square** (draggable white circular handle) + **Vertical Hue rainbow slider bar**.
    - **Checkerboard Alpha/Opacity horizontal slider** (white thumb) + **Eyedropper icon** button (uses native `EyeDropper` or falls back to Color Identifier modal).
    - **Bottom Row:** Large live checkerboard preview swatch + **2×5 quick preset grid** (`Black`, `White`, `Red`, `Yellow`, `Green` / `Cyan`, `Blue`, `Magenta`, `Orange`, `Sky Blue`).
- **Bottom Navigation Bar:** Solid blue (`#2574D9`), 5 white icons — **Tab 1 (Square)** active with flush white top indicator bar; **Tab 4** crossed pencil & ruler; **Tab 5** download/export icon.

---

## 2. Controls & Options

| Control | Values / Behavior |
| :--- | :--- |
| Crop Handles (8) | Drag corners/edges to adjust normalized `cropRect` (`left, top, right, bottom` in `[0..1]`) constrained inside image bounds and active canvas aspect ratio. |
| Horizontal Flip | Toggles `flipHorizontal` (`true`/`false`), mirroring horizontally around center. |
| Straighten Slider | Continuous fine rotation angle (e.g., `-45°` to `+45°`, default `0°`), updating preview smoothly. |
| 90° Rotate Button | Increments `quarterTurns` (`0 → 1 → 2 → 3 → 0`). |
| Canvas Preset Dropdown | `A0`, `A1`, `A2`, `A3 (297.0 x 420.0 mm)`, `A4`, `A5`, `A6`, `Letter`, `Legal`, `Square`, `Custom`. |
| Orientation Toggle | Swaps `widthMm ↔ heightMm` (`portrait` ↔ `landscape`) and updates crop frame immediately. |
| Border Input + Unit | Numeric margin (`>= 0`) with units `mm`, `cm`, `in`. Reduces inner drawable area symmetrically on all 4 sides. |

---

## 3. State Schema

```json
{
  "canvas": {
    "preset": "A3",
    "widthMm": 297.0,
    "heightMm": 420.0,
    "orientation": "portrait",
    "borderValue": 1.0,
    "borderUnit": "cm",
    "cropRect": { "left": 0.0, "top": 0.0, "right": 1.0, "bottom": 1.0 },
    "rotationDeg": 0.0,
    "quarterTurns": 0,
    "flipHorizontal": false
  }
}
```

---

## 4. Core Math

- Convert border to millimeters:
  - `mm`: `v`, `cm`: `v * 10`, `in`: `v * 25.4`
- Clamp border so `2 * borderMm < min(widthMm, heightMm)`.
- Drawable inner rectangle:
  - `innerWidthMm = widthMm - 2 * borderMm`
  - `innerHeightMm = heightMm - 2 * borderMm`
- Transform order (non-destructive):
  1. Quarter-turn rotation (`quarterTurns * 90°`)
  2. Fine rotation (`rotationDeg`)
  3. Horizontal flip (`scaleX = flipHorizontal ? -1 : 1`)
  4. Crop to `cropRect` inside inner drawable rectangle

---

## 5. Internal Components

- `CanvasTabView`
- `CanvasStageViewport` (renders paper rect, border margin, transformed image, grid preview)
- `CropHandlesOverlay` (gesture hit-testing for 4 corners + 4 edges)
- `TransformToolbar` (flip button, straighten slider, 90° rotate button)
- `PaperPresetDropdown` (shows preset name + `W x H mm` subtitle)
- `OrientationToggleButton`
- `BorderInputRow` (numeric field + unit dropdown)
- `PaperPresetsCatalog` (static mm definitions)

---

## 6. Acceptance Criteria

- [ ] Matches Page 2 layout: 8 white crop handles, flip / slider / 90° rotate row, `A3` + `297.0 x 420.0 mm` dropdown, orientation icon, `Border 1 cm`.
- [ ] All transforms remain non-destructive (re-opening the project preserves original photo quality).
- [ ] Changing border or orientation updates the inner image area and live grid immediately.
- [ ] Switching to Tab 2/3/4 preserves every canvas setting.
