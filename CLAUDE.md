# Fin Desk: working rules

Offline HTML/JavaScript workbench for Indian financial statements, CMA data and bank project reports. Plain classic scripts sharing globals; no build tools, no framework, no network calls.

## Rules that must not be broken

1. No income-tax computation anywhere (no slabs, advance tax or interest). Books items such as depreciation rates and Section 40(b) limits are fine.
2. Output (screen statements, PDF, Excel) is black and white, two-sided four-column format, without "To" / "By" prefixes and without any signatory or certification block.
3. Never invent names of banks, parties or ledgers.
4. Every Balance Sheet tallies in every year; every exported Excel figure matches the screen.
5. Heads with a nil or blank amount do not appear in the output.
6. "Concept by Avinash G · Last updated" shows only in the app, never in print or Excel.
7. Provisional means 1 April of the year up to the last completed month-end (on 4 Dec 2026 that is 30 Nov 2026), with passbook and loan figures as per actuals. Projected means estimated future years.
8. For a proprietorship only, net profit is kept at 8% of turnover or more (8% to 10% when left to the app; a higher target entered by the user is used, never above 50%; a lower amount is used only when the user presses "Use ... as typed" in the Randomizer) in every generated or projected year (firms, companies, associations / trusts are not held to the band; for firms and companies profit still does not fall; actual books from Tally are never altered; stress tests are exempt).
9. Fully offline: bundle any new resource under `lib/`.
10. Projected figures move upward and smoothly: no income or expense head falls below the previous year or jumps wildly, and net profit does not fall (loan balances, loan interest and written down values reduce naturally). This holds with the Randomizer too.
11. Generated amounts are multiples of 10, except what is computed and cannot be: depreciation (rate on written down value), taxes and statutory dues such as GST / TDS / PF / ESI payable (never estimated: shown only when entered and carried as they last stood), loan balances and loan interest (repayment schedule), and the cash in hand and net profit that result from them; never force these into tens: rounding goes by the nature of the item; depreciation rates come only from the Income-tax list; Excel and PDF show only Profit & Loss, Balance Sheet and Annexures by default (in the PDF, Annexure I and II are printed below the Balance Sheet on the same upright page; the user chose this over landscape on 5 Dec 2026).
14. Manual mode is the default; TallyPrime controls appear only in Auto mode. The single-entry format is hidden unless asked for. Expense suggestions use generic head names only: never put anything from a client's files into the source.
13. The Excel export always carries a visible `Trail` sheet stating every assumption, percentage and generated figure; it is never part of the PDF. Sample clients cannot be deleted. Depreciation in the Profit & Loss Account always equals Annexure II; interest on term deposits follows the deposits (Audit warns when it does not). New clients take the number of projected years last chosen (5 at first) The order of years is always financial year, then Provisional, then Projected; there is no switch for it. Books for the provisional period can take typed actual figures, but only when the user switches that on (off by default); cash in hand then balances. Every head follows what gives rise to it (selling costs with turnover, staff costs together, interest with deposits, rent with escalation); the app warns when a head has nothing behind it. No output or screen text names any institute or study material. Books for projected years can also take typed figures, only when the user switches that on (off by default); loans, depreciation, opening stock, the bank balance and cash in hand are never typed, later years are built on the typed year, and the Trail lists every typed figure. Every entered figure is read against what gives rise to it (purchases against sales, stock against goods available, receivables against sales, creditors against purchases, cash, single expenses against income) and the checks list says so.
12. TallyPrime is only ever read, in small steps with time limits, and the period is sent as `TYPE="Date"` (for example `01-Apr-2025`): plain `20250401` is ignored by TallyPrime and returns opening balances only.

15. Deposits and the interest on them are carried as per the last actual figures, never estimated (surplus cash goes to new term deposits only when the user ticks it). A loan in the books always reduces: by its schedule, or without one in equal yearly instalments (3 / 5 / 7 years by size) with interest falling with the balance; OD / CC and money from partners, relatives and friends stay. EZ mode (default) makes the Project report and CMA data from the financials as they stand; only the finance asked for is typed. The Randomizer shows a one-time warning per client. `js/verify.js` re-works every figure with big.js on each change; a mismatch is an error in the checks.

## Layout

- `js/core.js` engine: `compute`, `projectYear`, `buildYears`, `agg`, `dscrSet`, `audit`. In calculated years the bank balance is carried as it last stood and cash in hand is the balancing figure (plugLine, rebalance); the bank balance is NEVER a balancing figure and no overdraft is created: a shortfall comes off drawings and closing stock (with purchases), then capital brought in (coverShort).
- `js/ui.js` screens and `stmtModel` (the single source for statement rows, used by screen and Excel).
- `js/excel.js` workbook export; `js/reports.js` CMA and project report; `js/credit.js` loans and schemes; `js/ingest.js` document parsers; `js/pdf.js` saves the screen straight to a PDF file with pdfmake (`lib/pdfmake.min.js`, `lib/vfs_fonts.js`), no print window; `js/verify.js` background double-check (`lib/big.js`). Activity wording is read with compromise (`lib/compromise.min.js`) through `WORDS.read` in `js/core.js`, with rules by nature of the wording in `actNorm` (`js/reports.js`).
- The app opens on Home (client list); Financials is the main screen, everything else sits under "More".

## After every change

- Update the `BUILD` constant in `js/ui.js` (the "Last updated" stamp).
- Run `powershell -File build.ps1` to regenerate `FinDesk.html`.
- Check all three sample clients on every screen, and re-verify the Excel export against the screen when the engine, `stmtModel` or `excel.js` changes.

16. Projected years can be None: only the financial year is prepared and the CMA / Project report options are hidden (hasProj). No amount is negative; drawings never exceed opening capital, capital brought in and the profit of the year (the rest stays as cash in hand). bankCheck (js/core.js) is the one-press bank reading shown on top of Checks.
17. The balancing figure is cash in hand by default; assum.plug lets the user choose drawings or closing stock (shiftPlug: closing stock moves with purchases so gross profit is unchanged; cash takes what the chosen figure cannot). Tax and statutory balances are never estimated.
18. Start next year (nextYearClient, js/ui.js) opens a new Manual file for the next financial year from the year that follows in this file, so every closing balance is carried forward; the old file is never changed.
19. A PDF is written from its own off-screen copy of the pages (pdfFrom, js/ui.js), never from the live screen. Each window keeps its own current client (sessionStorage); tests run at FinDesk.html?sandbox, which has separate storage, so the user's saved clients are never touched. The Loans screen is hidden. New clients start with base year figures as Actual. All three samples must read Ready in Bank check with no warnings in Checks.
20. A client is shown once in the client list, without a financial year. Each year is its own file and the files of a client share grp (grpOf, fam, heads in js/ui.js); the year is chosen in the header. Start next year adds a year under the same client, or opens it when it already exists; it never makes a second client row.
