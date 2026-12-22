# Module 05 — Drawing Assistant / Tools (Ref Page 5: "Start Drawing...")

**Editor Tab:** Tab 4 (Crossed Tools icon — active with white top indicator bar)

## 1. Exact UI Layout (As Shown in Updated Reference Images)

- **Top Canvas Stage (pure black `#000000` background):**
  - Displays the finalized reference image + border + adjustments + grid + diagonals + coordinate labels.
  - Supports **pinch-to-zoom, wheel zoom, pan/swipe, double-tap reset, and `90° Rotate`**.
- **Tools Action Bar (`#17283D` dark navy bar directly above blue bottom tabs — 6 white icon + label buttons):**
  1. **`Compare`** — overlapping squares icon + gold star badge (opens Camera Compare/Trace overlay).
  2. **`Find Colour`** — palette + eyedropper icon + gold star badge (opens Color Identifier modal).
  3. **`Real Size`** — diagonal ruler icon.
  4. **`Lock`** — padlock icon (disables pan/zoom/rotate).
  5. **`HideGrid`** — slashed grid icon (opens **floating bright blue `#2A76D9` grid opacity slider pill with live `100 %` readout** right above the bar).
  6. **`Fullscreen` / `Restore`** — hides the blue 5-tab bottom bar while keeping the 6-button dark navy Tools bar visible; the 6th button switches to a highlighted rounded square collapse icon labeled **`Restore`**.
- **Bottom Navigation Bar:** Solid blue (`#2574D9`), **Tab 4 (Crossed Pencil & Ruler)** active with flush white top indicator bar.

---

## 2. Tool Behaviors

| Tool | Icon | Behavior |
| :--- | :---: | :--- |
| **`Compare`** | Overlapping squares + yellow star | Checks Pro entitlement (if gated) and opens Module 06 Camera Compare/Trace overlay. |
| **`Real Size`** | Ruler | Snaps viewport zoom so `1 mm` on the virtual paper canvas equals **1 physical mm** on the device screen (based on screen DPI/PPI + user calibration factor). Tapping again toggles back to Fit-to-Screen. |
| **`Lock`** | Padlock | Disables all pan, zoom, and rotate gestures on the canvas so accidental palm/finger touches don't move the reference while drawing. Tapping again unlocks (icon reflects locked state). |
| **`HideGrid`** | Slashed grid | Cycles or toggles grid overlay opacity (e.g., full → dimmed → hidden, or quick toggle + opacity step) so artist can inspect values without lines. |
| **`Fullscreen`** | Corner brackets | Collapses bottom toolbars & system chrome for maximum reference area; shows a minimal exit button/double-tap gesture. |
| **`90° Rotate`** | Two-finger rotate gesture | Rotates viewport viewing angle by `90°` increments without altering crop/export orientation (or updates `quarterTurns`). |

---

## 3. State Schema

```json
{
  "viewport": {
    "scale": 1.0,
    "offsetX": 0.0,
    "offsetY": 0.0,
    "viewQuarterTurns": 0,
    "isRealSize": false,
    "isLocked": false,
    "isFullscreen": false,
    "gridOpacityStep": 1.0,
    "dpiCalibrationFactor": 1.0
  }
}
```

---

## 4. Real Size Calibration Formula

- Device physical pixels per mm:
  - `pxPerMm = (devicePhysicalDpi / 25.4) * dpiCalibrationFactor`
- Logical pixels per mm:
  - `dpPerMm = pxPerMm / devicePixelRatio`
- Exact Real-Size canvas width on screen:
  - `targetCanvasWidthDp = canvas.widthMm * dpPerMm`
- Target zoom scale relative to current fit width:
  - `realSizeScale = targetCanvasWidthDp / fitCanvasWidthDp`

> **Tip:** Some Android devices misreport `xdpi/ydpi`. Provide a simple ruler calibration adjuster in Settings to fine-tune `dpiCalibrationFactor` once.

---

## 5. Internal Components

- `ToolsTabView`
- `InteractiveDrawingViewport` (pan/zoom/twist matrix controller respecting `isLocked`)
- `ToolsActionBar` (exact 5 buttons: `Compare`, `Real Size`, `Lock`, `HideGrid`, `Fullscreen`)
- `ProBadge` (yellow star overlay on `Compare`)
- `RealSizeCalculator` (physical DPI math + calibration factor)
- `FullscreenExitOverlay`

---

## 6. Acceptance Criteria

- [ ] Exact 5 toolbar items and labels match Page 5: `Compare` (yellow star), `Real Size`, `Lock`, `HideGrid`, `Fullscreen`.
- [ ] `Lock` completely blocks accidental pinch/drag/rotate gestures.
- [ ] `Real Size` renders a `5 cm` box at physically ~`5 cm` on screen (checked with a physical ruler after calibration).
- [ ] `HideGrid` toggles/reduces grid opacity smoothly without losing grid configuration.
- [ ] `Fullscreen` hides chrome cleanly and restores it immediately on exit.
- [ ] Pinch-to-zoom and pan maintain crisp vector grid lines and labels (never pixelated).
