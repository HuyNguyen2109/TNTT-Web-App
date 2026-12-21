# SAKAI PrimeNG design system

## Layout architecture

SAKAI uses a shell wrapper with a root `<div class="layout-wrapper">`. The wrapper receives dynamic CSS classes from Angular computed signals to switch layout mode and sidebar state.

Component tree:

```text
ShellComponent
├── TopbarComponent
├── SidebarComponent
└── .layout-main-container
    └── .layout-main
        └── router-outlet
```

### Layout modes
- `layout-static` — default desktop layout with fixed sidebar space reserved in content.
- `layout-overlay` — sidebar floats above content and slides in when toggled.

### State classes
- `layout-static-inactive` — desktop static sidebar collapsed.
- `layout-overlay-active` — overlay sidebar open.
- `layout-mobile-active` — mobile sidebar open.

## Key measurements

| Element | Value |
|---------|-------|
| Topbar height | `4rem` |
| Sidebar width | `20rem` |
| Sidebar top offset | `6rem` |
| Sidebar left offset | `2rem` |
| Content margin-left (static open) | `22rem` |
| Content padding-top | `6rem` |
| Content padding-horizontal | `2rem` |
| Mobile breakpoint | `991px` |
| Sidebar transition | `0.4s cubic-bezier(0.05, 0.74, 0.2, 0.99)` |

## LayoutService signals

The layout state is driven by Angular signals:

- `menuMode: 'static' | 'overlay'` — default is `'static'`.
- `staticMenuDesktopInactive: boolean` — desktop sidebar collapsed state.
- `overlayMenuActive: boolean` — overlay sidebar visibility.
- `mobileMenuActive: boolean` — mobile sidebar visibility.
- `activePath: string` — current route used to mark active navigation items.

## CSS variable aliases

SAKAI maps layout styling to PrimeNG design tokens through aliases:

```scss
--surface-ground: var(--p-surface-100); /* page background */
--surface-card: var(--p-content-background); /* card/panel background */
--surface-overlay: var(--p-overlay-popover-background); /* sidebar bg */
--surface-hover: var(--p-content-hover-background);
--surface-border: var(--p-content-border-color);
--text-color: var(--p-text-color);
--text-color-secondary: var(--p-text-muted-color);
--primary-color: var(--p-primary-color);
--content-border-radius: var(--p-content-border-radius);
--layout-section-transition-duration: 0.2s;
```

These aliases let layout SCSS stay stable while PrimeNG theme tokens control the actual colors, borders, and radii.

## Responsive behavior

### Desktop: static open
- Sidebar is fixed at `left: 2rem`, `top: 6rem`.
- Main content uses `margin-left: 22rem` to reserve sidebar space.

### Desktop: static inactive
- Sidebar is shifted off-canvas with `translateX(-100%)` and `left: 0`.
- Main content resets to `margin-left: 0`.

### Desktop: overlay
- Sidebar starts off-screen with `translateX(-100%)`.
- Toggle adds the active state so the sidebar slides in above the content.

### Mobile (`<= 991px`)
- Sidebar is always off-screen by default.
- Opening the menu uses `layout-mobile-active`.
- A `.layout-mask` backdrop is displayed while the sidebar is open.

## Navigation menu pattern

SAKAI uses a custom list-based menu instead of `p-panelMenu`.

```html
<ul class="layout-menu">
  <li>
    <a routerLink pRipple routerLinkActive="active-route">...</a>
  </li>
</ul>
```

Pattern details:
- Root list: `<ul class="layout-menu">`
- Group labels: `<div class="layout-menuitem-root-text">`
- Link pattern: `<a routerLink pRipple routerLinkActive="active-route">`
- Item padding: `0.75rem 1rem`
- Hover state: `background-color: var(--surface-hover)` with `border-radius: var(--content-border-radius)`
- Active state: `color: var(--primary-color)` and `font-weight: 700`

## Topbar pattern

The topbar is fixed, full width, and sits above the rest of the layout.

- Height: `4rem`
- `z-index: 1000`
- Background: `var(--surface-overlay)`
- Bottom border: `1px solid var(--surface-border)`

### Topbar regions
- Left section (`20rem` wide): hamburger button plus logo (icon and text).
- Right section: dark mode toggle and user actions (avatar, name, logout).

## Card pattern

Content panels use a plain `.card` div (not `p-card`):

```html
<div class="card">
  <h5 class="font-semibold text-xl mb-4">Title</h5>
  <!-- content -->
</div>
```

- Background: `var(--neu-bg)` (same as the page — neumorphic surface)
- Border: none; depth from `box-shadow: var(--neu-raised)`
- Radius: `var(--neu-radius)` (`1.25rem`)
- Padding: `1.5rem`, bottom margin `2rem` (use `mb-0` when stacked inside a column)

## Dashboard grid pattern

The dashboard is a 12-column Tailwind grid with `gap-8`:

