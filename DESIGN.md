---
name: MeshStudio Canvas
version: 1.0.0
description: Spatial 3D STL and asset inspection workspace - floating white inspector cards over an infinite dot-grid WebGL canvas. Light theme only (v1).
# All values transcribed verbatim from the byte-identical tailwind config block
# (stitch/*/code.html:6-140, md5 96f1fdd681e90f267d0421406d20958f). "cfg:NN" = line number in
# stitch/stl_visualizer_workspace/code.html; identical line numbers hold in all four screens.
colors:
  accent: "#1A73E8"                       # cfg:13
  success: "#137333"                      # cfg:14
  warning: "#B06000"                      # cfg:15
  light-primary: "#005BBF"                # cfg:16
  light-on-primary: "#FFFFFF"             # cfg:17
  light-primary-container: "#1A73E8"      # cfg:18
  light-on-primary-container: "#FFFFFF"   # cfg:19
  light-secondary: "#475E8C"              # cfg:20
  light-on-secondary: "#FFFFFF"           # cfg:21
  light-secondary-container: "#B2C9FE"    # cfg:22
  light-on-secondary-container: "#15305B" # cfg:23
  light-tertiary: "#9E4300"               # cfg:24
  light-on-tertiary: "#FFFFFF"            # cfg:25
  light-tertiary-container: "#FFDBCB"     # cfg:26
  light-on-tertiary-container: "#341100"  # cfg:27
  light-error: "#BA1A1A"                  # cfg:28
  light-on-error: "#FFFFFF"               # cfg:29
  light-error-container: "#FFDAD6"        # cfg:30
  light-on-error-container: "#93000A"     # cfg:31
  light-background: "#F9F9FF"             # cfg:32
  light-on-background: "#191C23"          # cfg:33
  light-surface: "#F9F9FF"                # cfg:34
  light-surface-dim: "#D8D9E3"            # cfg:35
  light-surface-bright: "#FFFFFF"         # cfg:36
  light-surface-container-lowest: "#FFFFFF" # cfg:37
  light-surface-container-low: "#F2F3FD"  # cfg:38
  light-surface-container: "#ECEDF7"      # cfg:39
  light-surface-container-high: "#E6E8F2" # cfg:40
  light-surface-container-highest: "#E0E2EC" # cfg:41
  light-on-surface: "#191C23"             # cfg:42
  light-surface-variant: "#DEE2F2"        # cfg:43
  light-on-surface-variant: "#414754"     # cfg:44
  light-outline: "#727785"                # cfg:45
  light-outline-variant: "#C1C6D6"        # cfg:46
  light-inverse-surface: "#2D3038"        # cfg:47
  light-inverse-on-surface: "#EFF0FA"     # cfg:48
  light-inverse-primary: "#ADC7FF"        # cfg:49
  # Dark palette, verbatim, cfg:50-83 in declaration order (doc mirror 54-88).
  # RESERVED: zero `dark:` classes exist in any screen's markup - see Colors below.
  dark: { primary: "#ADC7FF", on-primary: "#002E68", primary-container: "#1A73E8", on-primary-container: "#FFFFFF", secondary: "#AFC7FB", on-secondary: "#15305B", secondary-container: "#2E4673", on-secondary-container: "#D8E2FF", tertiary: "#FFB691", on-tertiary: "#552100", tertiary-container: "#783100", on-tertiary-container: "#FFDBCB", error: "#FFB4AB", on-error: "#690005", error-container: "#93000A", on-error-container: "#FFDAD6", background: "#10131A", on-background: "#E0E2EC", surface: "#10131A", surface-dim: "#10131A", surface-bright: "#363941", surface-container-lowest: "#0B0E15", surface-container-low: "#191C23", surface-container: "#1D2027", surface-container-high: "#272A31", surface-container-highest: "#32353C", on-surface: "#E0E2EC", surface-variant: "#414754", on-surface-variant: "#C1C6D6", outline: "#8B909F", outline-variant: "#414754", inverse-surface: "#E0E2EC", inverse-on-surface: "#2D3038", inverse-primary: "#005BC0" }
