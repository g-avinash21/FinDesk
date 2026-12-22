# Fin Desk: working rules

Offline HTML/JavaScript workbench for Indian financial statements, CMA data and bank project reports. Plain classic scripts sharing globals; no build tools, no framework, no network calls.

## Owner's standing rules (Avinash G, CA Final student, family tax office in Bengaluru)

These apply to every change, whichever Claude model or plan is used.

1. **Accuracy first.** "Accuracy and Automation" is the motto. Never guess a figure; if data is missing, say what is missing.
2. **Cite the law.** Every legal point names its section, rule or notification (e.g. Rule 42 of the CGST Rules, 2017; s.17(5) CGST Act; Notification 17/2025-CT). Income-tax: from tax year 2026-27 cite the Income-tax Act, 2025, with the 1961 section alongside.
3. **Tally is fragile.** Read TallyPrime only in small steps with time limits; never switch the loaded company; nothing may hang or freeze Tally. Safety checks on any push run in the background without asking the user.
4. **Ledgers come from Tally.** Every ledger field is a drop-down of ledgers synced from Tally, never typed by hand.
5. **Bank reconciliation:** the passbook is final. Post what is missing in Tally, never the reverse.
6. **No client data in the repo.** Never commit statements, loan papers, Tally exports or client names. Test files stay outside the repo.
7. **Test before calling it done.** Check the change on real data (the owner tests against his Tally) and run the repo's tests.
8. **Publishing:** tell the owner what changed and wait for a "yes" before pushing. Fix everything found in one go, then publish once; don't ask "should I fix this?" for each item.
9. **Writing style:** plain, simple English. No em dashes in on-screen text. Desktop first (17-24 inch monitors).
10. **Credit line:** keep "Concept by Avinash G" in the app.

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
21. Report wording added on 6 Dec 2026 (moreDrafts, nicOf, kaOf in js/reports.js; tables in js/report_data.js) only reads figures from a frozen copy and never changes the client or the years. NIC codes are NIC-2008 only; a weak match is left out until the user picks. No figure of any scheme is assumed: no [verify: ...] notes are shown anywhere (removed 19 Dec 2026 at the user's request); items to check are left to the user, and nothing of the kind is printed. Notes edited by the user are never overwritten by Regenerate wording. Output never uses company terms (share capital, directors, dividend).
22. EZ decides the paper from what is asked for (ezDoc, js/ui.js): term loan or new unit = Project report, CC / OD alone = CMA data, both = both. This is a fixed rule, not a model. Randomizer and Books show a read-only preview of the statements beside the editor (splitWrap, splitInit); no other screen is split.
23. Optimise for bank norms (optimize, js/credit.js) moves only estimates of projected years within small limits, keeps a step only if it helps and every Balance Sheet still tallies, never touches actual figures or running loans, and can be undone (optRestore).
24. Screen basics checked on 6 Dec 2026 and to be kept: text contrast 4.5 or more in light and dark, visible focus, no motion when the system asks for reduced motion, header wraps on a phone with no sideways scroll. Samples 1 and 3 have fixed ids (smp1, smp3) so their figures are the same on every reset.
25. Cover page styles (COVER_ENG, coverEng in js/reports.js): CMA data has Security Print and Cartographic Contour, Project report has Growth Architecture and Bauhaus Ledger. The choice is kept per client in dpr.engC / dpr.engP; a missing or unknown value means Auto, which picks the style from coverSeed, so colour and black and white always show the same drawing. The PDF takes the cover from the page copy, so a new style needs no change in js/pdf.js. Infinite Engine (js/cover_engine.js: coverEngineProjectReport, coverEngineCMA, built in layers from the seed with simplex noise, Voronoi and Delaunay) is a separate choice in the same box; Auto never picks it, and on the CMA cover it keeps the title area (x 40 to 555, y 175 to 560) clear.
26. From 9 Dec 2026: when the base year is Actual and the user has not set a net profit band, rule 8's band is not applied to later years: provisional and projected profit start from the actual figure and rise from there (fromAct in projectYear). Samples are opened from Home only: they are not listed in the header client box (unless open) and are never picked as the current client when the user has a client of their own (firstCl, DB.lastReal in js/ui.js).
27. A profit typed for an Actual base year is used as typed (no 8% floor; npBand). In the Excel capital account, drawings are a negative figure shown in brackets and the closing balance is SUM of the four rows (the user's format, 9 Dec 2026); other sheets refer to it with the sign turned. The DSCR statement on its own (pdfDscr, dscrNeeds in js/reports.js) is the Project report's repayment page, never a second working, and is made only when projected years, a term loan, years up to its last instalment, tallied Balance Sheets and clear checks are all in place.
28. The screen is redrawn after every change, so refresh keeps the cursor (focusKeep, focusBack in js/ui.js): Tab moves to the next field and one click on another field is enough.
29. There is one Optimise button (in repBtns, shown on CMA data and the Project report, beside the PDF buttons). ACT.optimize first adds projected years up to the last instalment (never beyond 10), then runs optimize (rule 23), takes everything back if a check fails, and records a checklist in optLog.list. It never invents capital or changes a loan that is running: what needs a real change is listed with the amount. Undo also restores the number of years.
30. Section references follow the year (SEC40 in js/core.js): up to 2025-26 "Sec 40(b), Income-tax Act 1961"; from 2026-27 "Sec 35(e), Income-tax Act 2025 (Sec 40(b) of the 1961 Act)". Depreciation wording: Sec 32 (1961 Act) / Sec 33 (Act 2025). Scheme figures (CGTMSE ceiling ₹ 10 crore from 1 Apr 2025; fee as per the bank's sanction) are checked against official sources before they are changed. A loan linked to a books balance is worked from its schedule: the book interest line for it is dropped in projected years (no double interest).

## Commit identity (who gets the credit)

- Only two identities may appear on a commit, as author, committer or co-author:
  - the owner: `g-avinash21 <357662514+g-avinash21@users.noreply.github.com>`
  - Claude: `Claude <noreply@anthropic.com>`
- Never make up an email. `noreply@users.noreply.github.com` belongs to a stranger on GitHub, who was then listed as a contributor (Dec 2026).
- Before the first commit, run `git config user.email` and check it. The "Commit identity" workflow fails if any other email is pushed.
