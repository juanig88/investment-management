**English** · [Español](README.es.md) · [Português](README.pt.md)

# My Portfolio: a local dashboard for Bitget

[![Buy me a coffee on cafecito.app](https://cdn.cafecito.app/imgs/buttons/button_5.svg)](https://cafecito.app/juanig88)

If this repo is useful to you, you can buy me a coffee at [cafecito.app/juanig88](https://cafecito.app/juanig88). It really helps me keep researching and sharing what I learn.

A web app that runs **only on your computer** and shows your Bitget investments (**Unified Trading Account / UTA**) through the **official read-only API**. It never trades, never moves funds, and never sends your data anywhere except Bitget.

## Features

- **Spot dashboard:** one row per asset with first and last buy date, quantity, current price, value, and profit in % and USD. Cost is calculated with both **weighted average** and **FIFO** (show either one or both). The ▸ arrow expands every buy and sell.
- **Buy / sell tracking:** how much the price has moved since your last buy and your last sell. It is built for trading volatile instruments: sell when the price rises, buy back when it drops, and see whether each trade paid off.
- **Futures** (USDT-M, USDC-M, Coin-M) and **Earn** (flexible and fixed term).
- **Workspace:** draggable, resizable windows with TradingView charts and a link to open each pair on Bitget.
- **Reality tokenized stocks** (rIONQ, rNVDA…), **quick buy** and **IPO Prime**.
- **Local history** in SQLite: Bitget's API only returns 90 days, so the app keeps your trades so you don't lose them.
- **Languages:** Spanish, English and Portuguese, from the 🌐 menu at the top right.

---

## Installation guide

### 1. Install Node.js

You need **Node.js 22.13 or newer**. Download the LTS version from <https://nodejs.org> and install it with the default options.

To check, open a terminal (PowerShell on Windows) and run:

```powershell
node -v
```

It should print `v22.13.0` or higher.

### 2. Get the project

Copy the project folder to your computer (or clone the repository with git) and open a terminal inside it.

### 3. Create a read-only API key on Bitget

1. Log in to Bitget and go to **Profile → API Management**.
2. Create a new API key of type **system-generated key** (HMAC).
3. **Passphrase:** choose a password for the key and **write it down**. Bitget will not show it again, and if you lose it you must create a new key.
4. **Permissions:** select **read-only**. The app needs to read:
   - Unified account (*UTA mgt. – read*): balances and account records.
   - Unified trading (*UTA trade – read*): order history and positions.
   - Earn (read): savings products.
   Do **not** enable Trade or Withdraw permissions.
5. **IP (optional, recommended):** restrict the key to your home's public IP.
6. When you confirm, Bitget shows the **API Key** and the **Secret Key**. The secret is shown **only once**, so copy it right away.

> Never share these keys or paste them into chats, emails or screenshots.

### 4. Configure the `.env` file

In the project folder, copy `.env.example` to a file named `.env`:

```powershell
Copy-Item .env.example .env
```

Open `.env` in a text editor and fill it in:

| Variable | Required | Description |
|---|---|---|
| `BITGET_API_KEY` | Yes | Your Bitget API Key |
| `BITGET_API_SECRET` | Yes | Your Bitget Secret Key |
| `BITGET_API_PASSPHRASE` | Yes | The passphrase you chose when creating the key |
| `PORT` | No (3001) | Local backend port |
| `SYNC_INTERVAL_MINUTES` | No (10) | How often to sync even when the app is not open in the browser |
| `DUST_USD` | No (1) | If what is left of an asset is worth less than this in USD, the position counts as closed (leftovers Bitget won't let you sell) |

`.env` is listed in `.gitignore`, so git never uploads it.

### 5. Install dependencies

```powershell
npm install
```

### 6. Check the connection

```powershell
node --import tsx server/src/check.ts
```

You should see a list of ✓. If a ✗ appears, the message says what is missing: credentials, permissions or an unauthorized IP.

### 7. Start the app

```powershell
node scripts/dev.mjs
```

Open **<http://127.0.0.1:5173>** in your browser. To stop the app, press `Ctrl + C` in the terminal.

> `npm run dev` and `npm run check` do the same thing. If running them prints nothing, use the `node` commands above (see *Troubleshooting*).

---

## Usage

### Dashboard

- **Summary cards:** total equity, spot value, and realized and unrealized profit.
- **Spot table:**
  - The **Weighted avg. / FIFO / Both** selector changes the cost method.
  - **Show closed** includes assets you have already sold.
  - The ▸ arrow expands every operation: price, cost including fees, how much of that buy remains (FIFO) and its profit.
  - The **Vs. previous op.** and **Price since then** columns show how much each sell made compared with the previous buy, how much cheaper you bought back, and how the price moved afterwards.
- **Buy / sell tracking:** after a sell, a price **drop** shows in green (you sold high); a **rise** shows in red.
- The icons on each row open the chart in the workspace, add it without switching tabs, or open the pair on Bitget.

### Workspace

- Add charts by typing a pair (for example `ETHUSDT`) and choosing Spot or Perpetual, or with the **My assets** buttons.
- Drag each window by its top bar and resize it from the corner. The layout is saved in the browser.
- **Arrange** lays everything out in a grid.
- Reality stocks are charted with the underlying stock (for example `IONQ`), because TradingView does not list Bitget's Reality pairs.

### Syncing

- On startup, and whenever the dashboard refreshes (if more than 1 minute has passed), the backend downloads new trades.
- The **Sync** button forces a download right away.
- Everything is stored in `data/portfolio.db`. **Don't delete this file**: it holds the history Bitget stops returning after 90 days. To back it up, copy it.
- **Open the app at least once every ~89 days.** Each sync picks up where the last one stopped, so your history builds up with no gaps. If more time passes, trades that have left Bitget's 90-day window can no longer be downloaded through the API (you can still export them as CSV from Bitget's website).

### Language

Use the 🌐 menu at the top right: **ES / EN / PT**. Your choice is saved in the browser.

---

## Indicator guide: how to read each number

### Colors

| Color | In general | Exception |
|---|---|---|
| 🟢 Green | Profit or a favorable move | In "Since sell", green means the price **fell** after you sold: you sold high |
| 🔴 Red | Loss or an unfavorable move | In "Since sell", red means the price **rose** after you sold: you sold too early |
| 🟡 Amber | Warning: something doesn't fully add up (balance without history, approximate conversion, sync error) | — |
| Gray | No data or zero value | — |

### Summary cards

| Card | What it means |
|---|---|
| **Total equity** | Everything you hold on Bitget, in USD: trading account (UTA) + Funding account + Earn |
| **Spot assets** | Current value of your non-stablecoin assets. Below it, how much you hold in stablecoins (USDT, USDC…) |
| **Spot unrealized P&L** | How much you would gain or lose if you sold everything you hold **right now**. It changes with the price |
| **Spot realized P&L** | What you have already gained or lost through completed sells. It doesn't change |
| **Futures / Earn** | Top: unrealized profit of your open futures positions. Bottom: value held in Earn and interest received |

The P&L cards use the selected method (weighted average or FIFO). With **Both**, the FIFO value appears underneath.

### Spot table (one row per asset)

| Column | What it means |
|---|---|
| **Asset** | The coin or stock. The **Stock** tag marks Reality tokenized stocks. Below it, the 24 h price change |
| **First buy / Last buy** | Date and time of your first and most recent buy of that asset |
| **Quantity** | What you hold today across all your accounts. If an amber note appears, hover over it for details |
| **Current price** | Latest market price in USD |
| **Value** | Quantity × current price |
| **Avg. price** | Your cost per unit with the weighted-average method, fees included |
| **P&L (avg.)** | Unrealized profit in USD and % at that cost |
| **FIFO price / P&L (FIFO)** | The same, using the cost of the buys you haven't sold yet according to FIFO |
| **Actions** | Open the chart in the workspace, add it without switching tabs, or open the pair on Bitget |

**Amber notes under "Quantity":**
- **"X no cost":** you hold more than your purchase history explains (deposits, buys from before you used the app, etc.). Profit is calculated only on the part with a known cost.
- **"hist: X":** according to your history you should hold more than you do (because of a withdrawal, a transfer or a fee charged separately).
- **"Funding / Earn / Trading":** the balance is spread across several accounts.

**Weighted average vs. FIFO:** they only differ when you bought the same asset several times at different prices and sold part of it. Weighted average uses the mean cost of all your buys. FIFO assumes you sell what you bought first.

### Operation detail (▸ arrow)

The header shows **Realized** profit (both methods) and **Open cost**, which is what you paid for what you still hold.

| Column | What it means |
|---|---|
| **Date / Type** | When it happened and whether it was a buy or a sell |
| **Pair / source** | The pair and where the trade came from: **Spot** (order book), **Quick buy** (from Funding) or **IPO Prime** |
| **Quantity** | Units bought (net of fees) or sold |
| **Exec. price** | Execution price in the quote currency |
| **Unit cost USD** | What each unit cost you (or paid you), fees included. ≈ marks an approximate USD conversion |
| **Total USD / Fee** | Total amount of the trade and the fee paid |
| **Vs. previous op.** | For a **sell**, how much higher you sold than your previous buy: positive is good. For a **buy**, how much cheaper you bought back than your previous sell: negative is good |
| **Price since then** | How much the price has moved from that operation until now |
| **Remaining (FIFO)** | How much of that buy you still hold (0 if already sold) |
| **Profit** | For a buy with a remaining balance, its unrealized profit. For a sell, the profit you realized (FIFO; hover to see the weighted average) |

### Buy / sell tracking

Built for trading in cycles: buy, sell on a rise, buy back on a drop.

| Column | What it means |
|---|---|
| **Last buy** | Price and date of your most recent buy. Bold if it was your latest operation |
| **Since buy** | How much the price has risen (green) or fallen (red) since that buy |
| **Last sell** | Price and date of your most recent sell |
| **Since sell** | How much the price has moved since you sold. **Green = it fell** (good sell, possible cheaper re-entry). **Red = it rose** |
| **Reading** | Summary based on your latest operation: "Down X% since your sell", "Up X% since your buy", etc. |
| **Realized** | Total profit already realized on that asset (FIFO) |

**Reading example:** you buy A at 100 and sell at 110. The sell's "Vs. previous op." shows **+10%** (you made 10% on that cycle). If A then drops to 90, "Since sell" shows **−18.18%** in green: it is 18% cheaper than when you sold. If you buy back at 90, that buy shows **−18.18%** in "Vs. previous op.": you got back in 18% cheaper than your sell.

The app makes no recommendations: it shows the numbers so you can decide.

### Futures

| Column | What it means |
|---|---|
| **Contract** | Pair, direction (Long = betting on a rise, Short = on a fall), leverage and margin mode (cross or isolated) |
| **Opened** | When the position was opened |
| **Size** | Position size in the base currency |
| **Entry price / Mark price** | Your average entry price and the reference price Bitget uses to calculate P&L and liquidation |
| **Liquidation** | The price at which Bitget would close the position for lack of margin. The closer it is to the mark price, the higher the risk |
| **Margin** | Collateral allocated to the position |
| **Unrealized P&L** | Current profit or loss of the position, as an amount and as a % (the profit rate Bitget reports) |

The detail (▸) shows the position's realized P&L, accumulated funding (periodic payments between longs and shorts) and every execution.

### Earn

| Column | What it means |
|---|---|
| **Type** | Flexible (redeem anytime) or fixed term |
| **Amount / Value** | How much you have deposited and its value in USD |
| **Current APY** | Estimated annual yield |
| **Yesterday's interest / Total interest** | What you earned yesterday and since you subscribed |

---

## How the numbers are calculated

- Purchases come from two sources:
  - **Spot order-book fills**.
  - **Funding account records** (quick buy, convert, Reality stocks and IPO Prime). Each one is matched with its stablecoin payment.
- Executions of the same order count as a single buy at their average price.
- **Fees:** if charged in the coin you bought, they reduce the quantity received. If charged in another coin (USDT, BGB), they are added to the cost.
- USDT, USDC and other stablecoins count as 1 USD. For pairs quoted in something else (for example ETH/BTC), the conversion uses the current price and is marked with ≈.
- **Weighted average:** sells don't change the unit cost of what remains.
- **FIFO:** each sell consumes the oldest buys first.
- If you hold more than your history explains (deposits, buys older than 90 days, etc.), the extra is shown as "no cost" and profit is calculated only on recorded buys.

---

## Troubleshooting

| Problem | Solution |
|---|---|
| `npm run …` prints nothing and exits | Your terminal is missing the `ComSpec` environment variable. Use `node scripts/dev.mjs` and `node --import tsx server/src/check.ts`, or open a new PowerShell window. |
| "Missing variables in the .env file" | Make sure `.env` exists in the root folder and all three `BITGET_…` variables are filled in. |
| ✗ in the check with a signature or key error | Make sure the key, secret and passphrase belong to the same API key and contain no spaces. If you restricted by IP, check that your public IP hasn't changed. |
| ✗ with a permissions error | The key needs read access to the unified account, unified trading and Earn. |
| A new buy doesn't show up | Wait 1 minute or click **Sync**. |
| A sold asset still shows as held | There is probably a tiny leftover. Adjust `DUST_USD` in `.env` and restart the app. |
| The chart doesn't load | TradingView needs an internet connection. Some uncommon symbols don't exist on TradingView. |

---

## Security

- The backend only listens on `127.0.0.1`, so other computers on your network can't reach it.
- Always use a **read-only** API key, restricted by IP if you can.
- Your keys live only in `.env`, which git doesn't upload.

## Project structure

```
server/   Backend (Fastify + TypeScript): signed Bitget API v3 client, SQLite sync and calculations
web/      Frontend (React + Vite + Tailwind): dashboard, workspace and translations (web/src/i18n.tsx)
scripts/  dev.mjs, which starts backend and frontend together
data/     Local SQLite database (not committed to git)
```

To add or fix text, edit the dictionaries in `web/src/i18n.tsx`. Spanish is the reference, and English and Portuguese must have exactly the same keys (TypeScript checks this).