typography:
  display-lg:        { fontFamily: Space Grotesk, fontSize: 36px, fontWeight: 600, lineHeight: 44px, letterSpacing: -0.5px }   # cfg:111 doc:97
  display-lg-mobile: { fontFamily: Space Grotesk, fontSize: 28px, fontWeight: 600, lineHeight: 34px, letterSpacing: -0.25px }  # cfg:112 doc:103
  headline-md:       { fontFamily: Space Grotesk, fontSize: 20px, fontWeight: 600, lineHeight: 28px, letterSpacing: -0.2px }   # cfg:113 doc:109
  title-md:          { fontFamily: Space Grotesk, fontSize: 15px, fontWeight: 600, lineHeight: 20px, letterSpacing: -0.1px }   # cfg:114 doc:115
  title-sm:          { fontFamily: Space Grotesk, fontSize: 13px, fontWeight: 600, lineHeight: 18px, letterSpacing: 0px }      # cfg:115 doc:121
  body-md:           { fontFamily: Geist, fontSize: 13px, fontWeight: 400, lineHeight: 20px, letterSpacing: 0px }              # cfg:116 doc:127
  body-sm:           { fontFamily: Geist, fontSize: 12px, fontWeight: 400, lineHeight: 16px, letterSpacing: 0px }              # cfg:117 doc:133
  label-lg:          { fontFamily: Geist, fontSize: 13px, fontWeight: 500, lineHeight: 18px, letterSpacing: 0px }              # cfg:118 doc:139
  label-md:          { fontFamily: Geist, fontSize: 12px, fontWeight: 500, lineHeight: 16px, letterSpacing: 0.1px }            # cfg:119 doc:145
  label-sm:          { fontFamily: Geist, fontSize: 11px, fontWeight: 500, lineHeight: 14px, letterSpacing: 0.2px }            # cfg:120 doc:151
  mono-sm:           { fontFamily: Geist Mono, fontSize: 12px, fontWeight: 400, lineHeight: 16px, letterSpacing: 0px }         # cfg:121 doc:157
  mono-xs:           { fontFamily: Geist Mono, fontSize: 11px, fontWeight: 500, lineHeight: 14px, letterSpacing: 0.1px }       # cfg:122 doc:163
rounded:
  sm: 6px          # cfg:86 doc:196 - unused in markup
  DEFAULT: 8px     # cfg:87 doc:197 - bare `rounded`, 31 sites
  md: 12px         # cfg:88 doc:198
  lg: 16px         # cfg:89 doc:199
  xl: 24px         # cfg:90 doc:200 - unused in markup
  full: 9999px     # cfg:91 doc:201
spacing:
  gutter-xs: 4px        # cfg:94 doc:177
  gutter-sm: 8px        # cfg:95 doc:178
  gutter-md: 12px       # cfg:96 doc:179
  gutter-lg: 16px       # cfg:97 doc:180
  gutter-xl: 24px       # cfg:98 doc:181
  panel-pad: 16px       # cfg:99 doc:182
  viewport-inset: 16px  # cfg:100 doc:183
components:
  card-elevated:        { backgroundColor: "{colors.light-surface-container-lowest}", textColor: "{colors.light-on-surface}", typography: "{typography.title-md}", rounded: "{rounded.lg}", padding: "{spacing.panel-pad}" }
  card-action:          { backgroundColor: "{colors.light-surface-container-lowest}", textColor: "{colors.light-on-surface}", typography: "{typography.title-md}", rounded: "{rounded.lg}", padding: "{spacing.panel-pad}" }
  card-interactive-2:   { backgroundColor: "{colors.light-surface-container-low}", textColor: "{colors.light-on-surface}", typography: "{typography.title-md}", rounded: "{rounded.lg}", padding: "{spacing.panel-pad}" }
  button-primary:       { backgroundColor: "{colors.light-primary}", textColor: "{colors.light-on-primary}", typography: "{typography.label-lg}", rounded: "{rounded.DEFAULT}", padding: "{spacing.gutter-sm}" }
  button-secondary:     { backgroundColor: "{colors.light-surface-container-low}", textColor: "{colors.light-on-surface}", typography: "{typography.label-md}", rounded: "{rounded.DEFAULT}", padding: "{spacing.gutter-xs}" }
  button-icon:          { backgroundColor: "{colors.light-surface-container-lowest}", textColor: "{colors.light-on-surface-variant}", rounded: "{rounded.full}", width: 32px, height: 32px }
  breadcrumb-with-icon: { backgroundColor: "{colors.light-surface-container-lowest}", textColor: "{colors.light-on-surface-variant}", typography: "{typography.label-md}", rounded: "{rounded.full}", padding: "{spacing.gutter-xs}" }
  list-two-line:        { backgroundColor: "{colors.light-surface-container-lowest}", textColor: "{colors.light-on-surface}", typography: "{typography.label-lg}", rounded: "{rounded.DEFAULT}", padding: "{spacing.gutter-sm}" }
  slider-continuous:    { backgroundColor: "{colors.light-surface-container-high}", textColor: "{colors.light-primary}", typography: "{typography.mono-sm}", rounded: "{rounded.full}", height: 6px }
---

# MeshStudio Canvas

## Overview

Precision 3D model / reference-asset viewer for CAD engineers, 3D-printing makers and industrial
designers. Chrome recedes so geometry stays focal: full-bleed dot-grid canvas, transparent WebGL
layer above it, floating white cards anchored to the viewport edges
(`meshlab_canvas_design_system.md:8`). Four screens, all light-theme and desktop-fixed.

