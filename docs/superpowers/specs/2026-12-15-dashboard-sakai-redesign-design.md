# Dashboard SAKAI redesign — design

Date: 2026-12-15
Status: approved by user in conversation

## Intent

Redesign the dashboard page of the TNTT web app to match the SAKAI PrimeNG
template (https://sakai.primeng.org/), which is the visual reference for the
whole app. This is the first phase of a larger redesign effort ("At first...").

## Goals

- Dashboard layout and widget styling match SAKAI's dashboard page.
- Stat cards keep real data from the existing `DashboardService` API calls.
- New widgets use dummy data stored as separate JSON files in the
  `services/` folder so the user can review and replace them later.
- Vietnamese labels via existing i18n (`vi.json`, `DASHBOARD` section).

## Non-goals

- No real backend endpoints for the new widgets (dummy JSON only).
- No dark mode (per `docs/layout-design.md`).
- No changes to the layout shell (already implemented in `shared/layout/`).

## Approaches considered

1. **Full SAKAI replica adapted to TNTT** (chosen): 4 stat cards + 4 new
   widgets (recent activities table, team participation progress list,
   quarterly income/expense bar chart, notification timeline). Matches the
   SAKAI page structure exactly.
2. Minimal version (stats + notifications only): rejected — would not match
   the SAKAI look the user asked for.
3. Restyle current cards only: rejected — not a redesign.

## Design

### Layout (12-column grid, gap 2rem, like SAKAI)

Row 1 — 4 stat cards (`col-span-12 lg:col-span-6 xl:col-span-3`):
Quỹ Thiếu Nhi, Quỹ Xứ Đoàn, Số lượng GLV, Số lượng Thiếu Nhi. Real data,
SAKAI card style: label, big number, colored icon square (2.5rem), trend line.

Row 2 — two columns (`col-span-12 xl:col-span-6`):
- Left: **Hoạt động gần đây** (p-table, paginated) + **Thiếu nhi theo đội**
  (progress-bar list).
- Right: **Thu chi theo quý** (p-chart stacked bar) + **Thông báo**
  (timeline grouped by HÔM NAY / HÔM QUA / TUẦN TRƯỚC).

### Files

- `services/dashboard-activities.json`, `dashboard-teams.json`,
  `dashboard-revenue.json`, `dashboard-notifications.json` — dummy data.
- `services/dashboard-dummy.service.ts` — loads the JSON files.
- `components/main/dashboard.component.*` — page composition.
- `dashboard.module.ts` — declare widgets, import Chart/Table/Button/Menu/
  Ripple modules.
- `src/assets/i18n/vi.json` — new `DASHBOARD` keys.
- `src/styles.css` — add SAKAI `.card` utility class.

### Decisions (builder's calls)

- Keep the NgModule pattern (project convention).
- Stat card trend lines use dummy values from the JSON file (real trend
  data does not exist in the API yet).
- Chart colors read from CSS variables like SAKAI does.