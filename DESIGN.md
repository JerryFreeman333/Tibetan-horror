# DESIGN.md — 《赤土无明》Chitu Wuming Editorial Minimalist Design System

Inspired by [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) design-contract architecture, synthesized with **Tibetan Guge Mural Monograph & Museum Gallery Minimalism**.

---

## 1. Visual Theme & Atmosphere

- **Aesthetic Polarity**: Museum-grade dark charcoal gallery (`#141112`) for immersive live-canvas overlays, paired with warm tactile bone-white Tibetan paper (`#EAE0CE`) exclusively for open manuscripts (Pattra Leaf Codex & Field Notes).
- **Atmosphere**: Quiet, solemn, restrained, and unhurried. The 3D illustrated world IS the interface. UI elements must never compete with the Guge heavy-color picture-book canvas.
- **Core Rule ("Zero-HUD Discipline")**: During active gameplay, **at least 95% of the viewport must remain completely unobstructed**. Never stack permanent badges, multi-row keybind trays, numeric meters, or boxed HUD banners on the canvas.

---

## 2. Color Palette & Semantic Tokens

| Token | Hex | Role |
| :--- | :--- | :--- |
| `--canvas-ink` | `#141112` | Deep smoked charcoal backdrop, shadow scrims, ink hairlines |
| `--surface-paper` | `#EAE0CE` | Tibetan pattra paper surface (Codex & Field Notes only) |
| `--surface-paper-muted` | `#DDD0B8` | Recessed manuscript panels & subtle dividers |
| `--text-on-dark` | `#EFE6D5` | Primary serif text floating on 3D canvas |
| `--text-muted-dark` | `rgba(239, 230, 213, 0.58)` | Quiet metadata, ephemeral whispers, secondary links |
| `--text-on-paper` | `#1E1918` | Primary manuscript ink |
| `--text-muted-paper` | `#635547` | Archival notes, captions, secondary metadata |
| `--accent-cinnabar` | `#C83226` | Sole primary vermilion accent (seal stamp, active state, ritual highlight) |
| `--accent-gold` | `#E0A83B` | Fine 1px Black-Thangka filigree hairline & illuminated hover accent |
| `--hairline-dark` | `rgba(239, 230, 213, 0.16)` | Ultra-thin 1px structural divider on dark surfaces |
| `--hairline-paper` | `rgba(122, 25, 21, 0.24)` | Ultra-thin 1px cinnabar woodblock rule on Tibetan paper |

---

## 3. Typography Rules

- **Primary Family**: `"Songti SC", "STSong", "Noto Serif SC", "Source Han Serif SC", Georgia, serif`
- **Scale & Tracking**:
  - **Display Title (`赤土无明`)**: `clamp(42px, 6vw, 72px)`, weight `400`, letter-spacing `0.38em`, optical clean alignment.
  - **Act Title**: `24px`, weight `400`, letter-spacing `0.32em`, single line (`white-space: nowrap`).
  - **Subtitles (Dialogue)**: `16px`, line-height `1.75`, weight `400`, soft radial text-shadow over a bottom linear gradient scrim — **no bordered rectangle box**.
  - **UI Labels / Actions**: `13px–14px`, letter-spacing `0.18em`, generous vertical & horizontal breathing room.
  - **Micro Metadata**: `11px`, letter-spacing `0.22em`, muted opacity (`0.6`).

---

## 4. Component Stylings & Elevation

- **Buttons**: Sharp architectural geometry (`border-radius: 0`), `1px` crisp hairline border (`--accent-gold` or `--hairline-dark`), transparent or deep matte charcoal fill, subtle vermilion wash on hover. **No chunky 3D drop-shadows, no double-bevel toy borders, no pill buttons.**
- **Title Screen Composition**: Asymmetric editorial composition anchored left or lower-center over a **100% full-bleed live animated 3D Red Temple canvas**. Contains ONLY:
  1. Small vermilion seal crest (`象萨 · 中阴四十九日`)
  2. Display title (`赤土无明`) + quiet English subtitle
  3. One serene primary CTA (`踏入象萨`)
  4. Quiet horizontal text actions (`选幕` · `操作` · `声音`) opening lightweight drawer overlays on demand.
- **In-Game Indicators**:
  - **Reticle**: Tiny 4px translucent bone-white dot; gently expands to a delicate vermilion diamond only when aimed at an interactable, paired with a single floating serif prompt (`[E] 拾取达玛鲁`) — no heavy opaque box.
  - **Objective Whisper**: Appears gently at top-left for 6 seconds when an objective changes, then fades to `0.25` whisper opacity (fully readable on pressing `J` Codex).
  - **NO permanent bottom 9-badge keybind bar!** Brief 2.5s ephemeral corner indicator appears only when switching/using an item.
- **Pattra Leaf Codex (`J`)**: Generous outer margins (`48px`), clean two-column museum monograph layout, `1px` cinnabar rule lines, real cropped high-res concept art icons instead of crude text squares, generous line spacing, zero cramped cards.

---

## 5. Strict Do's & Don'ts

- **DO** let the full-bleed 3D Guge mural canvas breathe edge-to-edge.
- **DO** use `1px` hairline rules, generous negative space (`24px–48px`), and quiet typographic contrast.
- **DO** keep interactive states fluid with `200ms–350ms` gentle opacity/color transitions.
- **DON'T** put opaque boxed cards over the title screen blocking the 3D scene.
- **DON'T** dump a 12-item keyboard cheat sheet onto the title screen or a 9-badge tool tray onto the gameplay viewport.
- **DON'T** use thick black drop shadows (`box-shadow: 0 4px 0 #000`), cramped grids, or overlapping text labels.