- Stat widgets: `col-span-12 lg:col-span-6 xl:col-span-3`, wrapped with `class="contents"`
  so the widget's own root participates in the parent grid.
- Two content columns at `col-span-12 xl:col-span-6`, each stacking two cards.
- Stat card anatomy: label, large value, `2.5rem` rounded icon square with a tinted
  background (e.g. `bg-blue-100`), and a primary-colored trend line below.

## Implementation summary

SAKAI’s layout is a signal-driven shell with a fixed topbar, responsive sidebar states, and token-based styling. The design system relies on wrapper state classes rather than complex component libraries, which makes it a good fit for a custom PrimeNG application shell.

## Gradient neumorphism design language

The surface language is gradient neumorphism (reference: gradient-colored neumorphic UI kit):
a soft pastel gradient page, translucent raised surfaces, and vivid gradient accents for
controls, icons and progress. Tokens live in `src/styles.css` on `:root` and are inherited by
every module and by the shell component styles.

| Token | Value | Use |
|-------|-------|-----|
| `--neu-bg` | `#e9eef8` | Fallback surface colour |
| `--neu-surface` | `linear-gradient(145deg, rgba(255,255,255,.82), rgba(233,238,248,.88))` | Card/shell surface sheen |
| `--neu-text` | `#334155` | Primary text colour |
| `--neu-muted` | `#64748b` | Secondary text colour |
| `--neu-radius` | `1.25rem` | Cards, table cards and shell plates |
| `--neu-divider` | `rgba(148,163,184,.35)` | Table/dialog divider lines |
| `--neu-shadow-light` | `rgba(255,255,255,.95)` | Top-left highlight |
| `--neu-shadow-dark` | `rgba(148,163,184,.45)` | Bottom-right shade |
| `--neu-raised` | `-6px -6px 12px light, 8px 8px 16px dark` | Cards, tables, sidebar |
| `--neu-raised-sm` | `-3px -3px 6px light, 4px 4px 8px dark` | Chips, buttons, pagination |
| `--neu-inset-sm` | `inset 2px 2px 5px dark, inset -2px -2px 5px light` | Inputs, tab track, active nav, progress tracks |

Gradient accent tokens:

| Token | Gradient | Use |
|-------|----------|-----|
| `--grad-primary` | `#34d399 → #10b981 → #0ea5e9` | Add buttons, active nav, active tab, active page |
| `--grad-blue` | `#60a5fa → #22d3ee` | Blue tinted icons / tiles |
| `--grad-cyan` | `#22d3ee → #3b82f6` | Cyan tinted icons / tiles |
| `--grad-orange` | `#fbbf24 → #fb7185` | Orange tinted icons / progress |
| `--grad-pink` | `#f472b6 → #fb7185` | Pink tinted icons / progress |
| `--grad-green` | `#4ade80 → #10b981` | Green tinted icons / progress |
| `--grad-purple` | `#a78bfa → #f472b6` | Purple tinted icons / progress |
| `--grad-danger` | `#fb7185 → #ef4444` | Danger solid buttons |
| `--grad-info` | `#38bdf8 → #6366f1` | Info solid buttons |

Utility classes provided globally: `.neu-raised`, `.neu-raised-sm`, `.neu-inset-sm`,
`.neu-grad-primary`, `.neu-grad-blue`, `.neu-grad-cyan`, `.neu-grad-orange`, `.neu-grad-purple`.

Rules:
- Page background is the fixed soft gradient `#e6ecfa → #eef2fc → #f4eefb → #e7f5f2`.
- `.card` and list-page `p-table` hosts use `--neu-surface` + `--neu-raised`; never add borders.
- `app-dashboard p-table` resets the table card because dashboard tables live inside a `.card`.
- Shell plates (sidebar, topbar) use `--neu-surface`; the glass topbar has a translucent gradient.
- Active sidebar item, active tab and active paginator page use `--grad-primary` with white text
  and a coloured glow; the tabs active bar (`.p-tablist-active-bar`) is hidden.
- PrimeNG overrides are prefixed with `body` in `src/styles.css`: solid buttons take gradient
  fills (primary/success = `--grad-primary`, info = `--grad-info`, danger = `--grad-danger`);
  text/round buttons become neumorphic chips; inputs are inset; tables/paginator blend into the
  card; tabs render as an inset track with a gradient pill.
- Dashboard widget tint classes coming from the dummy JSON (`bg-blue-100`, `bg-orange-500`, ...)
  are mapped onto gradient fills under `app-dashboard`.
- Text stays slate-700 / slate-500 for contrast; focus-visible uses an outline ring.
- `p-tabs` needs a `value` on the host (`<p-tabs value="children">`) for PrimeNG v21 to select a
  tab — without it no tab gets `p-tab-active` and the active pill never renders.

Note: the SAKAI alias variables (`--surface-ground`, `--text-color`, ...) are declared in
`src/styles.css`. The `:root` block inside `shell.component.scss` is scoped by Angular’s emulated
encapsulation and never matched the document, so aliases declared there had no effect.
