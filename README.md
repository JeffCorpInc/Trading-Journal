<div align="center">

# 📊 Trading Journal — Local ICT Trading Terminal

**A local-first, monochromatic dark trading terminal built for ICT & prop-firm traders.**  
Track multiple accounts, switch live between **RR / % / $**, unlock institutional prop-firm analytics, auto-sync directly from **MetaTrader 5** & **cTrader** ($0 forever), and export 2&times; Retina **Flex Cards** — 100% private on your machine.

<p>
  <img src="https://img.shields.io/badge/Node.js-22%2B-12B67F?style=for-the-badge&logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/React-19-5BB2C9?style=for-the-badge&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/SQLite-Local%20WAL-171717?style=for-the-badge&logo=sqlite&logoColor=5BB2C9" alt="SQLite" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-38BDF8?style=for-the-badge&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Cost-%240%20Forever-EC9B20?style=for-the-badge" alt="Free Forever" />
</p>

<p>
  <a href="#-free-portable-download-no-install--no-ide--100-offline">📦 Portable Download</a> &nbsp;•&nbsp;
  <a href="#-quick-start-developers">🚀 Quick Start</a> &nbsp;•&nbsp;
  <a href="#-core-features">✨ Core Features</a> &nbsp;•&nbsp;
  <a href="#-how-auto-sync-works">⚡ Auto-Sync Flow</a> &nbsp;•&nbsp;
  <a href="#-broker-setup-guides">🔌 Broker Setup</a> &nbsp;•&nbsp;
  <a href="#-keyboard-shortcuts">⌨️ Shortcuts</a>
</p>

</div>

---

## ✨ Core Features

| Module | What It Gives You |
| :--- | :--- |
| 🏦 **Multi-Account Terminal** | Separate isolated **Dashboard, Calendar, Trades & Analytics** per account (`Personal`, `Funded`, `Evaluation`, `Demo`) + combined **`All Accounts`** view. |
| 💱 **Global `RR / % / $` Switcher** | Instant 1-click unit conversion across every KPI, chart, calendar cell, pair pill, and table — with per-trade manual overrides. |
| 📈 **Prop-Firm Analytics Hub** | 6 visual tabs inspired by **FTMO MetriX**, **TradeZella**, **Edgewonk**, and **TradesViz** — Equity + Peak, Outcome Bars, Session &times; Weekday Heatmap, Consistency Rule monitor & more. |
| 📅 **8-Column Calendar & Day Modal** | `Sun`–`Sat` + `Weekly` summary column. Single-click to select, **double-click** for an intraday P&L curve, quick stats, and exact open times. |
| 🔌 **Free Local Broker Auto-Sync** | Native **MT5 EA** & **cTrader cBot** pushing closed trades & partial closes directly to `localhost:3456` — plus **Exness CSV/HTML** statement import. |
| 🏆 **Obsidian Flex Card Studio** | Export razor-sharp **`1600 × 1000` (2&times; Retina) PNG** profit cards for any Day, Single Trade, or Monthly Recap with privacy toggles & 1-click clipboard copy. |
| ✏️ **Triple-Click Global Brand** | Triple-click the top-left brand title to rename your terminal inline (automatically applies two-tone white + cyan `_` styling across the UI & Flex Cards). |

---

### 🔍 Explore Every Feature *(Click to Expand)*

<details>
<summary><b>🏦 Multi-Account Dashboards &amp; Auto-Detection</b></summary>

<br />

- Create unlimited accounts with custom **Name**, **Type** (`Personal` / `Funded` / `Evaluation` / `Demo`), **Account Size ($)**, **Default Risk (%)**, **Color Dot**, and optional **Account Number (`#8492014`)**.
- Switch accounts anytime from the static left sidebar — or choose **`All Accounts`** to combine performance accurately using each trade's own account sizing.
- **Zero-Friction Auto-Create:** Connect MT5 or cTrader in **`Auto Detect`** mode and the terminal automatically creates a dedicated dashboard for each broker login `#`. Rename it later without ever breaking the sync link.

</details>

<details>
<summary><b>📊 Prop-Firm &amp; Institutional Analytics (6 Visual Tabs)</b></summary>

<br />

- **Always-On Edge Strip:** `Target Capture %`, `Long vs. Short Edge`, `Max Win / Loss Streaks`, and auto-detected `Top Edge (Scale)` vs. `Biggest Leak (Fix)`.
- **Tab 1 — `Overview`:**
  - 📈 **Trade-by-Trade Equity Curve + High-Water Mark (Peak)**
  - 📊 **Trade-by-Trade Outcome Bars** with dashed `Avg Win` & `Avg Loss` lines
  - 🔥 **Session &times; Day-of-Week Heatmap** (`Mon–Fri` &times; ICT Killzones)
  - 🛡️ **Prop-Firm Risk & Consistency Panel** (`Best Day %` consistency bar with 35% guideline, `Worst Day`, `Max DD`, `Green Days %`, and Long vs. Short chart)
  - 🎯 **Planned Target RR vs. Achieved RR** (Edgewonk trade management chart)
  - 📉 **R-Multiple Distribution Histogram**
