# Neumorphism design language

## Intent

Give the TNTT app a soft, physical-surface look (neumorphism) while keeping the
SAKAI layout structure and the 12-column dashboard grid untouched. The dashboard
is the pilot; the same tokens and rules become the main design language for the
whole application.

## Goals

- Soft pastel gradient page background (`#e6ecfa → #eef2fc → #f4eefb → #e7f5f2`);
  surfaces use a translucent sheen and read as raised or pressed through paired shadows.
  (The first pass used a flat `#e8edf4` background; the gradient revision below supersedes it.)
- Cards, sidebar, topbar, table headers, tags, pagination and dashboard action
  buttons use the same shadow vocabulary plus gradient accents (`--grad-*`).
- One token block (`--neu-*` CSS variables in `src/styles.css`) drives the look,
  so it can be tuned from a single place and reused by every module.

## Non-goals

- No dark mode.
- No change to the SAKAI layout measurements, grid or widget composition.
- No restyling of other module pages in this pass (they inherit tokens only).

## Approaches

- **A — Soft Surface Neumorphism (chosen).** Flat background, shadow-only
  surfaces, inset pressed states. Global tokens + `.card` + shell SCSS; SAKAI
  structure unchanged.
- **B — Soft cards only.** Keep white cards, swap borders for soft shadows.
  Lower risk but reads closer to "modern SAKAI" than neumorphism.
- **C — Full custom component kit.** Hand-build every widget. Closest to pure
  neumorphism, most work and maintenance.

## Design decisions

- Shadows: light `rgba(255,255,255,0.9)` top-left, dark `rgba(163,177,198,0.55)`
  bottom-right; raised `-6px -6px 12px / 8px 8px 16px`, small raised
  `-3px -3px 6px / 4px 4px 8px`, inset `inset 2px 2px 5px / inset -2px -2px 5px`.
- Radius: `--neu-radius: 1.25rem` on cards and shell plates; pills for tracks.
- Surface colour equals the page background (`--neu-bg`), so raised panels blend
  into the page and only their shadows define their edges.
- Text stays `#334155` (slate-700) and muted `#64748b` (slate-500) for contrast;
  focus rings remain visible.
- `:root` aliases from `shell.component.scss` never applied (Angular emulated
  encapsulation scopes `:root`), so the SAKAI aliases are declared globally in
  `src/styles.css` where they actually take effect.

## Where it lives

- `src/styles.css` — `--neu-*` tokens, `.card`, `.neu-raised*` /
  `.neu-inset-sm` utilities, dashboard-scoped PrimeNG overrides.
- `src/app/shared/layout/sidebar/sidebar.component.scss` — raised sidebar plate,
  pressed active nav pill.
- `src/app/shared/layout/topbar/topbar.component.scss` — raised topbar plate and
  round raised action buttons.
- Widget templates — icon chips raised, team progress tracks inset.
- `docs/layout-design.md`, `docs/sakai-design-system.md` — token table so future
  pages follow the same language.

## Gradient revision (whole app)

Feedback after reviewing the dashboard: move from flat surfaces to a gradient-colored
neumorphism UI kit (reference: Magnific "Gradient colored ui kit collection", 20826489).
Applied app-wide:

- Page background is a fixed pastel gradient (`#e6ecfa → #eef2fc → #f4eefb → #e7f5f2`).
- Cards, list tables, sidebar and topbar use the translucent `--neu-surface` sheen with
  `--neu-raised` shadows; the topbar is a glass gradient with backdrop blur.
- New gradient accent tokens `--grad-primary/blue/cyan/orange/pink/green/purple/danger/info`.
- Solid PrimeNG buttons (success/info/danger and default) use gradient fills with coloured
  glows; text/round buttons become raised chips; inputs are inset; tabs are an inset track
  with a gradient active pill; paginator active page is a gradient pill.
- Dashboard widget tint classes from the dummy JSON (`bg-blue-100`, `bg-orange-500`, ...)
  are mapped to gradient fills under `app-dashboard` so the JSON stays editable.
- All PrimeNG overrides moved from `app-dashboard ...` to global `body ...` rules so every
  module page inherits the design.
- List pages (`/children`, `/members`, `/classes`, `/events`, `/documents`, `/funds`) style
  their `p-table` hosts as raised cards; `app-dashboard p-table` resets that because
  dashboard tables live inside a `.card`.
- `/funds` tabs got `value="children"` on `p-tabs` so PrimeNG v21 selects the first tab —
  without it no tab had `p-tab-active` and the active pill never rendered.
