# Trading Journal — Local ICT Trading Terminal

> **A local-first, monochromatic dark trading terminal built for ICT & prop-firm traders.**  
> Track multiple accounts, switch seamlessly between **RR / % / $**, analyze institutional prop-firm metrics, auto-sync directly from **MetaTrader 5** & **cTrader** ($0 forever), and export 2&times; Retina **Flex Cards** — all backed by local SQLite with zero cloud subscriptions.

![Node.js](https://img.shields.io/badge/Node.js-22%2B-12B67F?style=flat-square&logo=node.js&logoColor=white)
![React](https://img.shields.io/badge/React-19-5BB2C9?style=flat-square&logo=react&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-Local%20WAL-171717?style=flat-square&logo=sqlite&logoColor=5BB2C9)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)

---

## Key Features

### 1. Multi-Account Architecture
- Run unlimited isolated accounts (**Personal**, **Funded**, **Evaluation**, **Demo**) from the sidebar switcher — each with its own **Dashboard, Calendar, Trades Ledger, Analytics, Starting Balance ($), and Default Risk (%)**.
- Switch to **`All Accounts`** anytime for a combined portfolio view where every trade uses its own account's sizing before aggregating totals.
- Optional **Account Number** tracking (`#8492014`) lets auto-synced broker accounts stay linked even after you rename them.

### 2. Global `[ RR | % | $ ]` Unit Switcher
- One-click header toggle converts every KPI, chart, calendar cell, pair pill, and analytics table across **R-Multiples (`RR`)**, **Return Percentage (`%`)**, and **Net Profit (`$`)**.
- Smart hybrid math: auto-converts from `RR × Risk % × Account Size` by default, while supporting exact manual `Risk %`, `P&L %`, and `Profit ($)` overrides per trade.

### 3. Dashboard & 8-Column Trading Calendar
- **4 Core KPIs:** `Net P&L` (with Long vs. Short split), `Win Rate`, `Profit Factor` (Best / Worst trade), and `Expectancy` (Avg Win vs. Avg Loss).
- **2 Core Curves:** `Equity Curve (Cumulative)` + `Drawdown`.
- **8-Column Calendar (`Sun`–`Sat` + `Weekly` Summary):**
  - **Single-click** any day to highlight it.
  - **Double-click** any day to open the **Quick Day Detail Modal** (intraday P&L curve, 8 quick metrics, exact `Open Time` & hold duration, and day trades table).

### 4. Prop-Firm & Institutional Analytics Hub (6 Tabs)
- **Always-On Edge Strip:** `Target Capture %`, `Long vs. Short Edge`, `Max Win / Loss Streaks`, and auto-detected `Top Edge vs. Biggest Leak`.
- **`Overview`:** Trade-by-Trade Equity & Peak (High-Water Mark), Trade Outcome Bars with `Avg Win / Loss` lines, **Session × Day-of-Week Heatmap**, **Prop-Firm Risk & Consistency Panel** (`Best Day %` consistency bar with 35% guideline, `Worst Day`, `Max DD`, `Green Days %`), **Planned Target vs. Achieved RR**, and **R-Multiple Distribution**.
- **`Entry Models` / `Narratives` / `Sessions` / `Pairs`:** Horizontal Net P&L & Win Rate % charts above every ranked expectancy table.
- **`Monthly / Weekly`:** Composed period bar chart with cumulative growth line overlay.

### 5. Unified Trades Ledger & Centered Trade Modal
- Full-height locked-split Trades window with **pinned search, pair watchlist pills, outcome tabs, session filter, and sticky column headers** built to handle 100+ executions smoothly.
- **Tap-to-Filter** directly on table badges (`Asset`, `Result`, `Side`, `Narrative`, `Session`, `Entry Model`).
- **Wide Centered Floating Trade Modal** with `Ctrl+V` clipboard chart screenshot paste, quick pair chips, and a collapsible `More Details (Optional)` section preserving all 18 ICT properties.

### 6. 100% Free, Local Broker Auto-Sync (MT5, cTrader & Exness)
- **MetaTrader 5 Native EA (`integrations/mt5/TradeJournalSync.mq5`):**
  - Real-time push on partial & full closes (`OnTradeTransaction`), weighted partial-close aggregation, true UTC timezone offset conversion, persistent **Initial Stop-Loss caching** (survives breakeven moves & restarts), and 30-day history backfill.
  - **`Auto Detect` Mode:** Install the EA once — switching MT5 logins automatically creates a dedicated account dashboard per login number.
- **cTrader Desktop Native cBot (`integrations/ctrader/TradeJournalSync.cs`):**
  - Real-time `Positions.Closed` sync + initial SL cache + 30-day history sync.
- **Exness / Statement Importer:** Drag-and-drop CSV or HTML statements from Exness Personal Area, MT5, or cTrader with automatic duplicate ticket skipping.

### 7. Obsidian Flex Card Studio
- Generate high-resolution **`1600 × 1000` (2&times; Retina) PNG** profit cards for any **Selected Day**, **Single Trade**, or **Monthly Recap**.
- Includes **Privacy Toggles** (`Hide $ Amount`, `Hide Account Name`), `RR / % / $` hero switching, **1-click Copy Image**, and **Download PNG**.
- **Triple-click** the top-left brand title to rename your journal inline (supports two-tone white + cyan `_` styling globally across UI and Flex Cards).

---

## Quick Start

### Prerequisites
- **Node.js v22.5+** (uses Node's built-in `node:sqlite` — no native C++ build tools required)

### Install & Run
```bash
npm install
npm run build
npm start
```

Open **http://localhost:3456** in your browser (or double-click `start-journal.bat` on Windows).

---

## Keyboard Shortcuts

| Key | Action |
| :---: | :--- |
| `1` | Open **Dashboard** |
| `2` | Open **Trades** |
| `3` | Open **Analytics** |
| `N` | Open **Log New Trade** modal |
| `/` | Jump to **Trades** & focus search |
| `[` | Collapse / expand left sidebar |
| `Esc` | Close active modal or lightbox |

---

## Project Structure

```text
├── server/
│   └── index.mjs                # Express API, SQLite WAL engine, Broker Sync & CSV/JSON backup
├── shared/
│   └── schema.mjs               # ICT select options & schema definitions
├── integrations/
│   ├── mt5/TradeJournalSync.mq5 # Native MetaTrader 5 Expert Advisor (v1.20)
│   └── ctrader/TradeJournalSync.cs # Native cTrader Desktop cBot (v1.20)
├── src/
│   ├── App.jsx                  # Static shell, multi-account state, global RR/%/$ switcher
│   ├── utils/analytics.js       # Multi-unit P&L, prop-firm risk, heatmap & expectancy math
│   └── components/
│       ├── Sidebar.jsx          # Static sidebar, account switcher & triple-click brand editor
│       ├── AnalyticsViews.jsx   # Dashboard + 6-tab visual Analytics Hub
│       ├── CalendarView.jsx     # 8-column calendar with double-click & Weekly summary
│       ├── CalendarDayModal.jsx # Quick Day Detail modal with intraday curve & open times
│       ├── FlexCardModal.jsx    # 2x Retina HTML5 Canvas Flex Card Studio
│       ├── JournalTableView.jsx # Locked-split scrollable Trades ledger + tap-to-filter
│       ├── TradeDrawer.jsx      # Wide centered trade entry/edit modal + Ctrl+V paste
│       ├── AccountsModal.jsx    # Multi-account manager (Personal / Funded / Eval / Demo)
│       ├── BrokerSyncModal.jsx  # MT5, cTrader & Exness statement sync hub
│       └── BackupModal.jsx      # Local JSON & CSV backup / import
└── start-journal.bat            # 1-click Windows launcher
```

---

## Data & Privacy
All data lives strictly on your local machine inside `data/` (excluded from Git via `.gitignore`):
- `data/journal.db` — Local SQLite database (WAL mode)
- `data/journal-backup.json` — Automatic JSON mirror updated on every change
- `data/screenshots/` — Uploaded & clipboard-pasted chart images