- **Tabs 2–5 — `Entry Models` · `Narratives` · `Sessions` · `Pairs`:** Horizontal Net P&L bar chart + Win Rate % bar chart (with 50% line) above every ranked breakdown table.
- **Tab 6 — `Monthly / Weekly`:** Toggleable period bars with a cumulative growth line overlay.

</details>

<details>
<summary><b>📋 Locked-Split Trades Ledger &amp; Centered Trade Modal</b></summary>

<br />

- Built for **100+ trades** — pair watchlist pills, search bar, outcome tabs, session filter, live `trades · WR · Net` telemetry, and table column headers stay **pinned** while only trade rows scroll inside a full-height window.
- **Tap-to-Filter** directly on any badge (`Asset`, `Result`, `Side`, `Narrative`, `Session`, `Entry Model`).
- **Wide Centered Floating Modal** shows all core ICT fields at once, supports **`Ctrl+V`** chart screenshot paste, and keeps secondary fields neatly collapsed under `More Details (Optional)`.

</details>

<details>
<summary><b>🏆 Obsidian Flex Card Studio</b></summary>

<br />

- Click **`Flex Card`** on the calendar header (or inside any Day Detail modal) to generate a shareable **`1600 × 1000` PNG** card for Discord, X/Twitter, Telegram, or WhatsApp.
- Choose **`Selected Day`**, **`Single Trade`**, or **`Monthly Recap`**.
- Toggle **`Hide $ Amount (Privacy)`** or **`Hide Account Name`** before clicking **`Copy Image`** or **`Download PNG`**.

</details>

---

## ⚡ How Auto-Sync Works

```mermaid
flowchart LR
    A["📡 MT5 EA / cTrader cBot<br/>(v1.20 Native Local Bridge)"] -->|HTTP POST localhost:3456| C["⚙️ Local Express Engine<br/>(UTC Session + Initial SL RR + Dedup)"]
    B["📄 Exness / Broker CSV & HTML<br/>(Drag & Drop Importer)"] --> C
    M["✍️ Manual Entry<br/>(+ New Trade Modal)"] --> C
    C --> D[("🗄️ Local SQLite DB<br/>(WAL Mode + JSON Mirror)")]
    D --> E["🖥️ Multi-Account Terminal<br/>Dashboard • Trades • Analytics • Flex Cards"]
```

> [!TIP]
> **Using Exness Web or Mobile Terminal?**  
> Your Exness Web/Mobile account runs on MT5 under the hood. Keep MT5 Desktop open in the background with `TradeJournalSync.mq5` attached on **`Auto Detect`** and even trades placed from your phone sync automatically in real time!

---

## 🔌 Broker Setup Guides *(100% Free, $0 Forever)*

<details>
<summary><b>🟢 MetaTrader 5 (MT5) — Real-Time Auto-Sync Setup</b></summary>

<br />

1. Open the journal and click **`Broker Sync`** in the bottom-left sidebar.
2. Leave Target Account on **`Auto Detect`** (or pick a specific account) and click **`Download TradeJournalSync.mq5`**.
3. In MT5, go to **Tools &rarr; Options &rarr; Expert Advisors**, enable **Allow WebRequest for listed URL**, and add:
   ```text
   http://127.0.0.1:3456
   ```
4. Drop `TradeJournalSync.mq5` into `MQL5/Experts/`, compile (`F7`), and attach it to any 1 chart with **Algo Trading ON**.
5. Every partial/full close syncs automatically with true UTC session detection and cached Initial Stop-Loss R-multiples.

</details>

<details>
<summary><b>🔵 cTrader Desktop — Real-Time Auto-Sync Setup</b></summary>

<br />

1. Click **`Broker Sync`** &rarr; **`cTrader Auto-Sync`** &rarr; **`Download TradeJournalSync.cs`**.
2. In cTrader Desktop, go to **Automate &rarr; New cBot**, paste the downloaded code, and click **Build**.
3. Add one instance to any symbol chart and press **Play** — past 30 days + all future closes sync automatically.

</details>

<details>
<summary><b>🟡 Exness / MT4 / Generic Statement Import</b></summary>

<br />

