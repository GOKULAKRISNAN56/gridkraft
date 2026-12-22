# Grid App for Artists — Module Index & Implementation Plan

All modules are separated individually to match the **8 reference screenshots exactly as shown**. Each module file specifies the exact UI layout, controls, labels, default values, state schema, logic, component structure, and acceptance checklist.

---

## Module Map

| # | Module File | Ref Image | Bottom Tab | Purpose |
| :- | :--- | :-: | :-: | :--- |
| 1 | [01_home_screen.md](file:///d:/project%20works/Grid%20app/docs/modules/01_home_screen.md) | Page 1 | — (Root) | Branding, Recent projects strip, New Project import, Pro crown, Settings |
| 2 | [02_prepare_canvas.md](file:///d:/project%20works/Grid%20app/docs/modules/02_prepare_canvas.md) | Page 2 | Tab 1 (Square) | Crop handles, flip, straighten slider, 90° rotate, paper size, orientation, border |
| 3 | [03_adjustments_and_filters.md](file:///d:/project%20works/Grid%20app/docs/modules/03_adjustments_and_filters.md) | Page 3 | Tab 2 (Sliders) | Brightness, Contrast, Saturation, Hue sliders; Grayscale & Invert checkboxes |
| 4 | [04_grid_lines.md](file:///d:/project%20works/Grid%20app/docs/modules/04_grid_lines.md) | Page 4 | Tab 3 (Grid) | Line style/width, label mode/size/format, box size (`W × H`), diagonal, color |
| 5 | [05_drawing_assistant_tools.md](file:///d:/project%20works/Grid%20app/docs/modules/05_drawing_assistant_tools.md) | Page 5 | Tab 4 (Tools) | Zoom/pan, 90° rotate gesture, Compare, Real Size, Lock, HideGrid, Fullscreen |
| 6 | [06_compare_trace_camera.md](file:///d:/project%20works/Grid%20app/docs/modules/06_compare_trace_camera.md) | Page 6 | Tab 4 → Compare | Live rear camera feed with semi-transparent reference + grid & opacity slider |
| 7 | [07_color_identifier.md](file:///d:/project%20works/Grid%20app/docs/modules/07_color_identifier.md) | Page 7 | Tab 5 (Shapes) | Fullscreen eyedropper loupe, HEX/RGB/HSL readout, pigment brand/set matcher |
| 8 | [08_multiple_themes.md](file:///d:/project%20works/Grid%20app/docs/modules/08_multiple_themes.md) | Page 8 | Settings → Theme | App-wide theming (Default Light + Pastel, Mauve/Slate, Deep Navy, Dark) |

---

## Navigation Flow (Matching Screenshots)

```mermaid
flowchart LR
    Home["01 Home Screen"] -->|"New Project / Recent Thumbnail"| Editor["Editor Shell (5 Bottom Tabs)"]
    Home -->|"Crown Icon"| Pro["Pro / Premium Sheet"]
    Home -->|"Gear Icon"| Settings["Settings"]
    Settings --> Themes["08 Multiple Themes"]
    Home -->|"> Arrow"| AllProjects["All Projects List"]

    subgraph Editor["Editor Shell (Blue 5-Icon Bottom Bar)"]
        T1["Tab 1: 02 Prepare Canvas"]
        T2["Tab 2: 03 Adjustments"]
        T3["Tab 3: 04 Grid Lines"]
        T4["Tab 4: 05 Tools / Assist"]
    end

    T4 -->|"Compare Button (Star Badge)"| Compare["06 Compare / Trace Camera"]
    Editor -->|"Tab 5 (Shapes Icon)"| Color["07 Color Identifier Modal"]
```

### Shared Editor Bottom Bar (Exact Order from Ref Pages 2–6)

Solid blue bar with 5 white icons and a thin white top indicator bar above the active tab:

1. **Square** → `02_prepare_canvas`
2. **Sliders** → `03_adjustments_and_filters`
3. **3×3 Grid** → `04_grid_lines`
4. **Crossed Tools** → `05_drawing_assistant_tools`
5. **Shapes (Triangle / Circle / Square)** → `07_color_identifier` (opens fullscreen modal with `X` close)

---

## Suggested Build Order

| Step | Modules | Deliverable |
| :-: | :--- | :--- |
| 1 | `08` + `01` | App shell, theme tokens, local project storage, Home screen matching Page 1 & Page 8 |
| 2 | `02` | Shared Editor shell + 5-tab bar + Canvas tab (crop, flip, rotate, paper preset, border) |
| 3 | `03` | Live non-destructive color matrix pipeline (4 sliders + Grayscale + Invert) |
| 4 | `04` | Physical-unit grid geometry engine, line styles, diagonals, labels, color swatch |
| 5 | `05` | Interactive zoom/pan viewport, 90° rotate, Real Size DPI math, Lock, HideGrid, Fullscreen |
| 6 | `06` | Camera feed behind semi-transparent reference + grid with floating blue opacity slider |
| 7 | `07` | Draggable loupe magnifier, HEX/RGB/HSL sampling, CIEDE2000 pigment brand matcher |
| 8 | Polish | Settings screen, Pro gating (gold star on `Compare` & extra themes), unit tests, QA |

---

## Shared Non-Destructive Project State

All modules read/write one shared `Project` record so edits never degrade the source photo:

```json
{
  "id": "uuid",
  "title": "Untitled Project",
  "sourceImagePath": "projects/<id>/source.jpg",
  "thumbnailPath": "projects/<id>/thumb.jpg",
  "createdAt": "ISO-8601",
  "updatedAt": "ISO-8601",
  "canvas": {},
  "adjustments": {},
  "grid": {},
  "viewport": {}
}
```