| Screen | Source folder | Rails | Signature surface |
| --- | --- | --- | --- |
| Folder / category browser | `stitch/project_folders_directory/` | left (`code.html:399`) | `grid-cols-3` card field (`:620`, `:634`) |
| STL visualiser workspace | `stitch/stl_visualizer_workspace/` | left + right (`code.html:425`, `:494`) | live Three.js viewport (`:296`) |
| Assembly & alignment studio | `stitch/multi_model_assembly_alignment_studio/` | left + right (`code.html:419`, `:471`) | build-plate grid + presets (`:435`) |
| info.md metadata panel | `stitch/metadata_info_panel_view/` | left + right (`code.html:324`, `:467`) | parsed markdown column (`:370`) |

Bare `stl_…` / `project_…` / `multi_model_…` / `metadata_…` citations mean `code.html` in that folder.

## Colors

Material-3 role naming flattened to `light-*` / `dark-*` keys (cfg `:12-84`; doc `:15-89`). Cobalt
primary, cool alabaster surfaces, deep slate ink; amber-terracotta tertiary reserved for
multi-selection and active-gizmo signalling (`meshlab_canvas_design_system.md:12`). Both complete
verbatim sets are in the front matter, each light value with its own `cfg:` line. **16 of 37 light
tokens are reachable in markup; 21 are not** — keep the role set exported, invent no UI for them.

| Token (cfg) | Value | Uses | Contrast vs rendered surface |
| --- | --- | --- | --- |
| `light-primary` (16) | `#005BBF` | 58 | 6.46:1 on `#FFFFFF` |
| `light-on-primary` (17) | `#FFFFFF` | 16 | 6.46:1 on `#005BBF` |
| `light-primary-container` (18) | `#1A73E8` | 5 (hover only) | **4.51:1** with `#FFFFFF` — AA by 0.01 |
| `light-secondary` (20) | `#475E8C` | 2 | 6.47:1 with `#FFFFFF` |
| `light-secondary-container` (22) | `#B2C9FE` | 8 | 7.90:1 with `#15305B` |
| `light-on-secondary-container` (23) | `#15305B` | 8 | 7.90:1 on `#B2C9FE` |
| `light-tertiary-container` (26) | `#FFDBCB` | 2 | 13.19:1 with `#341100` |
| `light-on-tertiary-container` (27) | `#341100` | 2 | 13.19:1 on `#FFDBCB` |
| `light-surface` (34) | `#F9F9FF` | 8 | page backdrop + dot grid |
| `light-surface-container-lowest` (37) | `#FFFFFF` | 39 | every floating panel |
| `light-surface-container-low` (38) | `#F2F3FD` | 66 | nested tonal step |
| `light-surface-container` (39) | `#ECEDF7` | 12 | hover step / chips |
| `light-surface-container-high` (40) | `#E6E8F2` | 3 | slider track only |
| `light-on-surface` (42) | `#191C23` | 81 | 17.05:1 on `#FFFFFF` |
| `light-on-surface-variant` (44) | `#414754` | 90 | 9.32:1 on `#FFFFFF`; 8.44:1 on `#F2F3FD` |
| `light-outline-variant` (46) | `#C1C6D6` | 63 | 1.71:1 on `#FFFFFF` — borders, not text |

Unused light tokens by cfg line: 13 `accent`, 14 `success`, 15 `warning`, 19, 21, 24, 25, 28-33, 35,
36, 41, 43, 45, 47-49. `accent` and `surface-variant` still appear as 3D-scene literals
(`multi_model_…:224`, `stl_…:330`).

### Dark palette — specified, unimplemented

All 34 dark values are verbatim in the front matter (cfg `:50-83`, declaration order; doc `:54-88`)
and `darkMode: 'class'` is set (cfg `:9`) — yet **zero `dark:` variant classes exist in any screen's
markup** (verified: 0 hits outside the config block, all four files).

**Decision: deliberate light-only MVP, not design debt.** The dark palette ships as *reserved
tokens* — exported, documented, never wired to a switch. Rationale: no screen exercises it, so any
dark implementation would be unverified invention; the dot-grid backdrop and `alpha: true` WebGL
compositing (`stl_…:315`) are tuned to `#F9F9FF`; the dark set has never had a contrast pass. Do
**not** add a theme toggle — dark mode is a separate design task.

## Typography

Three families (cfg `:102-109`), twelve steps (cfg `:110-123`; doc `:95-169`). **Space Grotesk** =
panel titles and workspace headers; **Geist** = controls, file lists, inspector labels; **Geist
Mono** = paths, vertex/triangle counts, mm dimensions, rotation angles — always `tabular-nums`
(`meshlab_canvas_design_system.md:93`).