1. Export your Trade History (`.csv` or `.html`) from **Exness Personal Area**, **MT5**, or **cTrader**.
2. Open **`Broker Sync`** &rarr; **`Exness / Statement`**, pick your target account, and drag-and-drop the file.
3. Duplicate ticket IDs are automatically skipped, and newly imported trades are flagged **`Needs Review`** so you can tag your ICT setup & paste chart screenshots.

</details>

---

## 📦 Free Portable Download *(No Install · No IDE · 100% Offline)*

The easiest way to run the journal on any **Windows 10/11 (64-bit)** PC. Node.js is bundled inside, so there is nothing to install.

**➡️ Download: [`release/TradingJournal-Portable.zip`](release/TradingJournal-Portable.zip)** *(~45 MB — click the file, then the ⬇️ **Download raw file** button)*

| Step | What to do |
| :---: | :--- |
| **1** | Right-click the zip → **Properties** → tick **Unblock** → **OK** *(prevents Windows warnings)* |
| **2** | **Extract** it to a permanent folder, e.g. `Documents\TradingJournal` *(don't run it from inside the zip)* |
| **3** | Double-click **`Create Desktop Shortcut.bat`** *(one time — adds a **Trading Journal** icon to your desktop)* |
| **4** | Double-click **`Start Trading Journal.bat`** or the desktop icon → your browser opens **http://localhost:3456** |
| **5** | To stop, close the minimized **Trading Journal Server** window on the taskbar |

<details>
<summary><b>📁 What's inside the zip & where is my data?</b></summary>

<br />

| Item | Purpose |
| :--- | :--- |
| `Start Trading Journal.bat` | Starts the local server (minimized) and opens your browser. If it's already running, just opens the browser. |
| `Create Desktop Shortcut.bat` | Creates a desktop icon pointing to the launcher. |
| `READ ME FIRST.txt` | Quick offline setup guide. |
| `node\` | Portable Node.js runtime — no system install required. |
| `dist\`, `server\`, `shared\`, `node_modules\` | The pre-built app. |
| `integrations\` | MT5 EA & cTrader cBot for free auto-sync. |
| `data\` *(created on first run)* | **Your** trades database, JSON backup & screenshots. |

- **Back up** the `data\` folder regularly — it's your entire journal.
- **Upgrading:** extract the new zip to a fresh folder and copy your old `data\` folder into it.
- The zip ships with an **empty journal** — no personal data is included.

</details>

<details>
<summary><b>🛠️ Troubleshooting</b></summary>

<br />

- **"Windows protected your PC"** → click **More info → Run anyway** (or Unblock the zip before extracting).
- **Browser doesn't open / page won't load** → open the minimized server window to read the error.
- **Port 3456 already in use** → close the other app using it, or run `set PORT=4000` before the launcher in a command prompt.
- **Mac / Linux** → use the developer Quick Start below.

</details>

<details>
<summary><b>🔁 Rebuilding the portable zip (for maintainers)</b></summary>

<br />

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-portable.ps1
```

Builds the frontend, installs production-only dependencies, bundles your local `node.exe`, writes the launchers, and outputs `release/TradingJournal-Portable.zip`.

</details>

---

## 🚀 Quick Start *(Developers)*

> [!IMPORTANT]
> Requires **Node.js v22.5+** (uses Node's native `node:sqlite` — zero native C++ build tools needed).

```bash
# 1. Install dependencies
npm install

# 2. Build the production frontend
npm run build

# 3. Start the local trading terminal
npm start
```

Open **http://localhost:3456** in your browser *(or double-click `start-journal.bat` on Windows)*.

> [!TIP]
> **Run without an IDE:** double-click `launch-journal.bat` — it auto-installs/builds on first run, starts the server minimized in the background, and opens your browser. Right-click it → **Send to → Desktop (create shortcut)** for a one-click desktop icon.

---

## ⌨️ Keyboard Shortcuts

<details>
<summary><b>Click to view all terminal hotkeys</b></summary>

<br />

| Shortcut | Action |
| :---: | :--- |
| `1` | Switch to **Dashboard** |
| `2` | Switch to **Trades** |
| `3` | Switch to **Analytics** |
| `N` | Open **Log New Trade** modal |
| `/` | Jump to **Trades** & focus search |
| `[` | Collapse / expand static sidebar |
| `Ctrl + V` | Paste chart screenshot directly inside Trade Modal |
| `Esc` | Close active modal or screenshot lightbox |

</details>

---

## 🔒 Privacy & Local Ownership

> [!NOTE]
> **100% Local-First.** Zero cloud accounts, zero telemetry, zero monthly fees. Your SQLite database, automatic JSON backup mirror, and chart screenshots stay privately inside your local `data/` folder (excluded from Git via `.gitignore`).
