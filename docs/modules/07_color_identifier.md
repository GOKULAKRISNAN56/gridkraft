# Module 07 — Color Identifier (Ref Page 7: "Identify the Colour!")

**Entry Point:** **Tab 5** (Geometric Shapes icon in bottom blue bar) → opens fullscreen modal

## 1. Exact UI Layout (As Shown in Image)

- **Top-Right Header Action:** Solid black **`X` close button** to dismiss modal and return to previous Editor tab.
- **Main Stage (white/theme background):**
  - Displays the cropped & adjusted reference image centered (clean, without grid lines).
  - **Draggable Sampling Ring / Loupe:**
    - Large circular ring whose thick border is filled live with the **currently sampled color** (e.g., peach/tan `#dcb095`).
    - Small centered **crosshair target reticle** pinpointing the exact sampled pixel.
- **Bottom Readout Panel (white surface separated by thin top divider line):**
  - **Row 1 — Color Value Strip:**
    - Left: Solid square **color swatch** of sampled pixel.
    - Text readouts across one row:
      - HEX: **`#dcb095`**
      - RGB: **`rgb(220,176,149)`**
      - HSL: **`hsl(22,32%,86%)`**
  - **Row 2 — Physical Art Supply / Pigment Matcher (3 columns separated by thin vertical lines):**
    - Col 1 (Dropdown): Brand name (**`Polychromos`**) + set subtitle (**`60 color set`**) + down arrow.
    - Col 2 (Matched Pigment Info): Pigment name (**`Burnt Ochre`**) + code & lightfastness stars (**`187***`**).
    - Col 3 (Match Preview): Matched pigment swatch rectangle + similarity percentage (**`80.3 %`**).

---

## 2. User Interactions

| Element | Behavior |
| :--- | :--- |
| Drag Loupe / Tap Image | Moves sampling reticle to any pixel in the image; clamps strictly to image bounds; updates swatch, HEX, RGB, HSL, and brand match in real time. |
| Brand / Set Dropdown | Switches pigment database (e.g., `Polychromos` 60-color set, other sets/brands); immediately re-ranks best match. |
| HEX / RGB / HSL Text | *(Optional subtle enhancement)* Tap to copy value to clipboard. |
| `X` Close Button | Closes modal and returns to the active Editor tab. |

---

## 3. State Schema

```json
{
  "colorPicker": {
    "sampleX": 0.48,
    "sampleY": 0.62,
    "sampledHex": "#dcb095",
    "rgb": [220, 176, 149],
    "hsl": [22, 32, 86],
    "selectedPaletteId": "polychromos_60",
    "bestMatch": {
      "brand": "Polychromos",
      "setLabel": "60 color set",
      "name": "Burnt Ochre",
      "code": "187***",
      "hex": "#c98552",
      "matchPercent": 80.3
    }
  }
}
```

---

## 4. Bundled Pigment Data Format (Offline JSON)

```json
{
  "paletteId": "polychromos_60",
  "brand": "Polychromos",
  "setLabel": "60 color set",
  "colors": [
    {
      "code": "187",
      "lightfastness": "***",
      "name": "Burnt Ochre",
      "hex": "#c98552",
      "rgb": [201, 133, 82],
      "lab": [60.8, 22.1, 36.4]
    }
  ]
}
```

---

## 5. Exact Color Conversion & Matching Math

1. **Pixel Sampling:** Read pixel from the offscreen RGBA buffer of the cropped/adjusted image using normalized `(sampleX, sampleY)` mapped directly to buffer `(px, py)` (avoids any screen-scaling mismatch).
2. **RGB → HSL:** Standard Hue `[0..360]`, Saturation `[0..100%]`, Lightness `[0..100%]`.
3. **RGB → CIE Lab (D65 illuminant):**
   - Linearize sRGB → convert to CIE XYZ → convert to CIE `L*a*b*`.
4. **Nearest Pigment Match (CIEDE2000 / ΔE00):**
   - Compute perceptual distance $\Delta E_{00}$ against every pigment in the selected palette (using precomputed `lab` values for instant lookup).
   - Pick the minimum $\Delta E_{00}$.
   - Convert to percentage similarity (exact match = `100.0%`, decreasing smoothly as distance increases, clamped `[0..100]`).

---

## 6. Internal Components

- `ColorIdentifierModal`
- `EyedropperLoupeOverlay` (colored ring border + centered crosshair + drag gesture handler)
- `PixelSamplerService` (cached RGBA buffer for instant pixel read)
- `ColorValueStrip` (swatch + HEX + RGB + HSL)
- `PigmentMatcherPanel` (3-column bar: Brand/Set dropdown, Name/Code, Swatch + `%`)
- `ColorMath` (RGB/HEX/HSL/Lab + CIEDE2000 + unit tests)
- `PigmentCatalogRepository` (loads bundled JSON sets)

---

## 7. Acceptance Criteria

- [ ] Matches Page 7 layout exactly: `X` close top-right, clean image, colored circular sampling ring with center crosshair, 2-row bottom panel (`swatch + HEX/RGB/HSL` and 3-column `Brand/Set | Name/Code | Swatch + %`).
- [ ] Sampled color matches the exact pixel under the crosshair at all image aspect ratios.
- [ ] Dragging runs smoothly at 60 FPS with zero stutter.
- [ ] Switching brand/set dropdown updates pigment name, code, swatch, and `%` immediately.
- [ ] Pure math unit tests pass for known RGB↔HSL↔Lab and CIEDE2000 test vectors.
