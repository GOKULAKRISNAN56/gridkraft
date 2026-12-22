# Module 08 — Multiple Themes (Ref Page 8: "Multiple Themes!")

**Entry Point:** Settings (Gear icon on Home Screen) → Theme Selector

## 1. Exact Themes Shown in Images (As Shown in Pages 1 & 8)

All 5 visual themes visible across the reference PDF:

| # | Theme ID | Background Style (Home Screen) | Text & Icon Contrast | Primary Button Style |
| :-: | :--- | :--- | :--- | :--- |
| 1 | `classic_light` | Solid pure white (`#FFFFFF`) — *Ref Page 1* | Dark text, gold Crown, black Gear | Solid bright blue (`#2B7DE9`), white text |
| 2 | `pastel_gradient` | Vertical gradient: soft peach (top) → warm cream (middle) → light mint green (bottom) — *Ref Page 8 strip 1* | Dark text/icons | Soft translucent / light tinted button |
| 3 | `mauve_slate` | Vertical gradient: dusty mauve/plum (top) → muted slate blue-gray (bottom) — *Ref Page 8 strip 2* | Crisp white text/icons | Translucent white/gray pill button |
| 4 | `deep_navy` | Solid deep navy blue (`#003366` / `#082D66`) — *Ref Page 8 strip 3* | Crisp white text/icons | Translucent slate-blue button |
| 5 | `dark_charcoal` | Solid dark charcoal (`#222222`) — *Ref Page 8 strip 4* | Crisp white text/icons | Translucent gray button |

---

## 2. Exact Visual Adaptations Across Theme Strips

- **Logo Illustration:** Wooden easel + blue paint splash stays consistent across all themes for brand recognition.
- **Title (`Grid App` / `for Artists`) & `Recent` Header:** Automatically switch between dark charcoal (`classic_light`, `pastel_gradient`) and pure white (`mauve_slate`, `deep_navy`, `dark_charcoal`).
- **Recent Thumbnails:** Subtle light/thin frame border stays crisp against dark and gradient backgrounds.
- **Right Arrow (`>`), Crown, Settings Gear:** Follow `onBackgroundIcon` contrast color (dark on light themes, white on dark themes; gold Crown preserved on `classic_light`).
- **Persistence:** Selected `themeId` persists in local key-value storage so the app launches directly into the user's chosen theme.

---

## 3. Theme Token Schema

```json
{
  "id": "deep_navy",
  "displayName": "Deep Navy",
  "isDark": true,
  "isGradient": false,
  "backgroundColors": ["#003366"],
  "surfaceColor": "#0A3F7A",
  "stageBackground": "#042244",
  "primaryButtonBackground": "rgba(255,255,255,0.28)",
  "primaryButtonForeground": "#FFFFFF",
  "accentBarColor": "#1E6FD9",
  "onBackgroundText": "#FFFFFF",
  "onBackgroundMuted": "rgba(255,255,255,0.75)",
  "crownIconColor": "#FFFFFF",
  "dividerColor": "rgba(255,255,255,0.2)"
}
```

---

## 4. Internal Components

- `AppThemeData` (semantic token model supporting both solid color and vertical `LinearGradient` backgrounds)
- `ThemeRegistry` (defines all 5 built-in themes matching Pages 1 & 8)
- `ThemeController` (reactive state provider + persistent storage)
- `ThemedBackground` (wrapper rendering solid fill or gradient seamlessly)
- `ThemeSelectorSheet` (Settings screen picker with live swatch strip previews)

---

## 5. Acceptance Criteria

- [ ] Includes all 5 exact visual themes from Pages 1 & 8 (`Classic Light`, `Pastel Gradient`, `Mauve Slate`, `Deep Navy`, `Dark Charcoal`).
- [ ] Switching a theme updates the entire UI immediately with zero restart required.
- [ ] Selected theme persists across app restarts.
- [ ] Text, icons, and buttons maintain readable contrast across every single theme.
