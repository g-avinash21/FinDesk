# Review prompt for Gemini

Paste everything below the line into Gemini, and attach the project files (`index.html`, the six files in `js/`, and `FinSuite_Export.tdl`) together with the output you want judged: one exported Excel workbook, the PDF printed from the Statements screen, and two or three screenshots of the application. The `lib/` folder holds third-party libraries and does not need review.

---

You are reviewing **FinSuite**, an offline, single-folder HTML/JavaScript application used in an Indian Chartered Accountant's practice. Act as two reviewers at once: a senior practising CA who prepares financial statements, CMA data and project reports for bank loans, and a senior front-end engineer. Read all the attached code and open every attached output file before answering. I want scope for improvement and concrete suggestions, not a summary of what the code does.

## What the application does

- Prepares financial statements for proprietorships, partnership firms / LLPs, professionals and associations / trusts, in the traditional Indian T-format (not Schedule III): Trading and Profit & Loss, Manufacturing account, Income & Expenditure, a single-entry Statement of Profit with Statement of Affairs, Balance Sheet, capital / partners' accounts annexure, and a written-down-value depreciation annexure at Income-tax rates.
- Takes data three ways: a TallyPrime export (TDL file or XML over localhost), a dropped client folder (bank statements, GSTR-3B, electronic cash / credit ledgers, challan history, AIS / 26AS, loan statements, prior-year statements), or a handful of anchor numbers from which it synthesises a full set of books using an industry table.
- Projects up to 10 years, with a provisional year treated separately from projected years, figures rounded to Rs. 10 with seeded head-wise variation, and the bank balance as the balancing figure.
- Produces CMA Forms II to VI including MPBF (Tandon first and second method, Nayak turnover method), DSCR, ratios, and a bank project report with scheme handling (PMEGP, Mudra, CGTMSE), an optimiser for bank norms, stress tests, break-even, payback, NPV and IRR.
- Runs cross-statement checks and exports an Excel workbook with live formulas (sheet 1 Profit & Loss or Income & Expenditure, sheet 2 Balance Sheet, sheet 3 Annexures, then one P&L and one Balance Sheet sheet per later year, CMA, DSCR, ratios, loan schedules), plus PDF through the browser's print.
- Opens on Financials (Statements, Books, Loans, Bank & parties); client details, data intake, CMA, project report and checks sit under a "More" menu because most jobs need only the financial statements.

## Rules the application must keep (do not suggest breaking these)

1. No income-tax computation of any kind: no slab calculation, no advance-tax or 234A/B/C interest. Tax knowledge is limited to books items such as depreciation rates, Section 40(b) limits on partners' remuneration and interest, and GST or TDS balances on the Balance Sheet.
2. Fully offline: no network calls, no CDN, no server, no build step. Plain JavaScript in classic script tags.
3. Statements, PDF and Excel are black and white, in the four-column two-sided format (without "To" and "By" prefixes), with no signatory or auditor's certification block.
4. Names of banks, creditors, debtors and ledgers are never invented; they come only from the user or the source documents.
5. Every Balance Sheet must tally in every year, and every exported Excel figure must match the screen.

## What I want you to examine

**A. Accounting and banking correctness**
- Are the statement formats, groupings and narrations what a banker and an assessing officer expect for each constitution? Point out any head that is misplaced.
- Is the Section 40(b) computation (book profit, the remuneration slabs before and after FY 2024-25, the 12% interest cap) correct? Check the code in `core.js`.
- Is depreciation correct, including the half-rate rule for assets used under 180 days and the block rates used?
- Are the CMA forms, MPBF methods, DSCR, current ratio, TOL/TNW, break-even, payback, NPV and IRR computed the way banks compute them? Flag any formula a credit officer would dispute.
- Is the PMEGP subsidy treatment (lock-in term deposit, no interest on the subsidy portion, adjustment after three years) right? Are the Mudra and CGTMSE limits and fee assumptions current? Say clearly where you are unsure of the current figure.
- Is the projection logic defensible: provisional year versus projected years, carry-forward of stock, capital, WDV and loans, drawings, the surplus-cash sweep into term deposits, the gradual margin gain?
- In synthesis mode, do the industry gross-profit and net-profit bands and expense mixes look realistic for small Indian businesses? Name any vertical that looks wrong.