| Step | Family | Size / weight | Line-height | Tracking | cfg | Uses |
| --- | --- | --- | --- | --- | --- | --- |
| `display-lg` | Space Grotesk | 36px / 600 | 44px | -0.5px | 111 | **0 — unused** |
| `display-lg-mobile` | Space Grotesk | 28px / 600 | 34px | -0.25px | 112 | 1 (`metadata_…:376`) |
| `headline-md` | Space Grotesk | 20px / 600 | 28px | -0.2px | 113 | 1 (`metadata_…:377`) |
| `title-md` | Space Grotesk | 15px / 600 | 20px | -0.1px | 114 | 15 |
| `title-sm` | Space Grotesk | 13px / 600 | 18px | 0px | 115 | 10 |
| `body-md` | Geist | 13px / 400 | 20px | 0px | 116 | 4 |
| `body-sm` | Geist | 12px / 400 | 16px | 0px | 117 | 9 |
| `label-lg` | Geist | 13px / 500 | 18px | 0px | 118 | 4 |
| `label-md` | Geist | 12px / 500 | 16px | 0.1px | 119 | 36 |
| `label-sm` | Geist | 11px / 500 | 14px | 0.2px | 120 | 24 |
| `mono-sm` | Geist Mono | 12px / 400 | 16px | 0px | 121 | 12 |
| `mono-xs` | Geist Mono | 11px / 500 | 14px | 0.1px | 122 | 36 |

Family utilities: `font-label` 64, `font-mono` 48, `font-headline` 21, `font-body` 16, `font-title`
6, `font-display` **0** (declared cfg `:103`, never used). Icon glyph sizes are **not** type tokens —
arbitrary px on the ligature span, a fixed 6-step scale: `text-[15px]` 24, `[16px]` 18, `[18px]` 9,
`[17px]` 4, `[20px]` 3, `[22px]` 3.

**Recorded source contradiction — do not "fix":** the doc assigns `title-sm` to Space Grotesk
(doc `:121-126`) but markup renders those headings via `font-title` = Geist (`stl_…:507`, `:527`,
`:549`; `multi_model_…:494`, `:521`); cfg `fontSize.title-sm` carries no family, so the `font-*`
utility decides it. **Markup wins: `title-sm` ships Geist 13px/600.**

## Layout

Full-bleed spatial canvas: one `relative min-h-screen w-full overflow-hidden bg-light-surface
stitch-dot-grid` root (`stl_…:617`, `multi_model_…:344`), an `absolute inset-0 z-0` WebGL layer
(`stl_…:618`), fixed chrome above. Folder and metadata screens scroll instead — no
`overflow-hidden` (`project_…:598`, `metadata_…:410`).

| Zone | Position | Width | Cite |
| --- | --- | --- | --- |
| Top bar | `fixed top-viewport-inset left-viewport-inset right-viewport-inset z-30`, `pointer-events-none` shell | auto | `stl_…:219` |
| Left rail | `fixed top-20 left-viewport-inset bottom-viewport-inset z-20` | `w-72` = **288px** | `stl_…:425` |
| Right rail | `fixed top-20 right-viewport-inset bottom-viewport-inset z-20` | `w-72` = **288px** | `stl_…:494` |
| Content column | `pt-20 pb-16 pl-80 pr-viewport-inset` or `pt-20 pb-16 px-80` | `max-w-5xl` / `max-w-3xl` | `project_…:609`, `metadata_…:370` |

**Reconciling the documented "288px–304px rail"** (`meshlab_canvas_design_system.md:173`): panel
width is always `w-72` = **288px** across all 7 rails in all 4 screens (`stl_…:425`, `:494`;
`project_…:399`; `multi_model_…:419`, `:471`; `metadata_…:324`, `:467`), while **304px** is the
rail's *outer footprint* = 16px viewport inset + 288px. The 320px content gutter (`pl-80`/`px-80`)
thus leaves exactly 16px clear between rail edge and content — `gutter-lg`. **Never author a
304px-wide panel.**

Spacing tokens (cfg `:93-101`): `gutter-xs` 4, `gutter-sm` 8, `gutter-md` 12, `gutter-lg` 16,
`gutter-xl` 24, `panel-pad` 16, `viewport-inset` 16 — a strict 4/8px scale
(`meshlab_canvas_design_system.md:173`). Numeric utilities coexist and are load-bearing: `top-20`
(80px), `pt-20`/`pb-16`, `pl-80`/`px-80` (320px), `w-72` (288px), `w-56` (224px search,
`project_…:377`), `h-1.5` (6px track), `p-1`, `gap-1`, `gap-0.5`, `mt-0.5`, `py-0.5`, `px-1.5`,
`pr-0.5`, `w-6 h-6`, `w-8 h-8`, `w-9 h-9`, `w-10 h-10`, `h-4`. All resolve to
`calc(var(--spacing) * n)` at v4's default `--spacing: 0.25rem` — identical to v3.

