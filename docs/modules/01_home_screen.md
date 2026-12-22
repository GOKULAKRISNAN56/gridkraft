# Module 01 — Home Screen (Ref Page 1: "Drawing Grids Simplified!")

## 1. Exact UI Layout (As Shown in Image)

- **Background:** Full-screen surface driven by active theme (Default: pure white `#FFFFFF`; see [08_multiple_themes.md](file:///d:/project%20works/Grid%20app/docs/modules/08_multiple_themes.md)).
- **Center Hero Area (upper-middle):**
  - App logo illustration: wooden easel holding a gridded canvas over a blue paint-splash backdrop.
  - Title text: **`Grid App`** (bold, centered).
  - Subtitle text: **`for Artists`** (smaller weight, tucked below right side of `Grid App`).
- **Recent Section (lower-middle):**
  - Left-aligned header label: **`Recent`**.
  - Horizontal scrollable row of **4 visible rectangular portrait thumbnails** (small spacing between items) + right-aligned **`>` chevron button** to open the full project list.
- **Primary Action Area (below Recent):**
  - Centered rounded blue CTA button (`New Project`):
    - Leading icon: add-image / gallery-plus icon.
    - Label: **`New Project`**.
- **Utility Footer Icons (centered below button):**
  - Left: **Crown icon** (gold/yellow on light theme; white on dark themes) → opens Pro / Upgrade modal.
  - Right: **Gear / Settings icon** (black on light theme; white on dark themes) → opens Settings (including theme switcher).

---

## 2. User Interactions

| Element | Action |
| :--- | :--- |
| Recent Thumbnail | Opens existing project directly in Editor (`Tab 1` or last active tab). |
| `>` Arrow next to Recent | Opens full Projects Grid screen (view, rename, duplicate, delete). |
| `New Project` Button | Opens system Gallery / Camera picker; copies selected image to local app storage, generates thumbnail, creates `Project`, and navigates into Editor. |
| Crown Icon | Opens Pro/Subscription paywall sheet (shows unlocked perks such as `Compare` & themes). |
| Gear Icon | Opens Settings screen (Themes, default units/canvas, Real Size calibration, About). |

---

## 3. Data & State Requirements

```json
{
  "recentProjects": [
    {
      "id": "uuid",
      "thumbnailPath": "projects/<id>/thumb.jpg",
      "updatedAt": "ISO-8601"
    }
  ],
  "isLoading": false,
  "isProUser": false
}
```

- Copy picked images into private app storage so moving/deleting photos in the device gallery does not break recent projects.
- Downscale thumbnails to ~300px wide for fast scrolling.
- Hide the `Recent` row (or show a subtle empty state) when zero projects exist yet.

---

## 4. Internal Components

- `HomeScreen`
- `BrandHeader` (logo + `Grid App` + `for Artists`)
- `RecentProjectsStrip` (horizontal list + thumbnail card + `>` button)
- `NewProjectButton`
- `HomeFooterActions` (Crown + Settings icons)
- `ImageImportService` (permissions, copy to local storage, thumbnail generator)
- `ProjectRepository` (CRUD + sort by `updatedAt DESC`)

---

## 5. Acceptance Criteria

- [ ] Visual layout matches Page 1 proportions: centered logo, `Recent` strip with 4 visible cards + `>`, blue `New Project` button, Crown & Settings icons underneath.
- [ ] Newly imported image creates a project and appears first in `Recent` after restarting the app.
- [ ] Handles denied storage/gallery permissions gracefully.
- [ ] All colors/text automatically adapt when the theme changes (Page 8).