**B. Data intake**
- Review the parsers in `ingest.js` for bank statements, GSTR-3B, cash and credit ledgers, challans, AIS and loan statements. Which real-world formats will break them? Which Indian banks' statement layouts are likely unhandled?
- Review the transaction classifier (rules plus Naive Bayes). What narrations will it misclassify, and how would you improve it without any online service?
- Review `FinSuite_Export.tdl`. It has not been run in TallyPrime. Find syntax or logic errors and give a corrected version.

**C. Code quality and bugs**
- Find actual bugs: wrong results, crashes, edge cases (zero sales, losses, negative capital, a loan starting mid-year, no fixed assets, a partner joining or leaving, a first-year business).
- The UI re-renders the whole page on every change. Identify problems this causes (lost focus, lost clicks, scroll jumps, slowness with large bank statements) and the smallest fix for each.
- The data lives in the browser's localStorage. What are the risks (size limit, loss on clearing data, no versioning of the saved format) and what would you do about them within the offline rule?
- Check the Excel export in `excel.js`: formulas, cross-sheet references, cases where a formula could differ from the on-screen figure.
- Point out duplicated logic, unclear naming, and places where the very dense one-line style will make maintenance hard. Suggest a file or module split only if it needs no build tools.

**D. Usability for a CA's office**
- Walk through the screens (Statements, Books, Loans, Bank & parties, and the More menu: Client details, Data intake, CMA, Project report, Checks) as an article assistant would. Where would they get stuck or make a mistake?
- What is missing that a practice needs every week? Examples to consider: comparative previous-year columns, notes to accounts, schedules of loans and advances, party-wise ageing, a Receipts & Payments account for associations, multiple bank accounts, opening Balance Sheet entry, a year-roll-forward button, a closing-entries checklist.
- Which features are over-built and could confuse users?

**E. The output itself (Excel, PDF, screen)**
- Open the attached Excel workbook. Judge it as a banker or a client would on first opening: sheet order and names, fonts, borders, column widths, number format (Indian digit grouping), print setup (does each sheet print cleanly on A4?), and whether anything looks dated or cluttered. Then judge it as a CA who must edit it: which cells are formulas, which are typed values, does changing a figure flow through to the Balance Sheet, annexures, CMA and DSCR, and is any link fragile?
- Check the figures: does every Balance Sheet tally, does opening stock equal the previous year's closing stock, does opening capital, opening WDV and the opening loan balance equal the previous year's closing figure, and do the annexures agree with the statements?
- Open the attached PDF. Comment on page breaks, margins, heading hierarchy, alignment of amounts, and whether Annexure I and II sit properly on one page. Say what a well-presented set of accounts from a good Indian CA office has that this one lacks.
- How should the output differ for an Income & Expenditure account, for a first year of accounts (no opening balances, no previous year), and for a single-entry client? Point out anything in the attached output that is wrong or awkward for those cases.
- Look at the screenshots. Is the interface modern and clear for daily office use on a desktop monitor? Name specific elements to change, with the reason.
- For every criticism in this section, describe the exact change (font, size, border, wording, layout or formula), not a general remark.
## How to answer

1. Start with the ten most important findings, ranked, one line each.
2. Then give the detailed findings under the headings A to E. For each one state: the file and function, what is wrong or weak, why it matters to a CA or a banker, and the specific change you recommend. Include corrected code or formulas where the fix is short.
3. Mark each finding as **Bug**, **Accounting error**, **Risk**, **Missing feature** or **Polish**, and give it a priority: High, Medium or Low.
4. Separate what you verified by reading the code from what you are inferring. If a statutory limit or rate may have changed, say so and name what should be checked, instead of stating it as fact.
5. End with a suggested order of work for the next three rounds of development.

Do not rewrite the whole application, do not propose a framework, a backend or cloud storage, and do not add income-tax computation.