**Responsive: none specified.** Zero `sm:`/`md:`/`lg:`/`xl:` variants and zero `@media` queries
(verified, all four files). The export root is `min-h-[1024px]` carrying
`data-stitch-vh="min-h-[1024px]===min-h-screen"` (`stl_…:165`), so canonical intent is
`min-h-screen`. **Decision:** target desktop ≥1024px and reproduce the fixed-overlay geometry
verbatim; below that the rails overlap content exactly as the source does. Invent no collapse/drawer.

## Elevation & Depth

Two named tiers, both arbitrary values in markup — no `--shadow-*` tokens exist:

| Tier | Recipe | Where | Cite |
| --- | --- | --- | --- |
| **Panel** (ambient + crisp) | `0 8px 24px -4px rgba(25,28,35,0.08), 0 2px 6px -1px rgba(25,28,35,0.04)` | every floating card, 8 sites | `stl_…:430`, `:499` |
| **Pill** (top chrome) | `0 4px 16px -2px rgba(25,28,35,0.08)` | brand, breadcrumb, segmented — 16 sites | `stl_…:221`, `:230` |

One-offs, verbatim: image overlay `0 12px 36px -8px rgba(25,28,35,0.12)` (`stl_…:621`); info popover
`0 12px 36px -8px rgba(25,28,35,0.16)` (`stl_…:637`); bottom hint `0 2px 8px rgba(25,28,35,0.06)`
(`stl_…:660`); project card `0 8px 24px -4px rgba(25,28,35,0.08)` (`project_…:521`),
`0 4px 16px -2px rgba(25,28,35,0.06)` (`:501`), `0 2px 8px rgba(25,28,35,0.04)` (`:481`).

Depth comes from **tonal stepping, not borders**: `#FFFFFF` panel → `#F2F3FD` nested block →
`#ECEDF7` hover (`meshlab_canvas_design_system.md:188`). The `1px` `outline-variant` hairline sits on
every panel but measures only **1.71:1** against white — below WCAG 1.4.11's 3:1 non-text threshold.
**Accepted deviation:** boundaries stay perceivable via shadow + tonal fill, so the value is
transcribed unchanged. Flagged, not fixed.

## Shapes

Radius scale (cfg `:85-92`; doc `:194-202`), concentric by design — panels and bars take the large
end, nested controls step down (`meshlab_canvas_design_system.md:192`).

| Token | Value | cfg | Applied to |
| --- | --- | --- | --- |
| `rounded-sm` | 6px | 86 | **unused in markup** |
| `rounded` (DEFAULT) | **8px** | 87 | **31 sites**: buttons, file rows, filter rows, chips, code spans |
| `rounded-md` | 12px | 88 | **8 sites**: icon tiles (`project_…:465`, `:484`, `:504`, `:525`), future-tool card (`stl_…:555`), markdown raw/quote/table (`metadata_…:373`, `:379`, `:380`) |
| `rounded-lg` | 16px | 89 | **15 sites**: every floating panel and card (`stl_…:430`, `:499`, `:621`, `:637`; `project_…:404`, `:462`, `:481`, `:501`, `:521`, `:640`; `multi_model_…:424`, `:476`; `metadata_…:329`, `:371`, `:472`) |
| `rounded-xl` | 24px | 90 | **unused in markup** |
| `rounded-full` | 9999px | 91 | **62 sites**: pills, breadcrumb, segmented control, badge, slider track |

**Critical v4 hazard:** bare `rounded` is `borderRadius.DEFAULT` = 8px here, but v4 maps bare
`rounded` to `--radius-sm` = **4px**; `rounded-md` 12px→6px; `rounded-lg` 16px→8px. A naive port
silently halves every radius. Full trap list: the parity ledger.

## Motion

Two named tokens (cfg `:124-135`; doc `:208-218`).

| Token | Duration | Delay | Easing | cfg |
| --- | --- | --- | --- | --- |
| `state-change` | **100ms** | 0ms | `ease-out` | 125 / 129 / 133 |
| `panel-transition` | **200ms** | 0ms | `cubic-bezier(0.2, 0, 0, 1)` | 126 / 130 / 134 |

- `duration-state-change` appears **23 times**, always 1:1 with `transition-colors` (`metadata_…` 3,
  `multi_model_…` 3, `project_…` 8, `stl_…` 9) — hover/selection feedback = 100ms.
- **`panel-transition` has ZERO usage sites** — specified-but-unimplemented, same class of gap as
  the dark palette; no panel ever collapses. Reserved token; don't attach it to invented behaviour.
