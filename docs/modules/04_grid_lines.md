# Module 04 — Grid Lines (Ref Page 4: "Make Grid Lines!")

**Editor Tab:** Tab 3 (3×3 Grid icon — active in bottom blue bar)

## 1. Exact UI Layout (As Shown in Updated Reference Images)

- **Top Canvas Stage (pure black `#000000`, zoomable & pannable):**
  - Framed image with border margin and live vector grid + diagonals + coordinate labels.
  - When **`Edge Only`** is selected, crisp row & column indices render along **all 4 outer edges** (top, bottom, left, right).
- **Control Panel (`#17283D` dark navy panel with joined `#000000` rounded boxes bordered in `#6E7885`):**
  - **Row 1:**
    - `Line`: **`Solid ▼`** (`Solid`, `Dash`, `Point`) | **`px`** width input.
    - `Label`: **`Edge Only ▼`** (`Off`, `All Boxes`, `Edge Only`) | **`Medium ▼`** (`Smaller`, `Small`, `Medium`, `Large`, `Larger`) | **`1-1 ▼`** (**`1-1`**, **`1-A`**, **`A-1`**, **`A-A`**).
  - **Row 2:**
    - `Box Size`: **`2 x 2`** | **`cm ▼`** (`cm`, `mm`, `inch`, `px`, **`box`** — exact `W × H` equal cell divisions).
    - `Diagonal`: **`On ▼`** (`On`, `Off`).
    - `Color`: square solid color swatch button opening the blue HSVA color picker popup with **`All` | `Line` | `Diagonal` | `Label`** tabs for independent colors & opacities.
- **Bottom Navigation Bar:** Solid blue (`#2574D9`), **Tab 3 (3×3 Grid)** active with flush white top indicator line.

---

## 2. Controls & Options

| Control | Exact Visible Default | Options |
| :--- | :---: | :--- |
| Line Style | `Solid` | `Solid`, `Dashed`, `Point` |
| Line Width | `1 px` | Positive numeric (`0.5`–`10 px`) |
| Label Scope | `All Boxes` | `All Boxes`, `Edges Only`, `Off` |
| Label Size | `Medium` | `Small`, `Medium`, `Large` |
| Label Format | `A-1` | `A-1`, `1-A`, `A1`, `1, 2, 3...` (sequential) |
| Box Size | `5 x 5 cm` | Any positive `W × H` in `mm`, `cm`, `in` |
| Diagonal | `On` | `On` (X cross), `Off` |
| Color | `#FFFFFF` (white swatch) | Color picker dialog (RGBA so opacity can also be chosen) |

---

## 3. State Schema

```json
{
  "grid": {
    "visible": true,
    "opacity": 1.0,
    "lineStyle": "solid",
    "lineWidthPx": 1.0,
    "colorHex": "#FFFFFFFF",
    "boxWidth": 5.0,
    "boxHeight": 5.0,
    "unit": "cm",
    "showDiagonals": true,
    "labelMode": "all_boxes",
    "labelSize": "medium",
    "labelFormat": "A-1"
  }
}
```

---

## 4. Core Grid Geometry Logic

1. Convert `boxWidth` and `boxHeight` to `mm`:
   - `mm`: `v`, `cm`: `v * 10`, `in`: `v * 25.4`
2. Compute inner drawable paper area from Module 02 (`innerWidthMm`, `innerHeightMm`).
3. Compute column/row count:
   - `cols = ceil(innerWidthMm / boxWidthMm)`
   - `rows = ceil(innerHeightMm / boxHeightMm)`
4. For each cell `(r, c)`:
   - Convert cell bounds `(c * boxWidthMm, r * boxHeightMm)` to viewport pixels using `scale = imagePxWidth / innerWidthMm`.
   - Clip the last partial row/column cleanly to the drawable image boundary.
   - Draw border lines using `Solid` path, `Dashed` dash-array, or `Point` dot-array.
   - If `showDiagonals == true`, draw both diagonals clipped to the cell rectangle (keeping diagonal slopes accurate for partial edge cells).
   - Render cell label based on `labelMode`, `labelSize`, and `labelFormat`.

---

## 5. Internal Components

- `GridTabView`
- `GridOverlayPainter` (reusable in Tabs 1, 2, 3, 4, Compare, and Export)
- `GridGeometryEngine` (pure Dart/Kotlin/TS math class + unit tests)
- `LineStyleDropdown` (popup matching blue `Solid / Dashed / Point` menu)
- `LabelControlsRow` (Scope, Size, Format dropdowns)
- `BoxSizeInputRow` (`W x H` + unit dropdown)
- `GridColorPickerDialog`

---

## 6. Acceptance Criteria

- [ ] Matches Page 4 layout & exact default labels: `Solid`, `1 px`, `All Boxes`, `Medium`, `A-1`, `5 x 5 cm`, `Diagonal: On`, `Color` swatch.
- [ ] `Solid`, `Dashed`, and `Point` popup renders cleanly and updates lines instantaneously.
- [ ] Changing `Box Size` (e.g., `5 x 5 cm` → `2 x 2 cm`) accurately recalculates cell count against the paper dimensions minus borders.
- [ ] Partial edge boxes clip cleanly without overflowing into the border margin.
- [ ] Labels remain crisp and legible across light & dark image zones.
