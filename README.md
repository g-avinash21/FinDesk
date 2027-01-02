# Fin Desk

An offline tool for preparing financial statements, CMA data and bank project reports for small Indian businesses: proprietorships, partnership firms / LLPs, professionals, and associations / trusts.

It runs entirely in the browser. There is no server, no account and no internet connection; client data stays in the browser on your own computer.

Concept by Avinash G. Built with Claude (Anthropic).

## Getting started

**Online:** open https://g-avinash21.github.io/FinDesk/ in Chrome or Edge. Nothing is uploaded; the page runs in your browser and keeps data on your computer.

**Offline:** download [`FinDesk.html`](FinDesk.html) and double-click it. That one file contains the whole application.

**From the source files:** open `index.html`, or run `serve.ps1` in PowerShell and open `http://localhost:8765/`.

Use a current version of Chrome or Edge. Three sample clients are included so you can look around before entering your own.

## What it does

- **Handbook inside the app:** every screen, button and figure explained with pictures of made-up clients, how each figure is worked out, search, and Save PDF. Press Handbook on Home or under More.
- **Financial statements** in the traditional two-sided format: Trading and Profit & Loss Account, Manufacturing Account, Income & Expenditure Account, single-entry Statement of Profit with Statement of Affairs, Balance Sheet, Annexure I (capital / partners' accounts) and Annexure II (depreciation on written down value).
- **Three ways to bring in figures:** TallyPrime (live through the TallyPrime Bridge, or a TDL export), a dropped client folder (bank statements, GST returns and ledgers, AIS / 26AS, loan statements), or a few anchor numbers from which a full set of books is derived.
- **Randomizer:** give the turnover (typed, or read from TallyPrime) and a target net profit %, tick the expense and income heads to use, and it spreads the amounts at random over only those heads to land on the target.
- **Suggested expense heads:** in the Randomizer, heads are suggested from the nature of business, and the list learns from what you tick and untick (kept on your computer only).
- **Manual and Auto modes:** Manual is the default; Auto (More menu) turns on the TallyPrime connection.
- **Projections** for up to 10 years, with a provisional year kept separate. Opening stock, capital, written down values and loan balances carry forward from the previous year, and every Balance Sheet tallies.
- **CMA data** (Forms II to VI, MPBF, DSCR, ratios) and a **bank project report** with scheme handling, stress tests and break-even.
- **Output:** an Excel workbook with live formulas (sheet 1 Profit & Loss, sheet 2 Balance Sheet, sheet 3 Annexures, plus a Trail sheet that states every assumption and percentage used) and PDF through the browser's Print. Both are black and white. Heads left blank do not appear.

## What it deliberately does not do

- No income-tax computation of any kind.
- No signatory or certification block on the output.
- No invented names: banks, creditors, debtors and ledgers come only from you or your documents.

## Files

| Path | Purpose |
|---|---|
| `FinDesk.html` | The whole application in a single file (generated) |
| `index.html`, `js/` | Source: engine (`core.js`), credit and project report (`credit.js`, `reports.js`), document intake (`ingest.js`), screens (`ui.js`), Excel export (`excel.js`) |
| `lib/` | Third-party libraries and the Inter font, bundled for offline use |
| `build.ps1` | Rebuilds `FinDesk.html` from the source files |
| `serve.ps1` | Optional local web server for development |
| Desk | Lets Fin Desk read ledger balances from TallyPrime: [Desk Setup](https://github.com/g-avinash21/office-desk/releases/latest/download/Desk-Setup.exe), one program for all four desks |
| `FinDesk_TallyRead.ps1` | Reads ledger balances from TallyPrime without any screen, in small read-only steps, and writes `FinDesk_Export.txt` for Data intake: `powershell -ExecutionPolicy Bypass -File FinDesk_TallyRead.ps1 -FY 2025-26` |
| `FinDesk_Export.tdl` | TallyPrime add-on that exports ledger balances for the current period |
| `tests/` | Checks of the engine, file reading and clients on made-up data: `node tests/engine_test.js`, `node tests/intake_test.js`, `node tests/clients_test.js` (Node only, nothing to install) |
| `REVIEW_PROMPT.md` | A prompt for getting an independent review of the code and output |
| `CLAUDE.md` | Working rules for AI assistants editing this project |

After changing any source file, rebuild the single file:

```powershell
powershell -File build.ps1
```

## Status and known gaps

- `FinDesk_Export.tdl` has not yet been run inside TallyPrime.
- Parsers for bank, AIS and loan statements have been tried on a limited set of real documents; other layouts may need adjustment.
- Client data lives in the browser's local storage. Clearing browser data removes it, and `FinDesk.html` and `index.html` each keep their own separate data.

Figures produced by this tool are working papers. Review them before they go to a bank or a client.

## Third-party components

ExcelJS, SheetJS, PDF.js, Fuse.js, compromise, pdfmake, big.js and the Inter typeface, each under its own licence.