- **No `ease-*` class appears anywhere in the markup** (verified, 0 hits, all four files), so
  transitions render at Tailwind's default easing, not the specified `ease-out`. **Decision:**
  source drift, not intent — the port applies the documented `ease-out` @100ms. Correcting
  documented drift is in scope; changing a token value is not.
- Nothing loops or animates decoratively (`meshlab_canvas_design_system.md:206`). Camera moves are
  damped interpolation: `enableDamping` + `dampingFactor 0.07` (`stl_…:321-322`), `0.08`
  (`multi_model_…:215-216`).

## Components

`meshlab_canvas_design_system.md:226-234` points at
`stitch/components/{breadcrumb,button,card,list,slider}.html`. **That folder does not exist**
(verified). The inventory below is reconstructed from `data-component-id` / `-type` / `-variant`
attributes in the markup — the only surviving component evidence.

| Component id | Type / variant | Element | Evidence |
| --- | --- | --- | --- |
| `breadcrumb-with-icon` | breadcrumb / with-icon | `nav > ol > li` | `stl_…:226`, `project_…:336`, `multi_model_…:355`, `metadata_…:418` |
| `button-primary` | button / primary | `button` | `stl_…:532`, `multi_model_…:483` |
| `button-icon` | button / icon | `button` | `stl_…:284`, `multi_model_…:409` |
| `button-with-icon` | button / with-icon | `label` wrapping hidden `input[type=file]` | `stl_…:479`, `metadata_…:355` |
| `card-elevated` | card / elevated | `article` | `stl_…:427`, `project_…:401`, `multi_model_…:421`, `metadata_…:326` |
| `card-action` | card / action | `article` | `stl_…:496`, `project_…:498` + `:518`, `multi_model_…:473`, `metadata_…:469` |
| `card-interactive-2` | card / interactive | `button` | `project_…:459` (list), `:478` (grid) |
| `list-two-line` | list / two-line | `ul > li > button` | `stl_…:451`, `multi_model_…:447` |
| `slider-continuous` | slider / continuous | `label > input[type=range]` | `stl_…:514`, `multi_model_…:524` + `:531` |

Doc-listed but **unevidenced in markup** (no attribute anywhere): `breadcrumb-standard`,
`card-interactive` v1, `list-single`, `list-leading-icon`, `list-trailing-action`,
`list-interactive`, `list-interactive-2`, `slider-discrete`, `slider-range`. Unverified — do not
build them from the missing sheets.

Undocumented patterns that still need components (no `data-component-id`): brand pill (`stl_…:221`),
segmented mode switcher (`stl_…:252`, `project_…:380`, `metadata_…:460`), status/count pill
(`stl_…:437`, `:503`, `:528`), stat grid (`stl_…:439`, `project_…:413`, `:532`), tag chip
(`project_…:538`, `metadata_…:344`), bottom hint bar (`stl_…:660`), empty state (`project_…:640`),
filter row (`project_…:424`), axis-step button (`stl_…:522`), align-grid button (`multi_model_…:503`).
Class clusters, states, a11y contracts and "Done when" checks per component are recorded in the
maintainer-local parity ledger (not published here). The mockups under `stitch/` remain the
authoritative parity target: every value in this document cites a `stitch/` file and line, so the
source can be re-derived from this repository alone.

## Voice & Content Strategy

Concise, technical, action-oriented (`meshlab_canvas_design_system.md:222`).

| Rule | Evidence |
| --- | --- |
| **Sentence case** for headers, tool labels, metadata keys | `Rotate model` `stl_…:507`; `Drag together` `:527`; `Future tools` `:549`; `Precision & fit` `multi_model_…:521`; `On this page` `metadata_…:475` |
| **Explicit units** on every measurement | `mm` `multi_model_…:462`, `:534`; `°` for deg `stl_…:517`, `:522`; `MB` `stl_…:442`, `:458`; `tris` `stl_…:458`; `px` `stl_…:184` |
| **`tabular-nums`** on all numeric output — 23 sites | `stl_…:437`, `:441-443`, `:469`, `:503`, `:517`; `project_…:411`, `:414-415`, `:468`, `:487`, `:533-535`, `:616`, `:630`; `multi_model_…:431`, `:462`, `:527`, `:534`; `metadata_…:383`, `:476` |
| **Counts state the active constraint** | `2 STLs` `stl_…:503`; `8 files` `:437`; `Dragging linked (Click to orbit)` `:540`; `2 models selected.` `:530` |
| **Pluralisation computed**, never templated | `stl_…:503`; `project_…:453` |
| **Paths in mono, leading slash** | `/{domain}/{platform}/{designId}` `stl_…:435` |
| **Empty state names the filter cause** | `No category or project folders match the current filter.` `project_…:641` |
| **Hint bar teaches the gesture** | `Drag to orbit · Scroll to zoom` `stl_…:661` |

