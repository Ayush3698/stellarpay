# Stellar Payment Console

A minimal Stellar **testnet** payment dApp — connect Freighter, view your XLM
balance, send a payment to any address, and watch a live transaction log
("ledger tape") report success, failure, and the resulting transaction hash.

Built for the White Belt (Level 1) submission: wallet connect/disconnect,
balance display, and a full send-and-confirm transaction flow.

## Features

- **Connect / disconnect** the [Freighter](https://www.freighter.app/) wallet
- Auto-detects whether Freighter is installed, and restores a previous
  session on page reload if the site was already authorized
- **Balance display** — fetches the connected account's native XLM balance
  from Horizon testnet, and clearly flags unfunded accounts with a link to
  Friendbot
- **Send XLM** — validates the destination address and amount client-side,
  builds a payment transaction with the Stellar SDK, asks Freighter to sign
  it, and submits it to Horizon
- **Transaction feedback** — every send appears in the ledger tape as
  `PENDING → SUCCESS` or `PENDING → FAILED`, with the transaction hash
  linked to [stellar.expert](https://stellar.expert/explorer/testnet) and a
  copy-to-clipboard button
- Client-side error handling throughout (missing extension, rejected
  signature, invalid address, insufficient balance, Horizon submission
  errors)

## Tech stack

- React 19 + Vite
- [`@stellar/stellar-sdk`](https://www.npmjs.com/package/@stellar/stellar-sdk) — building/submitting transactions, querying Horizon
- [`@stellar/freighter-api`](https://www.npmjs.com/package/@stellar/freighter-api) — wallet connect/sign
- Plain CSS (no framework) — a small "ledger console" design system in `src/index.css`

## Prerequisites

1. **[Freighter](https://www.freighter.app/)** browser extension installed
2. Freighter set to the **Testnet** network (Freighter → Settings →
   Preferences → Network → Testnet)
3. A Freighter account funded with testnet XLM — either:
   - Use Freighter's built-in "Fund with Friendbot" option, or
   - After connecting in the app, use the Friendbot link shown when the
     account balance is unfunded (`https://friendbot.stellar.org?addr=<your address>`)

## Run locally

```bash
git clone <this-repo-url>
cd stellar-payment-dapp
npm install
npm run dev
```

Then open the printed local URL (typically `http://localhost:5173`) in a
browser that has the Freighter extension installed.

To build a production bundle:

```bash
npm run build
npm run preview
```

## How it works

- `src/lib/stellar.js` — Horizon testnet client: fetch balance, build a
  native-asset payment transaction, submit a signed transaction, validate a
  public key's shape
- `src/lib/freighter.js` — thin wrapper around `@stellar/freighter-api`:
  detect the extension, request access, read the address, sign a transaction
  scoped to the testnet network passphrase
- `src/App.jsx` — UI state machine tying the two together: connect/disconnect,
  balance loading, the send form with validation, and the transaction log

The app only ever talks to Horizon **testnet**
(`https://horizon-testnet.stellar.org`) and never touches mainnet.

## Screenshots

> Replace these placeholders with your own screenshots before submitting.

**Wallet connected state**

<img width="1456" height="820" alt="image" src="https://github.com/user-attachments/assets/d558a5ad-e4e8-49af-9b22-0d3bcb40154e" />

**Balance displayed**

<img width="1456" height="820" alt="image" src="https://github.com/user-attachments/assets/f8b99949-f060-4d72-b23a-e4bdbca5c345" />

**Successful testnet transaction**

<img width="1456" height="820" alt="image" src="https://github.com/user-attachments/assets/ef41b3b3-f22b-4dce-8d07-8a75c0fac1f0" />


**Transaction result shown to the user**

<img width="1456" height="820" alt="image" src="https://github.com/user-attachments/assets/1e0dec6b-fc16-4cb8-9f11-6c2ab6a817bb" />


## Notes

- This project is for **testnet only**. Do not send real funds to any
  address generated or used while testing this app.
- Freighter is required; the app will show a banner with an install link if
  it isn't detected.