Icon-only controls must carry `aria-label` (`Reset camera view` `stl_…:288`; `Grid view` /
`List view` `project_…:383`, `:389`). Decorative ligatures are always `aria-hidden="true"`
(`Icon`, `stl_…:190`).

## Fonts & Icons — self-hosting decision

Source loads four families from the Google Fonts CDN (`stl_…:141-142`). **Decision: self-host all
four; ship zero CDN font requests** — the app is bundled (Vite), a CDN blocks offline use of a
local-first inspection tool, and a third-party request leaks project metadata.

| Family | Required axes | Package | Status |
| --- | --- | --- | --- |
| Space Grotesk | wght **500, 600, 700** (600 used by every step) | `@fontsource-variable/space-grotesk` | installed `^5.3.1` |
| Geist | wght **400, 500, 600** | `@fontsource-variable/geist` | installed `^5.3.1` |
| Geist Mono | wght **400, 500** | `@fontsource-variable/geist-mono` | installed `^5.3.1` |
| Material Symbols Outlined | variable **wght 100..700, FILL 0..1** | `@fontsource/material-symbols-outlined@5.3.12` **or** `@material-symbols/font-400@0.50.0` | **not installed** |

Icon axes, from usage: every ligature renders at the axis defaults (`wght 400, FILL 0`) — no
`font-variation-settings` anywhere (verified). The variable axes must still be *available*, because
icons inherit the surrounding weight on `font-label` (500) / `font-mono` (500) rows and FILL 0..1 is
the documented range (`stl_…:142`). Do not subset below the **35** ligatures in use (23 static + 12
dynamic) — enumerated in the parity ledger; sources `stl_…:466`, `:472`, `:553-554`;
`multi_model_…:465`, `:497-502`.

Icons are **text ligatures, not SVG**: `<span className="material-symbols-outlined"
aria-hidden="true">deployed_code</span>` (`stl_…:190`). The sizing reset at `stl_…:144-154`
(`width/height: 1em`, `line-height: 1 !important`, `box-sizing: content-box`, `overflow: hidden`,
`white-space: nowrap`, `direction: ltr`, `vertical-align: middle`) is mandatory — without it
ligature fallback text overflows its box.

### Global CSS helpers — three, authored once

Shared `<style>` block is identical in 3 of 4 screens (md5 `9ff14a718cde3482d7af0d6a3b94383a`);
`project_folders_directory` omits `.panel-scroll` (md5 `70a1a56318c120620faba0712927ce8f`, block
ends `:159`).

| Helper | Definition | Cite |
| --- | --- | --- |
| `.material-symbols-*` reset | 1em square, `line-height: 1 !important`, `overflow: hidden`, `vertical-align: middle` | `stl_…:144-154` |
| `.stitch-dot-grid` | `background-image: radial-gradient(#C1C6D6 1.15px, transparent 1.15px)`; `background-size: 20px 20px` | `stl_…:155-158` |
| `.panel-scroll` | 4px webkit scrollbar, transparent track, `#C1C6D6` thumb, `border-radius: 9999px` | `stl_…:159-161` |

**Dot-grid decision:** keep `.stitch-dot-grid` as a real global utility, authored once, values
verbatim. It is the page backdrop on all four screens (`stl_…:617`, `multi_model_…:344`,
`project_…:598`, `metadata_…:410`) and shows *through* the WebGL layer because the renderer uses
`alpha: true` (`stl_…:315`, `multi_model_…:209`) — never paint an opaque scene background or the
grid disappears. Its hardcoded `#C1C6D6` **is** `light-outline-variant` (cfg `:46`): reference the
token, not the literal. The in-scene `GridHelper` reuses the same pair — `0xC1C6D6` / `0xDEE2F2` =
`outline-variant` / `surface-variant` (`stl_…:330`, `multi_model_…:223`).

**`.panel-scroll` decision:** define it globally even though one screen omits it — an artifact of
Stitch's per-screen export (that screen has no scrollable list), not a design statement. The other
three rely on it (`stl_…:454`, `:499`; `multi_model_…:450`, `:476`; `metadata_…:338`, `:472`).

## Do's and Don'ts

**Do:** transcribe cfg `:6-140` verbatim (one canonical system, not four) · named spacing tokens
where the source uses them, numeric utilities where it uses those · panels `rounded-lg` + panel
shadow + `1px outline-variant`, nested blocks tonal not bordered · `tabular-nums` on every numeric
readout, `font-mono` on paths/counts/mm/degrees · `aria-label` on icon-only controls,
`aria-hidden="true"` on decorative ligatures, `aria-current="page"` on the last crumb (`stl_…:246`) ·
keep the WebGL canvas transparent so the dot grid reads through.

**Don't:** "fix" a value that looks wrong (`title-sm` family, `light-outline` at 4.47:1) — record it,
keep it · wire the dark palette or add a toggle · let v4 remap `rounded`/`rounded-md`/`rounded-lg` ·
override `--spacing` or reset `--spacing-*` (re-scales `w-72`, `pl-80`, `top-20`, `h-1.5`) · invent
responsive collapse/drawer behaviour · build the nine unevidenced variants · load fonts/icons from a
CDN · animate decoration or attach `panel-transition` to invented behaviour.

## Known gaps

| # | Gap | Evidence | Disposition |
| --- | --- | --- | --- |
| 1 | `stitch/components/*.html` sticker sheets referenced but absent | doc `:226-234`; folder does not exist | **Provenance gap.** Inventory rebuilt from `data-component-*`; 9 doc-listed variants unverifiable. |
| 2 | Dark palette defined, zero `dark:` usage | cfg `:50-83` vs 0 markup hits | **Deliberate light-only MVP.** Reserved tokens, no toggle. |
| 3 | `panel-transition` (200ms) unused; specified easings never applied in markup | cfg `:126`, `:130`, `:134` (0 hits); cfg `:133-134` (0 `ease-*` hits) | Reserved token, not debt. Easing gap is **source drift** — port applies `ease-out` via `ease-state-change`. v4 **does** support `--transition-duration-*` / `--transition-delay-*` / `--ease-*` (verified by compiling with the project's tailwindcss 4.3.5; the published v4 namespace table omits the first two — see ledger §4.3). |
| 5 | `outline-variant` borders measure 1.71:1 (< 3:1, WCAG 1.4.11) | cfg `:46`, 63 uses | **Accepted deviation.** Don't darken. |
| 6 | `light-outline` `#727785` is 4.47:1 on white — below AA for text | cfg `:45`, 0 uses | Keep unused; never a text colour. |
| 7 | No responsive behaviour specified anywhere | 0 breakpoint variants, 0 `@media` | Desktop ≥1024px; separate future task. |
| 8 | `display-lg` (36px) and `font-display` declared, never used; `title-sm` family contradicts the doc | cfg `:111`, `:103` (0 hits); doc `:121-126` vs `stl_…:507` | Reserved — don't size headers with `display-lg`. `title-sm`: markup wins, recorded not changed. |
| 10 | Icon font **partially** resolved: `@fontsource/material-symbols-outlined@^5.3.12` installed (`frontend/package.json:20`) but only the static **400** slice is imported (`frontend/src/styles/base.css:29`) | source CDN loads the full variable font `wght,FILL@100..700,0..1` (`stl_…:142`) | **Open finding.** Icons inside `font-label`/`font-mono` (weight 500) contexts render at 400, and `FILL 1` is unavailable. Either import the variable build or accept 400-only and record it. |
| 11 | Cross-screen nav uses relative `.html` hrefs to paths absent from this repo | `stl_…:234`, `:258`, `:265`; `project_…:511`, `:512`, `:543`, `:547`, `:553`; `multi_model_…:363`, `:370`, `:383`, `:394`; `metadata_…:426`, `:430`, `:441`, `:448`, `:485`, `:486` | Every href must be remapped to an app route — enumerated in the parity ledger. |
| 12 | ~~Scaffolding stylesheet carries an unrelated theme~~ — **resolved** | `frontend/src/index.css:20-21` now imports only `./styles/tokens.css` + `./styles/base.css`; no `#aa3bff` / `system-ui` / `color-scheme` remains (verified) | Closed. Keep the two-file entry and its documented import order (theme layer before base). |
| 13 | Icon-only close button has no accessible name | `stl_…:644` — only content is an `aria-hidden` ligature | **A11y bug in source.** Port adds `aria-label="Close"`. |
| 14 | File-input buttons are mouse-only (`hidden` input inside `label`) | `stl_…:486`, `metadata_…:362` | **A11y bug in source.** Port keeps keyboard reachability. |
| 15 | Toggles convey state by colour alone, no `aria-pressed` | `stl_…:274`, `project_…:381-393`, `multi_model_…:403`, `metadata_…:461-462` | **A11y bug in source.** Port adds `aria-pressed`. |
| 16 | `design.md lint` reports 56 `orphaned-tokens` + 1 `missing-primary` warning (0 errors) | front matter; linter counts a token "orphaned" if no `components:` entry references it | **Surfaced, not auto-fixed.** 34 are the reserved dark palette (gap 2). The other 22 include tokens that are heavily used in *markup* but absent from the 9 `components:` entries (`light-outline-variant` 63 uses, `light-secondary-container` 8, `light-tertiary-container` 2, `light-secondary` 2) — extending `components:` would clear them. `missing-primary` fires because Stitch flattens to `light-primary`/`dark-primary`; there is no bare `primary` key. Adding an alias would invent a token the source lacks — **needs a decision, see report.** |
