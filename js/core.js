/* Fin Desk core: deterministic accounting engine (no UI). All amounts in rupees. */
'use strict';
const R = x => Math.round(+x || 0), r2 = x => Math.round((+x || 0) * 100) / 100;
const sum = a => a.reduce((s, x) => s + Math.round((+x || 0) * 100), 0) / 100;
const uid = () => 'i' + Math.random().toString(36).slice(2, 9);
const clone = o => JSON.parse(JSON.stringify(o));
const blank = v => v == null || v === '';
function inr(x, dec) {
  if (x == null || isNaN(x)) return '';
  const neg = x < 0; x = Math.abs(x);
  let [i, d] = (dec ? x.toFixed(2) : String(Math.round(x))).split('.');
  let l3 = i.slice(-3), rest = i.slice(0, -3);
  if (rest) l3 = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',') + ',' + l3;
  return (neg ? '-' : '') + l3 + (d ? '.' + d : '');
}
function num(s) {
  if (typeof s === 'number') return s;
  if (s == null) return 0;
  const m = String(s).replace(/[^0-9.\-()]/g, '');
  if (!/\d/.test(m)) return 0;
  const v = parseFloat(m.replace(/[()\-]/g, '')) || 0;
  return /^\(|^-/.test(m) ? -v : v;
}
function h01(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; }
function fyLabel(fy, k) { const s = parseInt(fy, 10) + k; return s + '-' + String((s + 1) % 100).padStart(2, '0'); }
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').slice(0, 28);

/* ---------- reference tables ---------- */
const DEP_BLOCKS = [['Plant & Machinery', 15], ['Furniture & Fittings', 10], ['Computers & Software', 40], ['Motor Vehicles', 15], ['Commercial Vehicles (on hire)', 30], ['Building (Non-residential)', 10], ['Building (Residential)', 5], ['Temporary Structures', 40], ['Intangible Assets', 25], ['Land / Immoveable Property', 0]];
const NATURES = { T: 'Retail / Wholesale Trader', M: 'Manufacturing / Processing', H: 'Hybrid (Service + Sales)', S: 'Service / Professional', A: 'Association / AOP / Trust' };
const STATUSES = { proprietorship: 'Proprietorship', partnership: 'Partnership Firm / LLP', individual: 'Individual / Professional', aop: 'Association / AOP / Trust' };
const SRC = { anchor: 'Anchor', doc: 'From GST/AIS', bank: 'From Bank/SOA', prior: 'From Prior Year', tally: 'From Tally', linked: 'Auto-Linked', industry: 'Industry-Derived', plug: 'Derived/Plug', manual: 'User Input', custom: 'Custom', proj: 'Projected' };
// standard keyed heads: key -> section + label
const K = {
  sales: ['sales', 'Sales'], svc: ['income', 'Professional / Service Receipts'], svc2: ['income', 'Consultation / Service Receipts'], purch: ['purchases', 'Purchases'],
  sal: ['indirect', 'Salaries'], rent: ['indirect', 'Rent'], elec: ['indirect', 'Electricity Charges'], tel: ['indirect', 'Telephone & Internet Charges'],
  fuel: ['indirect', 'Vehicle Fuel & Running Expenses'], rep: ['indirect', 'Repairs & Maintenance'], ins: ['indirect', 'Insurance'], bankCh: ['indirect', 'Bank Charges'],
  acc: ['indirect', 'Accounting Charges'], audit: ['indirect', 'Audit Fees'], gstFee: ['indirect', 'GST Late Fee & Interest'], itcWO: ['indirect', 'Ineligible / Written-off ITC'],
  procFee: ['indirect', 'Loan Processing & Insurance Charges'], intLoan: ['indirect', 'Interest on Loan'], intOD: ['indirect', 'Interest on Bank OD / CC'], misc: ['indirect', 'Miscellaneous Expenses'],
  fdInt: ['income', 'Interest on Fixed Deposits'], sbInt: ['income', 'Savings Bank Interest'], otherInc: ['income', 'Other Income'],
  fd: ['invest', 'Fixed Deposits with Bank'], rentAdv: ['loansAdv', 'Rental Advance / Shop Deposit'], ecl: ['loansAdv', 'Electronic Cash Ledger (GST)'], ecrl: ['loansAdv', 'Electronic Credit Ledger (GST)'],
  itcUn: ['loansAdv', 'GST ITC not claimed'], tds: ['loansAdv', 'TDS Receivable'], staffAdv: ['loansAdv', 'Staff Advances'], debtors: ['debtors', 'Sundry Debtors'], cash: ['cash', 'Cash in Hand'], bank: ['bank', 'Balance with Bank'],
  creditors: ['curLiab', 'Sundry Creditors'], auditPay: ['curLiab', 'Audit Fees Payable'], gstPay: ['curLiab', 'GST Payable'], tdsPay: ['curLiab', 'TDS Payable'], expPay: ['curLiab', 'Expenses Payable'], taxProv: ['curLiab', 'Provision for Tax'],
  openStock: ['openStock', 'Opening Stock'], closeStock: ['closeStock', 'Closing Stock']
};
const SECS = { sales: 'Sales', openStock: 'Opening Stock', purchases: 'Purchases', direct: 'Direct Expenses', closeStock: 'Closing Stock', indirect: 'Indirect Expenses', income: 'Other Incomes / Receipts', secured: 'Secured Loans', unsecured: 'Unsecured Loans', curLiab: 'Current Liabilities & Provisions', invest: 'Investments & Fixed Deposits', loansAdv: 'Loans & Advances', debtors: 'Sundry Debtors', cash: 'Cash in Hand', bank: 'Bank Balances' };
// label -> key (used for imports so the cross-checks can find counterparts)
const KEYRE = [
  ['indirect', /\bdeprec/i, 'depBooks'], ['indirect', /late fee|gst.*(interest|penalt)/i, 'gstFee'], ['indirect', /ineligible|itc.*(written|reversal|w\/?o)/i, 'itcWO'],
  ['indirect', /^(?!.*(\bod\b|\bocc\b|\bcc\b|overdraft|cash credit)).*(interest.*\bloan|\bloan.*interest)/i, 'intLoan'], ['indirect', /interest.*(\bod\b|\bocc\b|overdraft|\bcc\b|cash credit|bank)/i, 'intOD'], ['indirect', /interest.*(loan|term|vehicle|finance|unsecured)|loan interest|finance charges/i, 'intLoan'],
  ['indirect', /process(ing)? (fee|charge)/i, 'procFee'], ['indirect', /bank (charges|commission)/i, 'bankCh'], ['indirect', /audit/i, 'audit'], ['indirect', /account(ing|s) (charges|fee)|professional charges/i, 'acc'],
  ['indirect', /\brent\b/i, 'rent'], ['indirect', /salar|wages|staff sal/i, 'sal'], ['indirect', /electric|bescom|power charges/i, 'elec'], ['indirect', /telephone|mobile|internet|broadband/i, 'tel'],
  ['indirect', /fuel|petrol|diesel/i, 'fuel'], ['indirect', /insurance/i, 'ins'], ['indirect', /repair|maintenance/i, 'rep'],
  ['income', /(fd|fixed deposit|term deposit).*interest|interest.*(fd|fixed|term dep|deposit)/i, 'fdInt'], ['income', /(sb|saving).*interest|interest.*(sb|saving)/i, 'sbInt'],
  ['invest', /fixed deposit|\bfd\b|term deposit/i, 'fd'], ['loansAdv', /rent(al)? (advance|deposit)|shop (advance|deposit)|lease deposit/i, 'rentAdv'],
  ['loansAdv', /cash ledger/i, 'ecl'], ['loansAdv', /credit ledger|gst (input|receivable)|input (cgst|sgst|igst)/i, 'ecrl'], ['loansAdv', /\btds\b|tax deducted/i, 'tds'],
  ['curLiab', /creditor/i, 'creditors'], ['curLiab', /audit/i, 'auditPay'], ['curLiab', /gst|duties/i, 'gstPay'], ['curLiab', /\btds\b/i, 'tdsPay']
];
function keyOf(sec, label) { for (const [s, re, k] of KEYRE) if (s === sec && re.test(label)) return k; return undefined; }
const ODRE = /\b(od|occ|cc)\b|overdraft|cash credit/i;

/* ---------- industry knowledge graph ---------- */
const BASE_EXP = [['Salaries', 34, 'sal'], ['Electricity Charges', 7, 'elec'], ['Telephone & Internet Charges', 2.2, 'tel'], ['Printing & Stationery', 1.6], ['Repairs & Maintenance', 4.4, 'rep'], ['Travelling Expenses', 2.2], ['Conveyance', 1.5], ['Fuel Charges', 1.5], ['Staff Welfare Expenses', 2.3], ['Professional Tax', 0.3], ['Trade Licence, Rates & Taxes', 1.3], ['Insurance', 1.9, 'ins'], ['Miscellaneous Expenses', 2.1, 'misc']];
const I = (id, n, nat, re, gp, gr, np, sd, dd, cd, dir, ex, w, fa, rec) => ({ id, n, nat, re, gp, gr, np, sd, dd, cd, dir, ex, w: w || {}, fa, rec });
const INDUSTRIES = [
  I('textile', 'Textiles, Sarees & Readymade (Retail)', 'T', /textile|saree|silk|cloth|fashion|dress|boutique|readymade/i, 17.5, [11, 26], 5.4, 78, 10, 42, [['Freight & Cartage Inward', 0.55]], [['Shop Maintenance', 2.2], ['Packing Materials & Carry Bags', 1.9], ['Tailoring & Alteration Charges', 2.6], ['Sales Promotion & Discounts', 2.8]], { sal: 38 }, [[1, .5], [2, .14], [3, .36]]),
  I('garmentmfg', 'Garments Manufacturing', 'M', /garment|apparel|hosiery|stitch|tailor/i, 22, [15, 32], 6.1, 48, 45, 38, [['Job Work & Stitching Charges', 6.4], ['Consumables - Thread, Buttons & Trims', 1.7]], [['Packing & Forwarding', 2.4], ['Machinery Maintenance', 2.6], ['Factory Rent & Upkeep', 1.5]], { sal: 30 }, [[0, .62], [1, .14], [2, .08], [3, .16]]),
  I('hardware', 'Hardware, Paints & Sanitary', 'T', /hardware|paint|sanitary|plywood|glass|tiles|ceramic/i, 12.5, [8, 18], 4.3, 62, 28, 35, [['Freight, Loading & Unloading', 0.9]], [['Shop Maintenance', 1.8], ['Delivery Vehicle Hire', 3.2], ['Commission & Brokerage', 2]], {}, [[1, .42], [2, .13], [3, .45]]),
  I('electrical', 'Electricals & Electronics Goods', 'T', /electric|electronic|cable|lighting|switch|appliance/i, 13.5, [8, 20], 4.6, 55, 30, 36, [['Freight & Cartage Inward', 0.7]], [['Shop Maintenance', 1.7], ['Installation & Service Charges', 2.9], ['Warranty & Replacement Costs', 1.5]], {}, [[1, .46], [2, .16], [3, .38]]),
  I('kirana', 'Provisions, Kirana & General Stores', 'T', /provision|kirana|general store|departmental|super ?market|mart\b|stores?\b|traders?\b|agenc/i, 9.5, [6, 14], 3.6, 26, 5, 18, [['Freight, Hamali & Cartage', 0.6]], [['Shop Maintenance', 1.9], ['Packing Materials', 2.3], ['Shortage & Wastage', 1.4]], { sal: 36 }, [[1, .55], [2, .12], [3, .33]]),
  I('foodmfg', 'Foods, Bakery & Condiments (Manufacturing)', 'M', /food|bakery|sweet|condiment|snack|namkeen|pickle|masala|catering|bread|rusk|biscuit|papp?ad|chips|noodle|chocolate|confection|\bcakes?\b|ice ?cream/i, 26, [18, 36], 7.2, 18, 14, 24, [['Gas & Fuel', 2.6], ['Kitchen / Production Labour', 5.2], ['Packaging Materials', 2.2]], [['FSSAI & Licence Renewals', 0.6], ['Delivery & Transport', 3.4], ['Cleaning & Pest Control', 1.2]], { sal: 30, elec: 9 }, [[0, .56], [1, .2], [2, .06], [3, .18]]),
  I('restaurant', 'Restaurant, Hotel & Darshini', 'M', /restaurant|hotel|darshini|cafe|canteen|mess\b|bar\b|dhaba|tiffin|pizza|juice (shop|stall|cent)|fast food/i, 34, [24, 45], 8.5, 7, 2, 14, [['Gas & Fuel', 4.3], ['Cooks & Kitchen Labour', 8.6]], [['FSSAI & Licence Renewals', 0.8], ['Crockery & Utensils Replacement', 1.9], ['Cleaning & Housekeeping', 2.6], ['Online Aggregator Commission', 3.1]], { sal: 32, elec: 10 }, [[0, .34], [1, .5], [2, .06], [3, .1]]),
  I('flourmill', 'Flour Mill / Roller Mill', 'M', /flou?r mill|floor mill|roller|atta|rava|dal mill|pulses/i, 11.5, [7, 16], 3.9, 24, 20, 16, [['Power & Electricity (Mill)', 2.7], ['Hamali, Loading & Unloading', 1.1], ['Gunny Bags & Packing', 0.8]], [['Machinery Repairs & Spares', 5.2], ['Weighbridge & Market Fees', 1.1], ['Transport Outward', 3.6]], { sal: 30, elec: 2 }, [[0, .7], [1, .06], [2, .04], [3, .2]]),
  I('ricemill', 'Rice / Oil Mill & Agro Processing', 'M', /rice mill|oil mill|ginning|agro|cashew|coffee curing|jaggery/i, 9.5, [6, 14], 3.3, 38, 22, 14, [['Hamali & Processing Labour', 1.4], ['Bags & Packing', 0.7]], [['Machinery Repairs & Spares', 4.8], ['Market Fee & Brokerage', 2.1], ['Transport Outward', 3.3]], { sal: 30, elec: 2 }, [[0, .68], [5, .12], [3, .2]]),
  I('cnc', 'CNC, Machining & Tooling', 'M', /cnc|machin|tool|precision|engineering works|lathe|vmc|die\b/i, 31, [22, 42], 9.2, 30, 58, 34, [['Power & Electricity (Factory)', 3.6], ['Job Work Charges', 4.9], ['Consumables, Inserts & Coolants', 3.1]], [['Machinery Maintenance & AMC', 5.6], ['Calibration & Testing', 1.2], ['Factory Rent & Upkeep', 1.5]], { sal: 36, elec: 2 }, [[0, .78], [1, .05], [2, .07], [3, .1]]),
  I('fabrication', 'Fabrication & Engineering Works', 'M', /fabricat|welding|steel works|industr|engineer|enterprises/i, 24, [16, 34], 7.4, 34, 50, 36, [['Power & Electricity (Factory)', 2.4], ['Labour & Job Work', 6.3], ['Welding Rods, Gas & Consumables', 2.2]], [['Machinery Maintenance', 4.2], ['Transport & Erection Charges', 3.6]], { sal: 32 }, [[0, .7], [1, .06], [2, .06], [3, .18]]),
  I('blocks', 'Concrete Blocks, Bricks & Building Materials (Mfg)', 'M', /concrete|block|brick|paver|rmc|cement product|hollow/i, 30, [20, 40], 9, 16, 26, 22, [['Power & Diesel (Plant)', 3.4], ['Production Labour', 6.8], ['Pallets, Moulds & Consumables', 1.3]], [['Machinery Repairs & Spares', 4.6], ['Loading & Transport Outward', 5.2], ['Water Charges', 0.9]], { sal: 26 }, [[0, .82], [3, .12], [2, .03], [1, .03]]),
  I('pharmacy', 'Medical Store / Pharmacy', 'T', /medical|pharma|chemist|drug|medicals|surgical/i, 16.5, [12, 22], 5.8, 46, 6, 30, [['Freight & Cartage Inward', 0.3]], [['Drug Licence & Renewals', 0.7], ['Expired Stock Written Off', 1.6], ['Refrigeration & Storage Upkeep', 1.2]], { sal: 40 }, [[1, .56], [2, .2], [3, .24]]),
  I('clinicpharm', 'Clinic with Pharmacy', 'H', /clinic.*(pharm|medic)|nursing home|hospital|poly ?clinic|diagnostic/i, 22, [15, 30], 14, 34, 5, 28, [['Freight & Cartage Inward', 0.3]], [['Medical Consumables', 4.8], ['Lab & Diagnostic Charges', 3.6], ['Bio-medical Waste Disposal', 0.8], ['Equipment AMC', 2.4]], { sal: 42 }, [[0, .52], [1, .26], [2, .12], [3, .1]]),
  I('doctor', 'Doctor / Dental / Clinic (Service)', 'S', /\bdr\b|doctor|dental|clinic|physio|ortho|eye care/i, 0, [0, 0], 46, 0, 4, 0, [], [['Medical Consumables', 9.5], ['Equipment AMC', 3.2], ['Professional Membership & Journals', 1.1], ['Clinic Housekeeping', 2.6]], { sal: 40 }, [[0, .5], [1, .26], [2, .12], [3, .12]], 'Professional Fees & Consultation Receipts'),
  I('professional', 'CA / Advocate / Consultant / Architect', 'S', /consult|advocate|architect|associates|chartered|auditor|legal|advis|design studio/i, 0, [0, 0], 42, 0, 32, 0, [], [['Professional Membership & Subscriptions', 1.8], ['Software Subscriptions', 4.2], ['Books & Periodicals', 1.1], ['Office Maintenance', 3.6]], { sal: 52 }, [[2, .44], [1, .34], [3, .22]], 'Professional Fees Received'),
  I('itservices', 'IT & Software Services', 'S', /software|infotech|technolog|\bit\b|digital|web|systems|solutions/i, 0, [0, 0], 24, 0, 48, 0, [], [['Cloud, Hosting & Software Licences', 9.4], ['Sub-contracting / Freelancer Charges', 12.6], ['Office Maintenance', 2.9]], { sal: 70 }, [[2, .66], [1, .24], [3, .1]], 'Service Receipts'),
  I('transport', 'Transport / Lorry / Travels', 'S', /transport|lorry|logistic|travels|cargo|carrier|tours|cab\b|taxi|earth ?mover/i, 0, [0, 0], 9.5, 0, 32, 0, [], [['Diesel & Fuel', 88, 'fuelOp'], ['Driver Batta & Trip Expenses', 22], ['Tyres, Spares & Vehicle Repairs', 19], ['Toll, Permit & RTO Taxes', 9.5], ['Vehicle Insurance', 6.2]], { sal: 24, elec: 1 }, [[4, .9], [1, .04], [2, .06]], 'Freight / Hire Charges Received'),
  I('contractor', 'Civil / Electrical Contractor', 'M', /contract|construct|builder|infra|civil|developers|projects/i, 16, [10, 22], 6.8, 28, 46, 40, [['Labour Charges', 14.5], ['Site Expenses', 1.8], ['Machinery Hire Charges', 2.6]], [['Tender & Registration Fees', 0.9], ['Site Transport', 3.4], ['Labour Welfare & Cess', 1.3]], { sal: 26 }, [[0, .5], [3, .34], [2, .08], [1, .08]]),
  I('pg', 'PG / Hostel / Lodging', 'S', /\bpg\b|hostel|paying guest|lodge|lodging|residency|service apartment|stay/i, 0, [0, 0], 24, 0, 3, 0, [], [['Groceries, Vegetables & Provisions', 44], ['Cooking Gas', 7.5], ['Housekeeping & Laundry', 9.6], ['Water & Tanker Charges', 5.4], ['Building Maintenance', 6.8]], { sal: 22, elec: 13 }, [[1, .7], [0, .16], [2, .06], [3, .08]], 'Accommodation & Mess Receipts'),
  I('rwa', 'RWA / Apartment Owners Association', 'A', /association|owners|welfare|rwa|apartment|society|sangha|residents/i, 0, [0, 0], 6, 0, 22, 0, [], [['Security Service Charges', 38], ['Housekeeping Charges', 21], ['Lift & Generator AMC', 9.4], ['Water & Tanker Charges', 11.6], ['Garden & Common Area Upkeep', 4.3], ['Diesel for DG Set', 5.2]], { sal: 9, elec: 24 }, [[0, .6], [1, .28], [2, .12]], 'Maintenance Collections from Members'),
  I('trust', 'Trust / Club / Educational Institution', 'A', /trust|club|foundation|school|vidya|education|temple|samithi|charit/i, 0, [0, 0], 8, 0, 8, 0, [], [['Programme & Activity Expenses', 34], ['Building Maintenance', 8.2], ['Honorarium', 7.4], ['Donations & Charity', 5.5]], { sal: 40 }, [[5, .5], [1, .3], [2, .2]], 'Subscriptions, Fees & Donations Received'),
  I('garage', 'Auto Garage & Spares', 'H', /garage|auto|motors|spares|service (centre|station)|tyres?|car care|wheel/i, 21, [14, 30], 9, 40, 14, 30, [['Freight & Cartage Inward', 0.5]], [['Workshop Consumables & Lubricants', 5.6], ['Tools & Equipment Maintenance', 2.8], ['Outside Job Work', 4.4]], { sal: 40 }, [[0, .5], [1, .2], [2, .08], [3, .22]]),
  I('jewellery', 'Jewellery & Bullion', 'T', /jewel|gold|bullion|silver|bangle|diamond/i, 7.5, [4, 12], 3.1, 96, 4, 10, [['Making & Wastage Charges', 1.6]], [['Hallmarking & Assaying Charges', 0.9], ['Security Service', 3.4], ['Locker & Vault Charges', 0.8], ['Showroom Maintenance', 2.6]], { sal: 34, ins: 5 }, [[1, .62], [2, .14], [3, .24]]),
  I('mobile', 'Mobiles, Computers & Accessories', 'T', /mobile|computer|laptop|telecom|cellular|gadget/i, 8.5, [5, 13], 3.2, 32, 10, 20, [['Freight & Courier Inward', 0.35]], [['Showroom Maintenance', 2.1], ['Finance Scheme Subvention', 2.4], ['Service & Repair Outsourcing', 1.8]], { sal: 40 }, [[1, .5], [2, .26], [3, .24]]),
  I('steel', 'Steel, Cement & Building Materials Trader', 'T', /steel|cement|iron|tmt|pipes?|sand|jelly|aggregate/i, 6.5, [3.5, 10], 2.6, 30, 34, 26, [['Freight, Loading & Unloading', 1.2]], [['Weighbridge Charges', 0.9], ['Delivery Vehicle Running', 6.4], ['Commission & Brokerage', 2.6]], { sal: 30 }, [[3, .5], [1, .28], [2, .1], [0, .12]]),
  I('printing', 'Printing Press & Flex / Offset', 'M', /print|flex|offset|digital press|xerox|graphics|signage/i, 28, [20, 38], 9.4, 22, 34, 30, [['Power & Electricity', 2.8], ['Ink, Plates & Consumables', 4.6], ['Binding & Finishing Labour', 3.4]], [['Machinery AMC & Repairs', 5.2], ['Design & DTP Charges', 2.3]], { sal: 34 }, [[0, .7], [2, .14], [1, .08], [3, .08]]),
  I('agri', 'Fertilisers, Seeds & Agri Inputs', 'T', /fertili|seed|pesticide|agri|krishi|nursery|feeds?/i, 8.5, [5, 12], 3.4, 50, 38, 34, [['Freight, Hamali & Cartage', 0.9]], [['Licence & Renewal Fees', 0.8], ['Godown Rent & Upkeep', 3.2], ['Field Promotion Expenses', 2.4]], {}, [[1, .46], [2, .12], [3, .42]]),
  I('battery', 'Batteries, Tyres & Lubricants Dealer', 'T', /batter|inverter|ups\b|lubric|solar/i, 13, [8, 19], 4.5, 44, 22, 32, [['Freight & Cartage Inward', 0.6]], [['Installation & Service Charges', 3.2], ['Warranty Replacement Costs', 2.1], ['Shop Maintenance', 1.7]], {}, [[1, .4], [2, .14], [3, .46]]),
  I('dairy', 'Dairy, Poultry & Livestock Farming', 'M', /dairy|diary farm|milk|poultry|hatcher|\begg|(fish|pig|goat|sheep|duck|prawn|cattle|murrah|livestock|animal) ?(farm|rear)|fisher|piggery|goatery|aqua ?cultur|biofloc|bee ?keeping|apiar|sericultur/i, 14, [9, 20], 4.8, 9, 8, 15, [['Feed & Fodder Handling', 1.2], ['Chilling & Power Charges', 2.2], ['Farm Labour', 3.4]], [['Veterinary & Medicines', 3.6], ['Collection & Delivery Transport', 6.2], ['Cans & Crates Replacement', 1.4]], { sal: 26, elec: 3 }, [[0, .5], [5, .2], [3, .26], [2, .04]]),
  I('salon', 'Salon, Spa & Fitness', 'S', /salon|saloon|spa\b|beauty|parlou?r|gym|fitness|yoga/i, 0, [0, 0], 22, 0, 2, 0, [], [['Cosmetics & Consumables', 16.5], ['Laundry & Housekeeping', 4.2], ['Equipment Maintenance', 3.6], ['Advertisement & Promotions', 5.4]], { sal: 46, elec: 9 }, [[1, .56], [0, .34], [2, .1]], 'Service Receipts'),
  I('cultivation', 'Agriculture, Horticulture & Plantation', 'M', /cultivat|farming|\bfarms?\b|plantation|horticult|floricult|greenhouse|poly ?house|orchard|mushroom|tissue culture|vermicompost|sericult/i, 38, [25, 50], 12, 20, 10, 15, [['Farm Labour', 9], ['Irrigation, Power & Fuel', 2.5], ['Land Preparation & Harvesting', 3]], [['Farm Equipment Maintenance', 3.5], ['Transport to Market', 4.5], ['Market Fee & Commission', 2]], { sal: 20 }, [[0, .5], [5, .3], [3, .2]]),
  I('mfg', 'Manufacturing (General)', 'M', /a^/, 24, [16, 34], 7.4, 30, 35, 30, [['Production Labour & Job Work', 6], ['Consumables & Stores', 2]], [['Machinery Repairs & Maintenance', 4.2], ['Packing & Forwarding', 2.6], ['Transport Outward', 3]], { sal: 30 }, [[0, .7], [1, .08], [2, .06], [3, .16]]),
  I('trade', 'Trading (General)', 'T', /a^/, 12, [7, 18], 4.2, 40, 15, 28, [['Freight & Cartage Inward', 0.7]], [['Shop Maintenance', 1.9], ['Packing & Delivery Expenses', 2.4], ['Sales Promotion', 1.8]], { sal: 36 }, [[1, .5], [2, .14], [3, .36]]),
  I('service', 'Services (General)', 'S', /a^/, 0, [0, 0], 22, 0, 20, 0, [], [['Service Consumables & Materials', 8], ['Outsourced & Sub-contract Charges', 9], ['Advertisement & Business Promotion', 4], ['Office & Premises Maintenance', 3]], { sal: 45 }, [[1, .45], [2, .35], [3, .2]], 'Service Receipts')
];
const GENERIC = { T: 'trade', M: 'mfg', H: 'garage', S: 'service', A: 'rwa' };
/* nature read from the words of the activity when no line of business is recognised: a maker, a seller or a service */
function guessNat(txt) { txt = String(txt || ''); if (/advertis|travel|recruit|placement|manpower|event manage|consultan/i.test(txt)) return 'S'; if (/manufactur|\bmfg\b|making\b|processing|\bplant\b|\bmills?\b|\bunit\b|industr|factory|production|extraction|blending|recycling|\bworks\b/i.test(txt)) return 'M'; if (/\b(shop|stores?|showroom|trading|traders?|dealers?|distribut\w*|wholesale\w*|retail\w*|stall|mart|sales|e-?commerce|online supermarket|enterprises|agenc\w*)\b/i.test(txt)) return 'T'; if (/service|consultan|institute|training|coaching|classes|cent(er|re)\b|studio|rental|rent out|\bhire\b|repair|management|marketing|development|laundry|cleaning|event|recruit|\bbpo\b|tuition|academy|tourism|resort|cottage|warehouse|godown|sports|teaching|school|design|plumbing|alignment|franchis|television|\batm\b/i.test(txt)) return 'S'; return null; }

/* ---------- detection ---------- */
function statusOf(c) {
  if (c.statusOv) return c.statusOv;
  const pan = (c.pan || (c.gstin || '').slice(2, 12) || '').toUpperCase(), ch = pan[3];
  if (ch === 'F') return 'partnership';
  if ('ATBJ'.includes(ch || '~')) return 'aop';
  if (/\bllp\b|& co\b|& sons|brothers|\bbros\b|partners/i.test(c.name || '')) return 'partnership';
  if (/association|trust|society|sangha|club|samithi|welfare/i.test(c.name || '')) return 'aop';
  if (c.mode === 'manual' && c.base && c.base.partners && c.base.partners.length > 1) return 'partnership';
  if (c.synth && c.synth.partners && c.synth.partners.length > 1 && c.statusHint === 'partnership') return 'partnership';
  return c.statusHint || 'proprietorship';
}
function statusWhy(c) {
  if (c.statusOv) return 'manual override';
  const pan = (c.pan || (c.gstin || '').slice(2, 12) || '').toUpperCase();
  if (pan.length >= 4 && 'FATBJPH'.includes(pan[3])) return 'PAN 4th character "' + pan[3] + '"';
  return 'entity name / data structure';
}
function getInd(c) {
  if (c.indOv) return INDUSTRIES.find(i => i.id === c.indOv);
  const txt = (c.name || '') + ' ' + (c.activity || '');
  const st = statusOf(c);
  const fit = t => INDUSTRIES.find(i => i.re.test(t) && (st === 'aop' ? i.nat === 'A' : i.nat !== 'A' || !c.activity)); let hit = (c.indAct && c.activity && fit(c.activity)) || fit(txt); /* what the business does comes first; its name is read only when the activity says nothing. A client saved before 3 Jan 2027 has no indAct: it keeps the trade it had until its name or activity is edited */ const gA = guessNat(c.activity);
  /* a general word (industries, enterprises, stores, agency) does not outweigh what the activity itself says */
  if (hit && st !== 'aop' && c.activity && ((hit.id === 'fabrication' && !/fabricat|welding|steel works|engineer/i.test(txt)) || (hit.id === 'kirana' && /advertis|travel|recruit|placement|manpower|event|insurance|consult/i.test(c.activity)))) hit = gA ? INDUSTRIES.find(i => i.id === GENERIC[/advertis|travel|recruit|placement|manpower|event|insurance|consult/i.test(c.activity) ? 'S' : gA]) : c.indAct ? null : hit;
  /* the words of the activity decide between making and selling: "readymade shirt manufacturing" is not a cloth shop, "palm oil trading" is not an oil mill */
  if (hit && st !== 'aop') { const a = c.activity || ''; if (hit.nat === 'T' && /manufactur|\bmfg\b|factory/i.test(a)) hit = INDUSTRIES.find(i => i.nat === 'M' && i.re.test(txt)) || INDUSTRIES.find(i => i.id === 'mfg'); else if (hit.nat === 'M' && /\b(trading|traders?|dealers?|distribut\w*|wholesale\w*)\b/i.test(a) && !/manufactur/i.test(a)) hit = INDUSTRIES.find(i => (i.nat === 'T') && i.re.test(txt)) || INDUSTRIES.find(i => i.id === 'trade'); }
  if (hit) return hit;
  return INDUSTRIES.find(i => i.id === GENERIC[st === 'aop' ? 'A' : rawNature(c) || guessNat(c.activity) || 'T']);
}
function rawNature(c) { // structural signals from the books themselves
  if (c.mode !== 'manual' || !c.base) return null;
  const L = c.base.lines, S = s => sum(L.filter(l => l.sec === s).map(l => l.amt));
  const stock = S('purchases') + S('openStock') + S('closeStock'), sales = S('sales'), svc = sum(L.filter(l => l.sec === 'income' && !/interest|discount|round/i.test(l.label)).map(l => l.amt));
  if (!stock) return 'S';
  if (svc > 0.25 * (sales + svc)) return 'H';
  if (L.some(l => l.sec === 'direct' && /power|labour|job ?work|raw material|consumable|fuel|factory/i.test(l.label))) return 'M';
  return 'T';
}
/* an association keeps an Income & Expenditure Account: it has a surplus or a deficit, not a net profit or loss */
/* rounding goes by the nature of the item: an estimate is kept in tens; a tax or statutory due is worked on a base at a rate and is carried to the rupee (like depreciation and loans) */
const EXACT_RE = /\b(gst|igst|cgst|sgst|tds|tcs|vat|duty|duties|cess|epf|pf|esi|provident fund|income.?tax|provision for tax|advance tax)\b|electronic (cash|credit) ledger|input tax credit/i;
function exactItem(l) { return /^(gstPay|tdsPay|taxProv|itcUn|tds|ecl|ecrl)$/.test(l.key || '') || EXACT_RE.test(l.label || ''); }
function ieWord(s, c) { c = c || (typeof C === 'function' ? C() : null); if (!c || typeof s !== 'string' || natureOf(c) !== 'A') return s; return s.replace(/Net Profit|Net profit/g, 'Surplus').replace(/net profit/g, 'surplus').replace(/Net Loss|Net loss/g, 'Deficit').replace(/net loss/g, 'deficit'); }
function natureOf(c) {
  if (c.natureOv) return c.natureOv;
  if (statusOf(c) === 'aop') return 'A';
  const raw = rawNature(c), ind = c.indOv || c.activity ? getInd(c) : INDUSTRIES.find(i => i.re.test((c.name || '') + ' ' + (c.activity || '')));
  if (raw && ind) { if (raw === 'S') return ind.nat === 'A' ? 'A' : 'S'; if (raw === 'H') return 'H'; return ind.nat === 'M' ? 'M' : raw; }
  return raw || (ind ? ind.nat : 'T');
}
function natureWhy(c) {
  if (c.natureOv) return 'manual override';
  if (statusOf(c) === 'aop') return 'legal status is Association / AOP / Trust';
  const raw = rawNature(c), ind = getInd(c);
  return (raw ? ({ S: 'no stock or purchases in books', H: 'both sales and service receipts in books', M: 'stock plus factory-type direct expenses', T: 'stock and purchases present' })[raw] + '; ' : '') + 'vertical matched: ' + ind.n;
}
const isIE = c => { const n = natureOf(c); return n === 'S' || n === 'A'; };
// presentation format of the operating statement: automatic from the business nature unless the user picks one
const FORMATS = { tpl: 'Trading and Profit & Loss Account', mtpl: 'Manufacturing, Trading and Profit & Loss Account', pl: 'Profit & Loss Account', ie: 'Income & Expenditure Account', se: 'Statement of Profit (Single Entry)' };
function fmtOf(c) { if (FORMATS[c.fmtOv]) return c.fmtOv; const n = natureOf(c); return n === 'S' || n === 'A' ? 'ie' : n === 'M' ? 'mtpl' : 'tpl'; }
const oneBlock = c => { const f = fmtOf(c); return f === 'pl' || f === 'ie' || f === 'se'; };
function stmtTitle(c, y) { return (y && y.kind !== 'Actual' ? y.kind + ' ' : '') + FORMATS[fmtOf(c)]; }

/* ---------- fixed assets, loans, Sec 40(b) ---------- */
function faCalc(fa) {
  const rows = (fa || []).map(b => {
    const o = +b.open || 0, a1 = +b.add1 || 0, a2 = +b.add2 || 0, d = +b.del || 0, rate = +b.rate || 0;
    const gross = o + a1 + a2 - d; let full = o + a1 - d, half = a2;
    if (full < 0) { half = Math.max(0, half + full); full = 0; }
    let dep = !blank(b.manualDep) ? +b.manualDep : R(full * rate / 100 + half * rate / 200);
    dep = Math.max(0, Math.min(dep, Math.max(0, gross)));
    return Object.assign({}, b, { open: o, add1: a1, add2: a2, del: d, rate, gross, dep, close: gross - dep });
  });
  return { rows, dep: sum(rows.map(r => r.dep)), net: sum(rows.map(r => r.close)), gross: sum(rows.map(r => r.gross)) };
}
function loanSched(l, nY) {
  const Y = []; for (let i = 0; i < nY; i++) Y.push({ open: 0, int: 0, prin: 0, close: 0, disb: 0, sub: 0 }); /* sub: the part of prin met by setting off the subsidy deposit */
  const rows = [], g0 = (+l.fromYear || 0) * 12 + (+l.startMonth || 0), r = (+l.rate || 0) / 1200, amt = R(l.amount); let bal = amt;
  if (l.kind === 'OD') {
    for (let y = 0; y < nY; y++) { const m = (y + 1) * 12 - Math.max(g0, y * 12); if (m > 0) Y[y].int = R(amt * (+l.rate || 0) / 100 * Math.min(12, m) / 12); }
  } else {
    const n = Math.max(0, +l.months || 0), mor = Math.max(0, +l.morat || 0);
    const emi = n ? R(r ? amt * r / (1 - Math.pow(1 + r, -n)) : amt / n) : 0;
    const sub = Math.min(amt, +l.subsidy || 0); // PMEGP-style back-ended subsidy: no interest on that part for 36 months, then adjusted against the loan
    for (let i = 0; i < mor + n && (bal > 0 || i < mor); i++) {
      const g = g0 + i, open = bal, pre = sub && i === 36 ? Math.min(bal, sub) : 0, int = R(Math.max(0, bal - pre - (i < 36 ? sub : 0)) * r);
      const prin = pre + (i < mor ? 0 : (i === mor + n - 1 ? bal - pre : Math.max(0, Math.min(bal - pre, emi - int))));
      bal -= prin; rows.push({ g, n: i + 1, open, int, prin, emi: int + prin - pre, sub: pre, close: bal });
      const y = Math.floor(g / 12); if (y < nY) { Y[y].int += int; Y[y].prin += prin; Y[y].sub += pre; }
    }
  }
  let b = 0;
  for (let y = 0; y < nY; y++) { Y[y].open = b; if (g0 >= y * 12 && g0 < (y + 1) * 12) Y[y].disb = amt; Y[y].close = Y[y].open + Y[y].disb - Y[y].prin; b = Y[y].close; }
  return { Y, rows };
}
/* the limits on partners' remuneration and interest: Sec 40(b) of the Income-tax Act 1961 up to 2025-26, Sec 35(e) of the Income-tax Act 2025 from 2026-27 (incometaxindia.gov.in) */
const SEC40 = c => parseInt(c.fy, 10) >= 2026 ? 'Sec 35(e) of the Income-tax Act 2025 (Sec 40(b) of the 1961 Act)' : 'Sec 40(b) of the Income-tax Act 1961';
function rem40b(bookProfit, newSlab) {
  const first = newSlab ? 600000 : 300000, min = newSlab ? 300000 : 150000;
  if (bookProfit <= 0) return min;
  return R(Math.max(min, Math.min(bookProfit, first) * 0.9) + Math.max(0, bookProfit - first) * 0.6);
}

// scheme-driven automatic lines for year k: subsidy lock-in deposit + reserve, guarantee fee
function schemeLines(c, k, sch) {
  const lines = []; let capAdd = 0, fee = 0;
  (sch || c.loans.map(l => ({ l, s: loanSched(l, k + 1) }))).forEach(({ l, s }) => {
    const y0 = +l.fromYear || 0, sub = Math.min(+l.amount || 0, +l.subsidy || 0), yy = s.Y[k]; if (k < y0 || !yy) return;
    if (sub > 0 && l.kind !== 'OD') { const adjY = Math.floor((y0 * 12 + (+l.startMonth || 0) + 36) / 12);
      if (k < adjY) { lines.push({ id: 'subTDR:' + l.id, key: 'subTDR', sec: 'invest', label: 'Subsidy held in Term Deposit (3-year lock-in)', amt: sub, src: 'linked', auto: 1 }); lines.push({ id: 'subRes:' + l.id, key: 'subRes', sec: 'unsecured', label: 'Margin Money Subsidy (pending adjustment)', amt: sub, src: 'linked', auto: 1 }); }
      else if (k === adjY) capAdd += sub; }
    if (+l.cgFee > 0) { const base = yy.open + yy.disb; if (base > 0) { const v = R(base * l.cgFee / 100); fee += v; lines.push({ id: 'cg:' + l.id, key: 'cgFee', sec: 'indirect', label: 'Credit Guarantee Fee (CGTMSE)', amt: v, src: 'linked', auto: 1 }); } }
  });
  return { lines, capAdd, fee };
}

/* ---------- statement computation for one resolved year ---------- */
function compute(y, c) {
  const S = s => sum(y.lines.filter(l => l.sec === s).map(l => l.amt));
  const fa = faCalc(y.fa), dep = fa.dep;
  const o = { fa, dep, sales: S('sales'), openStock: S('openStock'), purchases: S('purchases'), direct: S('direct'), closeStock: S('closeStock'), income: S('income'), indirect: S('indirect'),
    secured: S('secured'), unsecured: S('unsecured'), curLiab: S('curLiab'), invest: S('invest'), loansAdv: S('loansAdv'), debtors: S('debtors'), cash: S('cash'), bank: S('bank') };
  o.creditors = sum(y.lines.filter(l => l.sec === 'curLiab' && l.key === 'creditors').map(l => l.amt));
  o.gp = r2(o.sales + o.closeStock - o.openStock - o.purchases - o.direct);
  o.npBefore = r2(o.gp + o.income - o.indirect - dep);
  const st = statusOf(c), ps = st === 'partnership' ? (y.partners || []) : [];
  o.partners = ps.map(p => Object.assign({}, p, { fixed: +p.fixed || 0, curOpen: +p.curOpen || 0, add: +p.add || 0, draw: +p.draw || 0, rem: +p.rem || 0, ratio: +p.ratio || 0, intRate: blank(p.intRate) ? 0 : +p.intRate, int: R((+p.fixed || 0) * (blank(p.intRate) ? 0 : +p.intRate) / 100) }));
  o.totInt = sum(o.partners.map(p => p.int)); o.totRem = sum(o.partners.map(p => p.rem));
  o.np = r2(o.npBefore - o.totInt - o.totRem);
  const tr = sum(o.partners.map(p => p.ratio)) || 1; let acc = 0;
  o.partners.forEach((p, i) => { p.share = i === o.partners.length - 1 ? r2(o.np - acc) : r2(o.np * p.ratio / tr); acc = r2(acc + p.share); p.curClose = r2(p.curOpen + p.add + p.int + p.rem + p.share - p.draw); });
  const cap = y.cap || {};
  o.capOpen = ps.length ? sum(o.partners.map(p => p.fixed + p.curOpen)) : +cap.open || 0;
  o.capAdd = ps.length ? sum(o.partners.map(p => p.add)) : +cap.add || 0;
  o.draw = ps.length ? sum(o.partners.map(p => p.draw)) : +cap.draw || 0;
  o.capClose = ps.length ? sum(o.partners.map(p => p.fixed + p.curClose)) : r2(o.capOpen + o.np + o.capAdd - o.draw);
  o.capitalTotal = o.capClose;
  o.liab = r2(o.capitalTotal + o.secured + o.unsecured + o.curLiab);
  o.assets = r2(fa.net + o.invest + o.loansAdv + o.debtors + o.closeStock + o.cash + o.bank);
  o.diff = r2(o.liab - o.assets);
  o.allowInt = sum(o.partners.map(p => R(p.fixed * Math.min(p.intRate, 12) / 100)));
  o.bookProfit = r2(o.npBefore - o.allowInt);
  o.maxRem = ps.length ? rem40b(o.bookProfit, parseInt(c.fy, 10) + (y.idx || 0) >= 2024) : 0;
  o.revenue = o.sales + sum(y.lines.filter(l => l.sec === 'income' && /^svc/.test(l.key || '')).map(l => l.amt));
  if (!o.revenue) o.revenue = o.sales || o.income;
  return o;
}

/* ---------- minimal-input synthesis ---------- */
function splitFA(total, ind) {
  total = R(total); if (!total) return [];
  let acc = 0; const mix = ind.fa || [[0, 1]];
  return mix.map(([bi, sh], i) => { const v = i === mix.length - 1 ? total - acc : Math.round(total * sh / 100) * 100; acc += v; return { name: DEP_BLOCKS[bi][0], rate: DEP_BLOCKS[bi][1], open: v, add1: 0, add2: 0, del: 0 }; }).filter(b => b.open);
}
/* ---------- randomizer: only the heads the user ticked, spread at random to land on the target net profit ---------- */
const RZ_EXP = [['Rent', 9], ['Bank Charges', 0.8], ['Accounting Charges', 1.5], ['Audit Fees', 1.5], ['Advertisement & Sales Promotion', 2.5], ['Commission & Brokerage', 2], ['Professional & Legal Charges', 1.6], ['Office Expenses', 2], ['Postage & Courier', 0.8], ['Vehicle Fuel & Maintenance', 3], ['Freight & Cartage Outward', 2.5], ['Packing Expenses', 1.5], ['Security Charges', 1.5], ['Water Charges', 0.6], ['Computer & Software Maintenance', 1], ['Business Promotion', 1.5], ['Discount Allowed', 1.2], ['Subscription & Membership', 0.5], ['Pooja & Festival Expenses', 0.6], ['Consumables', 2.5], ['Machinery Maintenance', 2], ['Transportation Charges', 2.5], ['Bonus to Staff', 1.5], ['Distribution Expenses', 1.5], ['Supervision Charges', 1.2], ['Consultation Charges', 1], ['Vehicle Insurance', 0.8]];
const RZ_DIR = [['Freight & Cartage Inward', 0.55], ['Loading & Unloading Charges', 0.3], ['Wages', 2.2], ['Coolie & Cartage', 0.25], ['Job Work Charges', 1.5], ['Labour Charges', 3]];
const RZ_INC = ['Interest Received', 'Discount Received', 'Commission Received', 'Miscellaneous Income', 'Rent Received'];
/* ---------- expense heads suggested from the nature of business ----------
   Three sources, in this order: what this office usually ticks for similar businesses (learned on this computer),
   heads commonly seen for that kind of business, and the industry profile. Only generic head names; nothing is ticked automatically. */
const PRACTICE_EXP = ['Accounting Charges', 'Bank Charges', 'Pooja & Festival Expenses', 'Rent'];
/* ---------- teaching the word helper the language of small businesses ----------
   Out of the box it reads "centering materials hire" or "building materials retail" as something being done (a verb ending in -ing).
   These lists tell it which trade words are things and which are activities; the user can correct any wording, and that is remembered on this computer. */
const TRADE_NOUNS = ['centering', 'shuttering', 'scaffolding', 'building materials', 'building material', 'packaging materials', 'packing materials', 'printing press', 'roofing', 'flooring', 'clothing', 'furnishing', 'furnishings', 'bedding', 'fencing', 'lighting', 'wiring materials', 'paints', 'hire', 'kirana', 'provisions', 'hardware', 'sanitaryware', 'textiles', 'readymade garments', 'footwear', 'jewellery', 'stationery', 'electricals', 'electronics', 'spare parts', 'fertilisers', 'pesticides', 'tiles', 'granite', 'plywood', 'timber', 'medicines', 'dairy', 'poultry', 'bakery', 'condiments', 'flour mill', 'rice mill', 'oil mill', 'saw mill', 'dal mill', 'tent house', 'shamiana', 'borewell', 'earth movers', 'travels', 'traders', 'enterprises', 'stores', 'works', 'engineering works', 'welding works', 'concrete blocks', 'cement blocks', 'solid blocks', 'hollow blocks', 'interlocking blocks', 'paving blocks', 'pavers', 'bricks', 'fly ash bricks', 'ready mix concrete', 'precast products', 'cement', 'steel', 'sand', 'jelly', 'aggregates', 'stone crusher', 'batching plant', 'glass', 'aluminium', 'pipes', 'pumps', 'motors', 'machinery', 'tools', 'bearings', 'tyres', 'batteries', 'lubricants', 'automobiles', 'two wheelers', 'mobile phones', 'computers', 'furniture', 'mattresses', 'utensils', 'plastics', 'chemicals', 'paper', 'cartons', 'garments', 'sarees', 'silk', 'yarn', 'fabrics', 'leather goods', 'cosmetics', 'toys', 'gifts', 'flowers', 'fruits', 'vegetables', 'groceries', 'grains', 'pulses', 'spices', 'edible oil', 'sweets', 'snacks', 'beverages', 'milk', 'eggs', 'meat', 'fish', 'seeds', 'cattle feed', 'poultry feed', 'agarbathi', 'pharmacy', 'medical shop', 'clinic', 'nursing home', 'diagnostic centre', 'laboratory', 'salon', 'beauty parlour', 'gym', 'hotel', 'restaurant', 'canteen', 'mess', 'lodge', 'petrol bunk', 'garage', 'service station', 'workshop', 'studio', 'photo studio', 'xerox', 'cyber centre', 'tuition centre', 'play school', 'nursery', 'laundry', 'dry cleaners', 'courier', 'transport', 'logistics', 'cold storage', 'godown', 'warehouse', 'real estate', 'civil works', 'interiors', 'electrical works', 'plumbing works', 'fabrication works', 'power loom', 'handloom', 'job work'];
const TRADE_ACTS = ['trading', 'retailing', 'wholesaling', 'manufacturing', 'tailoring', 'stitching', 'weaving', 'dyeing', 'catering', 'farming', 'printing', 'binding', 'processing', 'contracting', 'transporting', 'fabricating', 'welding', 'repairing', 'servicing', 'coaching', 'consulting', 'designing', 'milling', 'baking', 'polishing', 'painting', 'crushing', 'moulding', 'casting', 'machining', 'assembling', 'packing', 'bottling', 'distributing', 'supplying', 'exporting', 'importing', 'renting', 'leasing', 'letting', 'plying', 'drilling', 'plumbing', 'carpentry', 'embroidery', 'knitting', 'spinning', 'grinding', 'roasting', 'rearing', 'breeding', 'cultivating', 'training', 'teaching', 'broking', 'recycling', 'laminating', 'engraving', 'plating', 'tinkering', 'vulcanising'];
/* compromise (lib/compromise.min.js, MIT licence) reads the words of an activity: whether each is an action or a thing, and its root. Every answer is kept, so a phrase is read once. Trade words of our own come first. */
(function teachWords() { try { if (typeof nlp !== 'function') return; const w = {}; TRADE_NOUNS.forEach(x => { w[x] = 'Noun'; }); TRADE_ACTS.forEach(x => { w[x] = 'Gerund'; }); nlp.addWords(w); } catch (e) { } })();
const WORDS = (() => { const memo = new Map();
  const read = t => { t = String(t || ''); if (memo.has(t)) return memo.get(t); let r = null; try { if (typeof nlp === 'function') { const d = nlp(t); d.compute('root'); const tm = [].concat.apply([], d.json().map(s => s.terms || [])); r = { w: tm.map(x => x.text), pos: tm.map(x => { const g = x.tags || []; return g.includes('Gerund') || g.includes('Verb') ? 'VERB' : g.includes('Noun') ? 'NOUN' : 'X'; }), lemma: tm.map(x => x.root || x.normal || x.text) }; } } catch (e) { r = null; }
    if (r) r.w.forEach((w, i) => { const lw = w.toLowerCase(); if (TRADE_NOUNS.includes(lw)) r.pos[i] = 'NOUN'; else if (TRADE_ACTS.includes(lw)) r.pos[i] = 'VERB'; }); if (memo.size > 500) memo.clear(); memo.set(t, r); return r; };
  return { read }; })();
// root words of a description, so that "retailers of paints", "paint retailing" and "paint retail" are read as the same business
function actRoots(t) { const r = WORDS.read(t); return r ? r.lemma.join(' ').toLowerCase() : String(t || '').toLowerCase(); }
// what the user taught: wording of an activity ('act' = something done, 'biz' = a kind of business), kept on this computer
function teachGet() { try { return JSON.parse(localStorage.getItem('finsuite.words') || '{}') || {}; } catch (e) { return {}; } }
function teachSet(phrase, kind) { const T = teachGet(), k = String(phrase || '').trim().toLowerCase(); if (!k) return; T[k] = kind; try { localStorage.setItem('finsuite.words', JSON.stringify(T)); } catch (e) { } }
const NAT_SUG = [
  [/tailor|boutique|garment|stitch|embroid/i, ['Consumables', 'Machinery Maintenance'], []],
  [/contract|civil|plumb|interior|fabricat|painting work|electrical work/i, ['Consumables', 'Transportation Charges', 'Vehicle Fuel & Maintenance', 'Bonus to Staff'], ['Labour Charges', 'Wages']],
  [/hire|rental|centering|shutter|scaffold|equipment/i, ['Distribution Expenses', 'Supervision Charges', 'Transportation Charges', 'Vehicle Fuel & Maintenance'], []],
  [/labour|manpower|job ?work/i, ['Consultation Charges', 'Transportation Charges', 'Vehicle Insurance', 'Vehicle Fuel & Maintenance'], ['Labour Charges']],
  [/real estate|broker|commission|property|consultan|agency/i, ['Advertisement & Sales Promotion', 'Commission & Brokerage', 'Business Promotion', 'Office Expenses', 'Water Charges'], []],
  [/retail|wholesale|trad|store|shop|dealer|mart|hardware|kirana|provision|medical|pharma|textile|electronic/i, ['Packing Expenses', 'Freight & Cartage Outward', 'Discount Allowed'], ['Freight & Cartage Inward', 'Loading & Unloading Charges']],
  [/manufactur|mill|factory|industr|press|bakery|process/i, ['Vehicle Fuel & Maintenance', 'Packing Expenses', 'Freight & Cartage Outward', 'Machinery Maintenance'], ['Wages', 'Freight & Cartage Inward', 'Job Work Charges']],
  [/transport|lorry|logistic|travel|taxi|cab/i, ['Vehicle Fuel & Maintenance', 'Vehicle Insurance'], []],
  [/hotel|restaurant|cater|canteen|cafe|mess/i, ['Consumables', 'Water Charges', 'Advertisement & Sales Promotion'], ['Wages']],
  [/doctor|clinic|hospital|advocate|architect|engineer|professional|software|design|coaching|tuition/i, ['Professional & Legal Charges', 'Computer & Software Maintenance', 'Subscription & Membership'], []]
];
const actWords = c => ((c.activity || '') + ' ' + ((getInd(c) || {}).n || '') + ' ' + actRoots(c.activity)).toLowerCase().split(/[^a-z]+/).filter((w, i, a) => w.length > 3 && !/^(with|from|other|general|services?|business|shop|works?|unit)$/.test(w) && a.indexOf(w) === i);
/* heads ticked are kept in finsuite.learn (word -> object of heads), narration words in finsuite.learnBank (word -> category). Both were once in finsuite.learn: what is found there of the other kind is read, and moved the next time something is learnt */
function learnRead(bank) { const rd = k => { try { const o = JSON.parse(localStorage.getItem(k) || '{}'); return o && typeof o === 'object' ? o : {}; } catch (e) { return {}; } }, a = rd('finsuite.learn'), b = rd('finsuite.learnBank'), out = {}; Object.keys(a).forEach(w => { if (bank ? typeof a[w] === 'string' : a[w] && typeof a[w] === 'object') out[w] = a[w]; }); return bank ? Object.assign(out, b) : out; }
function learnSave(heads, words) { try { localStorage.setItem('finsuite.learnBank', JSON.stringify(words)); localStorage.setItem('finsuite.learn', JSON.stringify(heads)); } catch (e) { } }
const learnGet = () => learnRead(false);
// remembers, word by word of the activity, which heads were ticked (+1) or unticked (-1)
function learnHead(c, sec, label, d) { const L = learnGet(), k = sec + '|' + label; actWords(c).forEach(w => { const o = L[w] = L[w] || {}; o[k] = Math.max(-5, Math.min(50, (o[k] || 0) + d)); if (!o[k]) delete o[k]; }); learnSave(L, learnRead(true)); }
function rzSuggest(c) {
  const rz = (c.synth && c.synth.rz) || {}, has = { exp: rz.exp || [], dir: rz.dir || [] }, txt = (c.name || '') + ' ' + (c.activity || '') + ' ' + actRoots((c.name || '') + ' ' + (c.activity || '')), ie = natureOf(c) === 'S' || natureOf(c) === 'A', L = learnGet(), words = actWords(c), out = [], seen = {};
  const push = (sec, label, why) => { const k = sec + '|' + label.toLowerCase(); if (seen[k] || (sec === 'dir' && ie) || has[sec].some(x => x.toLowerCase() === label.toLowerCase()) || headLacks(c, sec, label)) return; /* a head with nothing behind it is not suggested */ seen[k] = 1; out.push({ sec, label, why }); };
  const sc = {}; words.forEach(w => Object.keys(L[w] || {}).forEach(k => { sc[k] = (sc[k] || 0) + L[w][k]; }));
  Object.keys(sc).filter(k => sc[k] > 0).sort((a, b) => sc[b] - sc[a]).slice(0, 12).forEach(k => { const i = k.indexOf('|'); push(k.slice(0, i), k.slice(i + 1), 'your earlier choice for similar businesses'); });
  const down = k => (sc[k] || 0) < 0; // a head unticked before for this kind of business is not pushed again
  NAT_SUG.forEach(([re, ex, dir]) => { if (!re.test(txt)) return; ex.forEach(l => { if (!down('exp|' + l)) push('exp', l, 'usual for this nature of business'); }); dir.forEach(l => { if (!down('dir|' + l)) push('dir', l, 'usual for this nature of business'); }); });
  PRACTICE_EXP.forEach(l => { if (!down('exp|' + l)) push('exp', l, 'seen in most small-business accounts'); });
  return out;
}
function rzOptions(c) { const ind = getInd(c), cu = (c.synth.rz && c.synth.rz.custom) || [], uq = a => a.filter((x, i) => x && a.findIndex(y => y.toLowerCase() === x.toLowerCase()) === i);
  return { exp: uq([].concat(BASE_EXP.map(x => x[0]), (ind.ex || []).map(x => x[0]), RZ_EXP.map(x => x[0]), cu.filter(x => x.sec === 'exp').map(x => x.label))), dir: uq([].concat((ind.dir || []).map(x => x[0]), RZ_DIR.map(x => x[0]), cu.filter(x => x.sec === 'dir').map(x => x.label))), inc: uq(RZ_INC.concat(cu.filter(x => x.sec === 'inc').map(x => x.label))) }; }
function rzDefault(c) { const ind = getInd(c); return { on: true, exp: [].concat(BASE_EXP.map(x => x[0]), (ind.ex || []).map(x => x[0])), dir: (ind.dir || []).map(x => x[0]), inc: [], custom: [] }; }
function rzHead(ind, label) { const was = { 'salaries & staff wages': 'Salaries', 'travelling & conveyance': 'Travelling Expenses' }[String(label).toLowerCase()] || label, /* a head saved under its earlier name keeps its weight */ hit = BASE_EXP.concat(ind.ex || []).find(x => x[0] === was), ex = RZ_EXP.find(x => x[0] === label);
  return hit ? { key: hit[2] || 'x_' + slug(label), label, w: hit[2] && ind.w[hit[2]] != null ? ind.w[hit[2]] : hit[1], src: 'industry' } : { key: keyOf('indirect', label) || 'x_' + slug(label), label, w: ex ? ex[1] : 2, src: 'industry' }; }
/* two ticked heads of a like name (Insurance, Vehicle Insurance) must not share one line: from the first tick, add or fresh draw on, each ticked head keeps a key of its own. The head that already holds the shared key keeps it, and a client only opened is left as it was saved */
function rzKeys(c) { const rz = c.synth && c.synth.rz; if (!rz) return; const ind = getInd(c), was = rz.keys || {}, now = {}, used = {}; (rz.exp || []).forEach(l => { if (was[l]) { now[l] = was[l]; used[was[l]] = 1; } }); (rz.exp || []).forEach(l => { if (now[l]) return; const b = rzHead(ind, l).key, own = 'x_' + slug(l); let k = b, i = 2; if (used[k]) k = own; while (used[k]) k = own + '_' + i++; now[l] = k; used[k] = 1; }); rz.keys = now; }
// net profit is always kept between 8% and 10% of turnover (associations and trusts excepted)
const NP_MIN = 8, NP_MAX = 10; // defaults; the user can set another band per client (assum.npMin / assum.npMax)
// minimum 8%; the upper end is 10% when left to the app, rises to the target the user enters, and never goes beyond 50% of turnover
const NP_CAP = 50;
// the net profit asked for, as a percentage: from the amount in rupees when that is given (it wins), else from the percentage; '' when neither is given
// top of the range the tool picks from when no target is given: the user's own scale (say 15 to 20) when a maximum is set, else 10
function npPickTop(c) { const b = npBand(c); return blank((c.assum || {}).npMax) ? Math.max(b[0], Math.min(b[1], NP_MAX)) : b[1]; }
function npAsk(c) { const a = (c.synth || {}).a || {}, n = natureOf(c), t = (+a.sales || 0) + (n === 'S' || n === 'A' ? 0 : +a.service || 0); if (!blank(a.npAmt) && t > 0) return (+a.npAmt || 0) / t * 100; return blank(a.np) ? '' : +a.np || 0; }
function npBand(c) { const A = c.assum || {}, t = c.mode === 'synth' ? +npAsk(c) || 0 : 0, lo0 = Math.min(NP_CAP, blank(A.npMin) ? NP_MIN : Math.max(0, +A.npMin || 0)), lo = (((c.synth || {}).a || {}).npFix || c.baseKind === 'Actual') && t > 0 ? /* a profit typed for an Actual year is the actual figure: it is used as it is */ Math.min(lo0, Math.round(t * 100) / 100) : lo0 /* the user chose to keep a lower figure exactly as typed */, hi = Math.min(NP_CAP, blank(A.npMax) ? Math.max(NP_MAX, lo, t) : +A.npMax || 0); return [lo, Math.max(lo, hi)]; }
// the net profit band is kept only for a proprietorship; firms, companies and associations take the figure entered or the industry norm
const bandOn = c => natureOf(c) !== 'A' && statusOf(c) === 'proprietorship';
function npTarget(c) { const s = c.synth || {}, ask = npAsk(c), ind = getInd(c); if (!bandOn(c)) return ask === '' ? ind.np : Math.round(ask * 100) / 100; const [lo, hi] = npBand(c), v = ask === '' ? lo + (npPickTop(c) - lo) * h01((c.name || '') + (s.seed ? '#' + s.seed : '') + '|np') : ask; return Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100; }
// provisional = 1 April up to the last completed month-end (4 Dec 2026 -> 30 Nov 2026 = 8 months), unless the user fixes the months
// months of the provisional year that are complete today (1 to 12); 12 when that year is over or has not begun
function provDone(c) { const y0 = parseInt(c.fy, 10) + 1, t = new Date(), m = (t.getFullYear() - y0) * 12 + (t.getMonth() - 3); return m >= 1 && m <= 11 ? m : 12; }
function provOpts(c) { const n = provDone(c), o = []; for (let k = 1; k <= n; k++) o.push(k); return o; }
function provMonthsOf(c) { const A = c.assum || {}, d = provDone(c); return blank(A.provMonths) ? d : Math.min(d, Math.max(1, Math.round(+A.provMonths) || d)); } // only completed months can be chosen
/* heads renamed in the tool are renamed in clients saved earlier, and a head ticked under both names is kept once */
const HEAD_WAS = { 'salaries & staff wages': 'Salaries', 'travelling & conveyance': 'Travelling Expenses' };
function renameHeads(c) { const rz = c && c.synth && c.synth.rz; if (!rz) return; const fix = a => (a || []).map(l => HEAD_WAS[String(l).toLowerCase()] || l).filter((l, i, x) => x.findIndex(y => String(y).toLowerCase() === String(l).toLowerCase()) === i); ['exp', 'dir', 'inc'].forEach(k => { if (rz[k]) rz[k] = fix(rz[k]); }); if (rz.custom) rz.custom = rz.custom.filter(x => !HEAD_WAS[String(x.label).toLowerCase()]); }
const PT_KEY = 'x_professional_tax', PT_YEAR = 2500; /* professional tax is a fixed yearly sum set by law (not more than 2,500 a person), never a share of expenses */
function indHeads(ind, s) { return indHeads0(ind, s).filter((h, i, a) => !/^professional tax$/i.test(h.label) && a.findIndex(x => x.key === h.key) === i); }
function indHeads0(ind, s) {
  if (s.rz && s.rz.on) return (s.rz.exp || []).map(l => { const h = rzHead(ind, l), k = (s.rz.keys || {})[l]; return k ? Object.assign(h, { key: k }) : h; });  if (s.priorHeads && s.priorHeads.length) return s.priorHeads.map(h => ({ key: h.key || 'p_' + slug(h.label), label: h.label, w: Math.max(1, +h.amt || 1), src: 'prior' }));
  const heads = BASE_EXP.map(([label, w, key]) => ({ key: key || 'x_' + slug(label), label, w: key && ind.w[key] != null ? ind.w[key] : w, src: 'industry' }));
  (ind.ex || []).forEach(([label, w, key]) => heads.splice(1 + heads.filter(h => h.nat).length, 0, { key: key || 'x_' + slug(label), label, w, src: 'industry', nat: 1 }));
  return heads;
}
function synth(c) {
  const s = c.synth, a = s.a, ov = s.ov || {}, so = s.srcOv || {}, ind = getInd(c), nat = natureOf(c), IE = nat === 'S' || nat === 'A', st = statusOf(c);
  const rz = s.rz && s.rz.on ? s.rz : null, J = (k, lo, hi) => lo + (hi - lo) * h01((c.name || '') + (s.seed ? '#' + s.seed : '') + '|' + k);
  const lines = [];
  // generated amounts are multiples of 10 (or the rounding chosen for the client); figures typed by the user and calculated interest / depreciation stay exact
  const u = [1, 10, 100, 1000].indexOf(+(c.assum || {}).round) >= 0 ? +c.assum.round : 10, R = x => Math.round((+x || 0) / u) * u;
  const put = (key, sec, label, amt, src, ex) => { const lock = key in ov, v = lock ? +ov[key] : (ex && ex.anchor) || exactItem({ key, label }) ? Math.round(+amt || 0) : R(amt); lines.push(Object.assign({ id: key, key, sec, label, amt: v, src: lock ? (so[key] || src) : src, lock }, ex || {})); return v; };
  const rev = +a.sales || 0, svc = IE ? 0 : +a.service || 0, tot = rev + svc;
  if (IE) put('svc', 'income', ind.rec || K.svc[1], rev, so.sales || 'anchor', { anchor: 'sales' }); else put('sales', 'sales', 'Sales', rev, so.sales || 'anchor', { anchor: 'sales' });
  if (svc) put('svc2', 'income', K.svc2[1], svc, 'anchor', { anchor: 'service' });
  const isNew = !!(c.proj && c.proj.bizMode === 'new');
  const fa = s.fa && s.fa.length ? clone(s.fa) : splitFA(a.fixedAssets, ind).map(b => isNew ? Object.assign(b, { add1: b.open, open: 0 }) : b), far = faCalc(fa);
  let fixed = 0; const sl = schemeLines(c, 0); sl.lines.forEach(l => lines.push(l)); fixed += sl.fee; const commit = (key, label, amt, src) => { const v = put(key, 'indirect', label, amt, src); fixed += v; return v; };
  let loanAmt = 0;
  c.loans.filter(l => (+l.fromYear || 0) === 0).forEach(l => {
    const y = loanSched(l, 1).Y[0]; loanAmt += +l.amount || 0;
    if (y.close > 0) lines.push({ id: 'loan:' + l.id, key: 'loan:' + l.id, sec: 'secured', label: l.name, amt: y.close, src: 'anchor', lk: l.kind, auto: 1 });
    if (y.int > 0) { lines.push({ id: 'int:' + l.id, key: 'int:' + l.id, sec: 'indirect', label: 'Interest on ' + l.name, amt: y.int, src: 'linked', lk: l.kind, auto: 1 }); fixed += y.int; }
  });
  if ((loanAmt && !rz) || 'bankCh' in ov) commit('bankCh', 'Bank Charges', 1450 + loanAmt * 0.0011 * J('bc', .8, 1.3), 'linked');
  if (+a.rentAdv) { put('rentAdv', 'loansAdv', K.rentAdv[1], a.rentAdv, 'anchor', { anchor: 'rentAdv' }); if (!rz || 'rent' in ov) commit('rent', 'Rent', a.rentAdv / (+a.depMonths || 10) * 12, 'linked'); }
  else if ('rent' in ov) commit('rent', 'Rent', 0, 'manual');
  let incOther = 0; const fdRate = (+c.assum.fdRate || 7) / 100;
  if (+a.fd) { put('fd', 'invest', K.fd[1], a.fd, 'anchor', { anchor: 'fd' }); incOther += put('fdInt', 'income', K.fdInt[1], a.fd * fdRate, 'linked'); }
  else if ('fdInt' in ov) { incOther += put('fdInt', 'income', K.fdInt[1], 0, 'doc'); put('fd', 'invest', 'Fixed Deposits with Bank (derived from interest)', ov.fdInt / fdRate, 'linked'); }
  if ('sbInt' in ov) incOther += put('sbInt', 'income', K.sbInt[1], 0, 'doc');
  if (rz) (rz.inc || []).forEach(l => { const k = 'iz_' + slug(l); incOther += put(k, 'income', l, tot * J(k, .002, .008), 'industry'); });
  const veh = sum(far.rows.filter(b => /vehicle|car\b|lorry|truck/i.test(b.name)).map(b => b.gross)), mach = sum(far.rows.filter(b => /plant|machin/i.test(b.name)).map(b => b.gross));
  if (!rz && veh > 0 && ind.id !== 'transport') { commit('fuel', K.fuel[1], veh * J('fuel', .07, .11), 'linked'); commit('vehIns', 'Vehicle Insurance', veh * J('vi', .018, .026), 'linked'); }
  if (!rz && mach > 0 && nat !== 'T' && !(ind.ex || []).some(e => /machin/i.test(e[0]))) commit('machRep', 'Machinery Repairs & Maintenance', mach * J('mr', .022, .038), 'linked');
  if (PT_KEY in ov || tot > 0 && indHeads0(ind, s).some(h => /^professional tax$/i.test(h.label))) commit(PT_KEY, 'Professional Tax', PT_YEAR, 'linked');
  if ((tot >= 4000000 && !rz) || 'acc' in ov) commit('acc', K.acc[1], Math.round((15000 + tot * 0.0007 * J('acc', .7, 1.2)) / 500) * 500, 'linked');
  let auditFee = 0; if (((tot >= 10000000 || a.audit) && !rz) || 'audit' in ov) auditFee = commit('audit', K.audit[1], Math.round((20000 + tot * 0.0005) * J('aud', .9, 1.15) / 500) * 500, 'linked');
  ['gstFee', 'itcWO', 'procFee', 'intLoan', 'intOD'].forEach(k => { if (k in ov) commit(k, K[k][1], 0, 'doc'); });
  const npPct = npTarget(c) / 100, npRs = !blank(a.npAmt) && tot > 0 && Math.abs(+a.npAmt / tot * 100 - npTarget(c)) < 0.006 ? +a.npAmt : null, npT = npRs != null ? R(npRs) : R(tot * npPct) + (rz ? 0 : incOther); /* an amount in rupees, when given and within the limits, is met exactly */ let GP = 0, purch = 0, gpUp = null;
  if (!IE) {
    // net profit comes first: when the gross profit asked for cannot carry the target net profit, gross profit is raised to the level that can
    const hp = indHeads(ind, s), lockPre = sum(hp.filter(h => h.key in ov).map(h => +ov[h.key] || 0)) + sum((s.extra || []).filter(e => e.sec === 'indirect').map(e => +e.amt || 0)) + sum(Object.keys(ov).filter(k => K[k] && K[k][0] === 'indirect' && !lines.some(l => l.key === k) && !hp.some(h => h.key === k)).map(k => +ov[k] || 0));
    const gp0 = (blank(a.gp) ? ind.gp : +a.gp) / 100, gpNeed = rev > 0 && nat !== 'A' ? (npT + fixed + far.dep + lockPre + R(tot * 0.03) - svc - incOther) / rev : 0, gp = Math.max(gp0, Math.min(0.95, gpNeed)); if (gp > gp0 + 0.0005) gpUp = [Math.round(gp0 * 10000) / 100, Math.round(gp * 10000) / 100];
    const cogs = rev - R(rev * gp); let dirTot = 0;
    if (rz) (rz.dir || []).forEach(l => { const k = 'dz_' + slug(l), p = ((ind.dir || []).concat(RZ_DIR).find(x => x[0] === l) || [0, 0.4])[1]; dirTot += put(k, 'direct', l, rev * p / 100 * J(k, .75, 1.25), 'industry'); });
    else (ind.dir || []).forEach(([l, p], i) => { dirTot += put('d' + i, 'direct', l, rev * p / 100 * J('d' + i, .9, 1.1), 'industry'); });
    const csEst = cogs * ind.sd / 365 * J('cs', .93, 1.07), pLab = nat === 'M' ? 'Purchases - Raw Materials' : 'Purchases', stockPlug = c.assum.plug === 'stock', byStock = stockPlug || !('closeStock' in ov) && 'purch' in ov; /* with closing stock chosen as the balancing figure it is always worked out, even over a typed or cleared figure */ /* the Trading Account balances on purchases, or on closing stock when purchases are typed */ let close, open; if (byStock) { open = isNew ? 0 : put('openStock', 'openStock', K.openStock[1], csEst * J('os', .84, .95), 'industry'); purch = put('purch', 'purchases', pLab, Math.max(0, cogs - dirTot - open + R(csEst)), 'industry'); const cv = Math.max(0, open + purch + dirTot - cogs); if (stockPlug) { close = R(cv); lines.push({ id: 'closeStock', key: 'closeStock', sec: 'closeStock', label: K.closeStock[1], amt: close, src: 'plug', lock: false }); } else close = put('closeStock', 'closeStock', K.closeStock[1], cv, 'plug'); } else {
    close = put('closeStock', 'closeStock', K.closeStock[1], csEst, 'industry');
    open = isNew ? 0 : put('openStock', 'openStock', K.openStock[1], close * J('os', .84, .95), 'industry');
    purch = put('purch', 'purchases', pLab, Math.max(0, cogs - dirTot - open + close), 'plug'); }
    GP = rev + close - open - purch - dirTot;
  }
  const budget = (IE ? rev : GP) + svc + incOther - npT - fixed - far.dep;
  const heads = indHeads(ind, s).filter(h => !rz || !lines.some(l => l.key === h.key)), extraOther = [];
  Object.keys(ov).forEach(k => { if (K[k] && K[k][0] === 'indirect' && !lines.some(l => l.key === k) && !heads.some(h => h.key === k)) heads.push({ key: k, label: K[k][1], w: 0, src: so[k] || 'manual', fixv: 1 }); });
  (s.extra || []).forEach(e => { if (e.sec === 'indirect') heads.push({ key: e.id, label: e.label, w: 0, fix: +e.amt || 0, src: e.src || 'manual', extra: 1 }); else extraOther.push(e); });
  const isLocked = h => h.key in ov || h.fix != null;
  const lockedSum = sum(heads.filter(isLocked).map(h => h.key in ov ? ov[h.key] : h.fix));
  let rest = budget - lockedSum, squeezed = false; const floor = R(tot * 0.012);
  if (rest < floor) { rest = floor; squeezed = true; }
  const free = heads.filter(h => !isLocked(h) && h.w > 0), raw = free.map(h => h.w * J(h.key, rz ? .7 : .86, rz ? 1.3 : 1.14)), rs = raw.reduce((x, v) => x + v, 0) || 1; let acc = 0;
  /* every head has a ceiling by its nature: about one and a half times its usual share of the expenses of this line of business; office heads (telephone, stationery, fees) are also held to a modest sum whatever the turnover; bonus and staff welfare follow the salaries. What the heads cannot realistically carry is not forced into them. */
  const allW = sum(indHeads0(ind, { rz: null, priorHeads: null }).map(h => h.w)) || 1, normTot = Math.max(tot * 0.05, IE ? tot * (1 - npPct) : rev * (ind.gp / 100 - npPct) + svc * (1 - npPct));
  const OFFICE = /telephone|internet|printing|stationery|postage|courier|subscription|membership|pooja|festival|accounting|audit|bank charges|office|computer|software|licen[cs]e|rates|legal|professional|consult|miscellaneous|water/i, salH = heads.find(h => h.key === 'sal' || /^salar/i.test(h.label || ''));
  const cap0 = h => { const usual = normTot * Math.max(0.5, h.w) / allW * 1.5; return OFFICE.test(h.label || '') ? Math.min(usual, 40000 + tot * 0.0002 * Math.max(1, h.w)) : usual; };
  const salTop = salH ? (isLocked(salH) ? +(salH.key in ov ? ov[salH.key] : salH.fix) || 0 : cap0(salH)) : 0, staffPct = h => /bonus/i.test(h.label || '') ? 0.2 : /welfare/i.test(h.label || '') ? 0.1 : 0;
  const caps = free.map(h => Math.max(staffPct(h) ? u : 5000, R((staffPct(h) && salH ? Math.min(cap0(h), salTop * staffPct(h)) : cap0(h)) * J(h.key + '|cap', .5, 1)))); /* the ceilings themselves differ widely from head to head, so the amounts do not come out looking alike */
  let pool = rest, live = free.map((h, i) => i), over = 0;
  if (!squeezed && rz) for (let pass = 0; pass <= free.length && live.length; pass++) { const sw = sum(live.map(i => raw[i])) || 1, hit = live.filter(i => pool * raw[i] / sw > caps[i]); if (!hit.length) break; hit.forEach(i => { free[i].v = caps[i]; pool -= caps[i]; }); live = live.filter(i => hit.indexOf(i) < 0); }
  if (live.length) { const sw = sum(live.map(i => raw[i])) || 1; live.forEach((i, n) => { free[i].v = R(n === live.length - 1 ? pool - acc : pool * raw[i] / sw); acc += free[i].v; }); } else over = Math.max(0, R(pool));
  if (rz && salH && !isLocked(salH) && salH.v != null) free.forEach(h => { const p = staffPct(h); if (p && h.v > R(salH.v * p)) { over += h.v - R(salH.v * p); h.v = R(salH.v * p); } });
  /* by nature of the item: salaries are paid by the month, so the year is twelve times a round monthly sum; the small difference goes to the largest other head */
  if (rz && u === 10 && salH && !isLocked(salH) && salH.v >= 12000) { const v = Math.round(salH.v / 1200) * 1200, d = salH.v - v, o = free.filter(h => h !== salH && h.v > Math.abs(d) * 3).sort((x, y) => y.v - x.v)[0]; if (o) { salH.v = v; o.v += d; } }
  let capNote = null;
  if (over >= u) { const pl = lines.find(l => l.key === 'purch'); if (!IE && pl && !pl.lock && blank(a.gp)) { pl.amt += over; purch = pl.amt; GP -= over; capNote = ['gp', over]; } else { /* purchases are typed and closing stock is worked out: the stock takes it, so the net profit asked for is met */ const cs = !IE && blank(a.gp) ? lines.find(l => l.key === 'closeStock' && l.src === 'plug') : null, tk = cs ? Math.min(over, cs.amt) : 0; if (tk > 0) { cs.amt = r2(cs.amt - tk); GP -= tk; } capNote = tk >= over ? ['gp', over] : ['np', r2(over - tk)]; } }
  heads.forEach(h => put(h.key, 'indirect', h.label, h.fix != null ? h.fix : (h.v || 0), h.src, h.extra ? { extra: 1, lock: true } : null));
  extraOther.forEach(e => lines.push({ id: e.id, key: e.id, sec: e.sec, label: e.label, amt: +e.amt || 0, src: e.src || 'manual', lock: true, extra: 1 }));
  const rank = l => l.sec !== 'indirect' ? 0 : /^int:/.test(l.key) ? 3 : l.src === 'linked' ? 2 : 1;
  lines.sort((x, y) => rank(x) - rank(y));
  // balance sheet
  put('debtors', 'debtors', nat === 'A' ? 'Subscriptions / Maintenance Receivable' : K.debtors[1], tot * ind.dd / 365 * J('db', .9, 1.1), 'industry');
  if (!IE) put('creditors', 'curLiab', K.creditors[1], purch * ind.cd / 365 * J('cr', .9, 1.1), 'industry');
  if (auditFee) put('auditPay', 'curLiab', K.auditPay[1], auditFee, 'linked');
  const sal = lines.find(l => l.key === 'sal'), el = lines.find(l => l.key === 'elec');
  put('expPay', 'curLiab', K.expPay[1], ((sal ? sal.amt : 0) + (el ? el.amt : 0)) / 12 * J('ep', .7, 1.05), 'industry');
  /* tax and statutory balances (GST payable, TDS payable or receivable, input credit, provision for tax) are facts from the returns: never estimated, shown only when entered */
  ['ecl', 'ecrl', 'itcUn', 'tds', 'staffAdv', 'gstPay', 'tdsPay', 'taxProv'].forEach(k => { if (k in ov) put(k, K[k][0], K[k][1], 0, so[k] || 'doc'); });
  put('cash', 'cash', K.cash[1], 6500 + tot * 0.0035 * J('cash', .7, 1.3), 'industry');
  const bankLock = 'bank' in ov, capLock = 'capOpen' in ov;
  const bankLine = { id: 'bank', key: 'bank', sec: 'bank', label: K.bank[1], amt: bankLock ? +ov.bank : R(tot * 0.011 * J('bank', .7, 1.4) + 12000), src: bankLock ? (so.bank || 'manual') : 'industry', lock: bankLock };
  lines.push(bankLine);
  const y = { label: c.fy, kind: c.baseKind || 'Estimated', idx: 0, lines, fa, cap: { open: 0, add: +a.capAdd || 0, draw: 0 }, partners: [], squeezed, gpUp, capNote, synth: 1 };
  /* every generated head stays in tens; loan interest is exact as per the repayment schedule, so net profit is the result and may differ from the target by a few rupees */
  const r = compute(Object.assign({}, y, { partners: [] }), Object.assign({}, c, { statusOv: 'proprietorship' })), np = r.npBefore; let add = +a.capAdd || 0;
  const dp = (blank(a.drawPct) ? 55 : +a.drawPct) / 100, otherLiab = r.secured + r.unsecured + r.curLiab;
  let draw = nat === 'A' ? 0 : 'draw' in ov && c.assum.plug !== 'draw' /* chosen as the balancing figure: always worked out, even over a typed or cleared figure */ ? +ov.draw : Math.round(Math.max(0, np) * dp * J('draw', .92, 1.08) / 100) * 100;
  let openCap;
  if (isNew && !capLock) { openCap = 0; add = r2(r.assets - otherLiab - np + draw); y.cap.add = add; }
  else if (!capLock) openCap = r2(r.assets - otherLiab - np - add + draw);
  else { openCap = +ov.capOpen; const gap0 = r2(openCap + np + add - draw + otherLiab - r.assets), cashL = lines.find(l => l.key === 'cash'); /* with the opening capital given, cash in hand balances; the bank balance only when cash cannot */ let g = gap0; if (cashL) y.cash0 = cashL.amt; if (cashL && (!cashL.lock || !c.assum.plug)) { /* cash in hand as the balancing figure is worked out even over a typed figure when the opening capital is fixed */ const v = Math.max(0, r2(cashL.amt + g)); g = r2(g - (v - cashL.amt)); cashL.amt = v; } /* cash is never negative: what it cannot take goes to the bank balance, and to drawings only when both are fixed */ if (Math.abs(g) >= 0.5 && c.assum.plug === 'stock') { /* cash is typed and closing stock balances: stock moves with purchases */ const cs = lines.find(l => l.sec === 'closeStock'), pu = lines.find(l => l.sec === 'purchases'); if (cs && pu && !pu.lock) { const t = Math.max(g, -Math.min(cs.amt, pu.amt)); cs.amt = r2(cs.amt + t); pu.amt = r2(pu.amt + t); g = r2(g - t); } } if (Math.abs(g) >= 0.5) { /* the bank balance is never a balancing figure: what cash cannot take comes off drawings, then off closing stock (with purchases, so gross profit holds), and the rest is capital brought in */ draw = r2(draw + g); if (draw < 0) { let sh = -draw; draw = 0; const cs = lines.find(l => l.sec === 'closeStock'), pu = lines.find(l => l.sec === 'purchases'); if (cs && pu && !pu.lock) { const t = Math.min(sh, cs.amt, pu.amt); cs.amt = r2(cs.amt - t); pu.amt = r2(pu.amt - t); sh = r2(sh - t); } draw = -sh; } } }
  if (!capLock && nat !== 'A') { /* a derived capital is never negative: the shortfall is held as cash in hand */ const sh = isNew ? -add : -openCap; if (sh > 0) { const cl0 = lines.find(l => l.key === 'cash') || bankLine; cl0.amt = r2(cl0.amt + sh); if (isNew) { add = 0; y.cap.add = 0; } else openCap = 0; } }
  if (nat === 'A' && draw < 0) { /* an association has no drawings: the gap is money brought in, and Checks says so */ y.capIn = r2(-draw); add = r2(add - draw); draw = 0; y.cap.add = add; }
  if (nat !== 'A') { /* drawings are never negative and never more than the capital there is to draw on (opening capital, capital brought in, profit of the year): the rest stays as cash in hand */ if (draw < 0) { y.capIn = r2(-draw); add = r2(add - draw); draw = 0; y.cap.add = add; } const room = Math.max(0, r2(openCap + np + add)); if (draw > room + 0.5) { const ex = r2(draw - room), cl = lines.find(l => l.key === 'cash'); draw = room; if (cl) cl.amt = r2(cl.amt + ex); else bankLine.amt = r2(bankLine.amt + ex); y.drawCap = ex; } }
  y.capPlug = capLock ? 'cash' : isNew ? 'capAdd' : 'capOpen';
  if (st === 'partnership') {
    const ps = (s.partners && s.partners.length ? s.partners : [{ name: 'Partner A', ratio: 50 }, { name: 'Partner B', ratio: 50 }]), tr = ps.reduce((x, p) => x + (+p.ratio || 0), 0) || 1; let ao = 0, ad = 0, aa = 0;
    y.partners = ps.map((p, i) => {
      const sh = (+p.ratio || 0) / tr, last = i === ps.length - 1, capI = last ? r2(openCap - ao) : R(openCap * sh), drI = last ? r2(draw - ad) : R(draw * sh), adI = last ? r2(add - aa) : R(add * sh); ao += capI; ad += drI; aa += adI;
      const fixedC = blank(p.fixed) ? Math.max(0, Math.round(capI * 0.6 / 1000) * 1000) : +p.fixed;
      return { name: p.name, ratio: +p.ratio || 0, fixed: fixedC, curOpen: r2(capI - fixedC), add: adI, draw: drI, intRate: blank(p.intRate) ? 12 : +p.intRate, rem: blank(p.rem) ? null : +p.rem, working: p.working !== false };
    });
    if (y.partners.every(p => p.rem == null)) {
      const allow = sum(y.partners.map(p => R(p.fixed * Math.min(p.intRate, 12) / 100))), maxR = rem40b(np - allow, parseInt(c.fy, 10) >= 2024);
      const totR = Math.max(0, Math.floor(Math.min(maxR, (np - allow) * 0.45) / 1000) * 1000), w = y.partners.filter(p => p.working), n = w.length || 1;
      y.partners.forEach(p => { p.rem = p.working ? Math.floor(totR / n / 100) * 100 : 0; });
    } else y.partners.forEach(p => { p.rem = p.rem || 0; });
  } else y.cap = { open: openCap, add, draw };
  return y;
}

/* ---------- year resolution and projections ---------- */
function resolveBase(c, sch) {
  const b = clone(c.base); b.idx = 0; b.kind = c.baseKind || 'Actual'; b.label = c.fy;
  b.lines.forEach(l => { if (l.key === 'intOD' && /\bloan/i.test(l.label || '') && !ODRE.test(l.label || '')) l.key = 'intLoan'; }); /* books saved earlier: interest on a bank loan was read as interest on the OD */
  // custom heads added on top of tallied books: the other leg goes through the bank (or cash) so the Balance Sheet stays tallied
  const adj = sum(b.lines.filter(l => l.cust).map(l => l.sec === 'sales' || l.sec === 'income' ? l.amt : l.sec === 'direct' || l.sec === 'indirect' ? -l.amt : 0));
  if (adj) { const t = b.lines.find(l => l.sec === 'bank') || b.lines.find(l => l.sec === 'cash'); if (t) { t.amt = r2(t.amt + adj); t.adj = adj; } else b.lines.push({ id: 'bank', key: 'bank', sec: 'bank', label: K.bank[1], amt: adj, src: 'plug', adj }); }
  sch.forEach(({ l, s }) => { if ((+l.fromYear || 0) !== 0) return; const y = s.Y[0];
    if (y.close > 0) b.lines.push({ id: 'loan:' + l.id, key: 'loan:' + l.id, sec: 'secured', label: l.name, amt: y.close, src: 'linked', lk: l.kind, auto: 1 });
    if (y.int > 0) b.lines.push({ id: 'int:' + l.id, key: 'int:' + l.id, sec: 'indirect', label: 'Interest on ' + l.name, amt: y.int, src: 'linked', lk: l.kind, auto: 1 }); });
  schemeLines(c, 0, sch).lines.forEach(l => b.lines.push(l));
  return b;
}
function distribute(total, prevLines, u, mk) { const R = x => Math.round(x / u) * u;
  const ps = sum(prevLines.map(l => l.amt)); let acc = 0;
  if (!prevLines.length || ps <= 0) return total ? [mk(null, total)] : [];
  return prevLines.map((l, i) => { const v = i === prevLines.length - 1 ? total - acc : R(total * l.amt / ps); acc += v; return mk(l, v); });
}
/* seeded, reproducible variation: same client + seed + year + head => same figure every time */
function seedRand(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } let a = h >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const INT_RE = /(fd|fixed deposit|term deposit|sb|saving).*interest|interest.*(fd|fixed|term dep|deposit|sb|saving)/i, FD_RE = /fixed deposit|\bfd\b|term deposit/i;
// What moves each head: selling and distribution costs follow the turnover, staff costs move together, the rest rise with time.
const DRV_SALES = /commission|brokerage|freight|cartage|carriage|packing|discount|delivery|advertis|promotion|transport|distribution|royalt/i, DRV_STAFF = /salar|wages|bonus|staff|welfare|provident|gratuity/i;
const drvOf = l => DRV_SALES.test(l.label || '') ? 'sales' : DRV_STAFF.test(l.label || '') ? 'staff' : 'time';
/* before a head is ticked or suggested: what it needs, and whether the books have it (the same rules as the checks below, read from the name of the head) */
function headLacks(c, sec, label) { const BB = typeof B !== 'undefined' ? B : null; if (!BB || !BB.Y || !BB.Y[0] || !BB.Y[0].r) return ''; const y = BB.Y[0], rz = (c.synth && c.synth.rz) || {}, fa = re => ((y.r.fa || {}).rows || []).some(b => re.test(b.name) && (b.open || b.add1 || b.add2 || b.close)), staff = y.lines.some(l => (l.sec === 'indirect' || l.sec === 'direct') && Math.abs(+l.amt || 0) >= 1 && /salar|wages/i.test(l.label || '')) || [].concat(rz.exp || [], rz.dir || []).some(x => /salar|wages/i.test(x));
  if (/vehicle (fuel|insurance|maint)/i.test(label)) return fa(/vehicle|car\b|lorry|truck|van\b|two.?wheeler|scooter|bike/i) ? '' : 'no vehicle in fixed assets';
  if (/machinery (maint|repair)/i.test(label)) return fa(/plant|machin|equipment/i) ? '' : 'no plant or machinery in fixed assets';
  if (sec === 'exp' && /computer|software/i.test(label)) return fa(/computer|software|laptop/i) ? '' : 'no computer in fixed assets';
  if (/bonus|staff welfare/i.test(label)) return staff ? '' : 'no salaries or wages';
  return ''; }
// Common-sense checks on the base year: an expense or income needs the thing that gives rise to it.
function senseChecks(c, B) {
  const y = B.Y[0], L = y.lines.filter(l => Math.abs(+l.amt || 0) >= 1), out = [], pl = (re, secs) => L.filter(l => secs.indexOf(l.sec) >= 0 && re.test(l.label || '')).map(l => l.label), fa = re => y.r.fa.rows.some(b => re.test(b.name) && (b.open || b.add1 || b.add2 || b.close)), bs = re => L.some(l => !/^(sales|income|direct|indirect|purchases|openStock|closeStock)$/.test(l.sec) && re.test(l.label || ''));
  const EX = ['indirect', 'direct'], need = (heads, ok, why) => { if (heads.length && !ok) out.push([why[0], why[1], heads]); };
  need(pl(/vehicle (fuel|insurance|maint)/i, EX), fa(/vehicle|car\b|lorry|truck|van\b|two.?wheeler|scooter|bike/i), ['no vehicle in fixed assets', 'Running and insurance costs of a vehicle are shown, but no vehicle stands in Annexure II. Add the vehicle, or use a hire / transport head instead.']);
  need(pl(/machinery (maint|repair)/i, EX), fa(/plant|machin|equipment/i), ['no plant or machinery in fixed assets', 'Maintenance of machinery is shown, but no plant or machinery stands in Annexure II.']);
  need(pl(/computer|software/i, ['indirect']), fa(/computer|software|laptop/i), ['no computer in fixed assets', 'Computer and software maintenance is shown, but no computer stands in Annexure II.']);
  need(pl(/bonus|staff welfare/i, EX), pl(/salar|wages/i, EX).length > 0, ['no salaries or wages', 'Bonus and staff welfare arise only where staff are employed; no salary or wages head carries an amount.']);
  need(pl(/^interest received|interest on (fixed|term) dep|interest.*deposit/i, ['income']), bs(/(fixed|term|recurring) deposit|deposits? with bank|\bfd\b|loans? given|loans? (and|&) advances/i), ['no deposit or loan given in the Balance Sheet', 'Interest income is shown, but no deposit or loan given stands in the Balance Sheet to earn it.']);
  need(pl(/^rent received|rental income/i, ['income']), fa(/land|building|premises|shop|godown/i), ['no land or building in fixed assets', 'Rent is received on a property; none stands in Annexure II.']);
  need(pl(/^rent$|shop rent|office rent|godown rent/i, ['indirect']).filter(() => fa(/building|premises/i) && !bs(/rent(al)? (advance|deposit)|lease deposit/i)), false, ['own building in fixed assets and no rental deposit', 'Rent is paid although the business holds its own building and no rental deposit is shown; confirm that a rented place is also used.']);
  need(pl(/discount allowed|commission|brokerage|freight.*outward|packing|delivery/i, ['indirect']), y.r.sales > 0 || y.r.revenue > 0, ['no turnover', 'Selling costs are shown without any turnover.']);
  need(pl(/freight|cartage|loading|coolie/i, ['direct']), y.r.purchases > 0, ['no purchases', 'Inward freight and handling arise on purchases; none are shown.']);
  const dup = (re, secs, what) => { const h = pl(re, secs); if (h.length > 1) out.push(['the same expense under ' + h.length + ' heads', h.join(', ') + ' all cover ' + what + '. Keep the ones that are really separate, so that the cost is not split or counted twice.', h]); };
  dup(/freight|cartage|loading|coolie/i, ['direct'], 'bringing goods in'); dup(/freight.*outward|transport|distribution|delivery/i, ['indirect'], 'sending goods out');
  return out;
}
// A loan already in the books, with no repayment schedule entered, still gets repaid: it runs off in equal yearly instalments (3 years up to ₹ 5 lakh, 5 years up to ₹ 25 lakh, 7 years beyond)
// and the interest on it falls with the balance. OD / CC limits and money from partners, directors, relatives and friends stay as they are.
const LENDER_RE = /bank|nbfc|financ|credit card|hire purchase|leasing|\b(term|vehicle|car|auto|gold|housing|home|personal|business|machinery|equipment|education|mortgage|property) loan|loan against|\bemi\b/i;
/* Calculated years: the bank balance is carried as it last stood and cash in hand is the balancing figure. The bank balance is never a balancing figure and no overdraft is created. */
const plugLine = y => y.lines.find(l => l.src === 'plug' && l.sec === 'cash'); /* the bank balance is never a balancing figure */
function coverShort(y, short, c) { /* cash in hand cannot go below nil. The shortfall comes off drawings and closing stock (purchases move with stock, so gross profit holds), in the order the user chose; what is left is capital brought in. Never the bank balance, never an overdraft. */
  const dr = () => { if (y.partners && y.partners.length) { const tr = sum(y.partners.map(p => +p.ratio || 0)) || 1; y.partners.forEach(p => { const t = Math.min(+p.draw || 0, Math.max(0, short)); p.draw = r2((+p.draw || 0) - t); short = r2(short - t); }); } else if (y.cap) { const t = Math.min(+y.cap.draw || 0, short); y.cap.draw = r2((+y.cap.draw || 0) - t); short = r2(short - t); } };
  const st = () => { const cs = y.lines.find(l => l.sec === 'closeStock'), pu = y.lines.find(l => l.sec === 'purchases'); if (cs && pu && cs.amt > 0 && pu.amt > 0) { const t = Math.min(short, cs.amt, pu.amt); cs.amt = r2(cs.amt - t); pu.amt = r2(pu.amt - t); short = r2(short - t); } };
  if (c && c.assum.plug === 'stock') { st(); if (short > 0) dr(); } else { dr(); if (short > 0) st(); }
  if (short > 0) { if (y.partners && y.partners.length) { const tr = sum(y.partners.map(p => +p.ratio || 0)) || 1; let acc = 0; y.partners.forEach((p, i) => { const v = i === y.partners.length - 1 ? r2(short - acc) : Math.round(short * (+p.ratio || 0) / tr); acc += v; p.add = r2((+p.add || 0) + v); }); } else if (y.cap) y.cap.add = r2((+y.cap.add || 0) + short); else y.lines.push({ id: 'capAuto', key: 'capAuto', sec: 'capital', label: 'Capital Introduced', amt: short, src: 'plug' }); y.capIn = short; } }
/* the balancing figure is cash in hand; when the user chooses drawings or closing stock, cash is kept near its usual level and the difference is moved there:
   to drawings (never negative, never more than the capital there is to draw on) or to closing stock with purchases moved by the same amount, so the gross profit is unchanged.
   Cash in hand still takes whatever the chosen figure cannot, so the Balance Sheet always tallies. */
function shiftPlug(y, c) { const mode = c.assum.plug; delete y.plugNote; if (!mode || y.cash0 == null || y.kind === 'Actual') return; const cl = y.lines.find(l => l.sec === 'cash' && !l.lock); if (!cl) return; const delta = r2(cl.amt - y.cash0); if (Math.abs(delta) < 10) return; let ap = 0;
  if (mode === 'draw' && natureOf(c) !== 'A') { if (y.partners && y.partners.length) { const tr = sum(y.partners.map(p => +p.ratio || 0)) || 1; ap = delta; y.partners.forEach(p => { if (+p.ratio > 0) ap = Math.max(ap, -(+p.draw || 0) * tr / p.ratio); }); { const r = compute(y, c); ap = Math.min(ap, Math.max(0, r2(r.capOpen + r.capAdd + r.npBefore - r.draw))); } /* never more than the capital there is to draw on */ ap = Math.trunc(ap / 10) * 10; let acc = 0; y.partners.forEach((p, i) => { const v = i === y.partners.length - 1 ? r2(ap - acc) : Math.round(ap * (+p.ratio || 0) / tr); acc += v; p.draw = Math.max(0, r2((+p.draw || 0) + v)); }); } else if (y.cap) { const r = compute(y, c), room = Math.max(0, r2((+y.cap.open || 0) + (+y.cap.add || 0) + r.np)), d0 = +y.cap.draw || 0, d1 = Math.min(room, Math.max(0, d0 + delta)); ap = Math.trunc((d1 - d0) / 10) * 10; y.cap.draw = r2(d0 + ap); } }
  else if (mode === 'stock') { const cs = y.lines.find(l => l.sec === 'closeStock'), pu = y.lines.find(l => l.sec === 'purchases'); if (cs && pu && !cs.lock && !pu.lock) { ap = Math.trunc(Math.max(delta, -cs.amt, -pu.amt) / 10) * 10; cs.amt = r2(cs.amt + ap); pu.amt = r2(pu.amt + ap); } }
  if (ap) { cl.amt = r2(cl.amt - ap); y.plugNote = [mode, ap]; } }
function rebalance(y, c) { const bl = plugLine(y), oi = y.lines.findIndex(l => l.key === 'odAuto'); if (oi >= 0) y.lines.splice(oi, 1); if (!bl) return; y.lines.forEach(l => { if (l.sec === 'bank' && l.b0 != null && l.src === 'proj') l.amt = l.b0; }); bl.amt = 0; const g0 = compute(y, c), gap = r2(g0.liab - g0.assets); if (gap >= 0) bl.amt = gap; else coverShort(y, -gap, c); }
const oldLoan = l => !l.auto && l.amt >= 0 && l.key !== 'odAuto' && !ODRE.test(l.label || '') && (l.sec === 'secured' || (l.sec === 'unsecured' && LENDER_RE.test(l.label || '')));
const oldInt = l => l.sec === 'indirect' && !l.auto && !l.rule && /interest/i.test(l.label || '') && !ODRE.test(l.label || '') && !/unsecured|partner|director|relative|friend|capital|delay|late|gst|tds|tax/i.test(l.label || '') && (l.key === 'intLoan' || /loan|bank|financ|borrow/i.test(l.label || ''));
const oldTenor = v => v <= 500000 ? 3 : v <= 2500000 ? 5 : 7;
/* sales growth: one rate, or a range (minimum and maximum) within which each projected year takes its own rate; the provisional year takes the minimum */
function gRange(A) { if (blank(A.gMin) || blank(A.gMax)) return null; const a = Math.max(0, Math.min(100, +A.gMin || 0)), b = Math.max(0, Math.min(100, +A.gMax || 0)); return [Math.min(a, b), Math.max(a, b)]; }
function gWord(A) { const r = gRange(A); return r ? (r[0] === r[1] ? String(r[0]) : r[0] + '% to ' + r[1]) : String(+A.g || 0); }
function projectYear(c, prev, k, sch, tw, frac) {
  const A = c.assum, pr = prev.r, st = statusOf(c), nat = natureOf(c);
  const isProv = !!A.prov && k === 1, u = [1, 10, 100, 1000].indexOf(+A.round) >= 0 ? +A.round : 10, rn = x => Math.round((+x || 0) / u) * u, fr = frac || 1;
  const jOn = A.jitter !== false, jit = (id, amp) => jOn ? (seedRand((c.id || '') + '|' + (A.seed || 0) + '|' + k + '|' + id)() * 2 - 1) * amp : 0;
  const gR = gRange(A), gAuto = gR ? (isProv ? gR[0] : Math.round((gR[0] + seedRand((c.id || '') + '|' + (A.seed || 0) + '|g|' + k)() * (gR[1] - gR[0])) * 2) / 2) : +A.g || 0; /* within the range, to the nearest half per cent */
  let g = (A.growth && !blank(A.growth[k - 1]) ? +A.growth[k - 1] : gAuto) / 100; const t1 = k === 1;
  if (isProv && !gR && (!A.growth || blank(A.growth[0]))) g = Math.max(-0.08, Math.min(0.08, g)); // provisional year stays close to the last actuals
  const hasTr = pr.purchases > 0 || pr.closeStock > 0 || pr.openStock > 0;
  const sf = (1 + g) * (t1 && tw.sales ? tw.sales : 1), ef = (t1 && tw.exp ? tw.exp : 1) * (t1 && tw.dc && !hasTr ? tw.dc : 1), xg = (+A.expG || 0) / 100, eg = (1 + xg) * ef;
  const amp = isProv ? 0.3 : 0.55, eJ = l => l.fix || l.lock ? eg : (1 + (isProv ? Math.max(-0.08, Math.min(0.08, xg * (1 + jit(l.id, amp)))) : xg * (1 + jit(l.id, amp)))) * ef, sJ = l => sf * (1 + jit(l.id, 0.012));
  const y = { label: fyLabel(c.fy, k), kind: A.prov && k === 1 ? 'Provisional' : 'Projected', idx: k, lines: [], fa: [], cap: {}, partners: [] };
  const linked = new Set(c.loans.filter(l => l.link && k >= (+l.fromYear || 0)).map(l => l.link));
  const linkedKinds = new Set(c.loans.filter(l => l.link && k >= (+l.fromYear || 0)).map(l => l.kind));
  const cp = (l, amt, flow) => y.lines.push(Object.assign({}, l, { amt: exactItem(l) ? Math.round(amt * (flow ? fr : 1)) : rn(amt * (flow ? fr : 1)), src: 'proj', lock: false, fix: !!(l.fix || l.lock) }));
  const pPur = [], pDeb = [], pCred = [], pBank = [], pCash = [], cust = [], pOld = [], pOI = [];
  for (const l of prev.lines) {
    if (l.auto || linked.has(l.id)) continue;
    if (l.rule && (l.rule !== 'infl' || l.cust) && /^(sales|direct|indirect|income)$/.test(l.sec)) { cust.push(l); continue; } // custom projection rule on this head
    switch (l.sec) {
      case 'sales': cp(l, l.amt * (prev.lines.filter(x => x.sec === 'sales').length > 1 ? sJ(l) : sf), 1); break;
      case 'income': cp(l, /^(fdInt|sbInt)$/.test(l.key || '') || INT_RE.test(l.label || '') || /^interest/i.test(l.label || '') ? l.amt : /^rent/i.test(l.label || '') ? l.amt * (1 + (+A.rentEsc || 0) / 100) : l.amt * sJ(l), 1); break; // interest follows the deposit (which is carried at the same balance), not the turnover
      case 'direct': cp(l, l.amt * sJ(l), 1); break;
      case 'indirect': if (/^(gstFee|itcWO|procFee|depBooks)$/.test(l.key || '')) break; if (oldInt(l)) { const lkk = l.key === 'intLoan' || l.lk === 'TL' ? 'TL' : l.key === 'intOD' || l.lk === 'OD' ? 'OD' : null; if (lkk && linkedKinds.has(lkk)) break; /* the loan is now worked from its own schedule (int:...): the book interest line is dropped so interest is not counted twice */ pOI.push(l); break; } if (!l.auto && /interest/i.test(l.label || '') && (l.key === 'intOD' || l.lk === 'OD' || ODRE.test(l.label || '')) && linkedKinds.has('OD')) break; /* same for the cash credit / OD: its interest comes from the loan entry */ if (/^professional tax$/i.test(l.label || '')) { y.lines.push(Object.assign({}, l, { src: 'proj', lock: false, rule: 'fixed' })); break; } /* a fixed yearly sum by law, paid in full early in the year: not grown, not spread */ cp(l, l.key === 'rent' ? l.amt * (1 + (+A.rentEsc || 0) / 100) * ef : drvOf(l) === 'sales' ? l.amt * sJ(l) * ef : drvOf(l) === 'staff' ? l.amt * eJ({ id: 'staff', fix: l.fix, lock: l.lock }) : l.amt * eJ(l), 1); break; // selling costs follow the turnover; salaries, bonus and welfare move together
      case 'purchases': pPur.push(l); break;
      case 'openStock': case 'closeStock': break;
      case 'debtors': pDeb.push(l); break;
      case 'curLiab': if (l.key === 'creditors') pCred.push(l); else cp(l, l.amt); break; /* statutory dues are carried as they last stood, never estimated */
      case 'secured': if (l.key === 'odAuto') break; if (oldLoan(l)) pOld.push(l); else cp(l, l.amt); break;
      case 'cash': pCash.push(l); break;
      case 'bank': pBank.push(l); break;
      default: if (oldLoan(l)) pOld.push(l); else cp(l, l.amt);
    }
  }
  if (pOld.length) { let open = 0, close = 0; pOld.forEach(l => { const ro = l.ro || R(l.amt / oldTenor(l.amt)), v = Math.max(0, R(l.amt - ro * fr)); open += l.amt; close += v; y.lines.push(Object.assign({}, l, { amt: v, ro, src: 'proj', lock: false })); });
    const base = prev.roAvg || open, avg = (open + close) / 2, sec = pOld.some(l => l.sec === 'secured'); if (fr === 1) y.roAvg = avg; // interest follows the average balance of the year
    pOI.forEach(l => y.lines.push(Object.assign({}, l, { amt: base > 0 ? Math.round(l.amt * (fr < 1 ? fr * (open + close) / 2 / base : avg / base)) : 0, src: 'proj', lock: false, fix: true, lk: sec ? 'TL' : l.lk })));
  } else pOI.forEach(l => cp(l, l.amt * eJ(l), 1));
  if (cust.length) { const sN = sum(y.lines.filter(l => l.sec === 'sales').map(l => l.amt)), sP = sum(prev.lines.filter(l => l.sec === 'sales' && cust.indexOf(l) < 0).map(l => l.amt)), ratio = sP > 0 && sN > 0 ? sN / fr / sP : sf;
    cust.forEach(l => { if (l.rule === 'once') return; cp(l, l.rule === 'fixed' ? l.amt : l.rule === 'sales' ? l.amt * ratio : l.rule === 'pct' ? l.amt * (1 + (+l.rp || 0) / 100) : l.amt * eJ(l), 1); }); }
  const S = s => sum(y.lines.filter(l => l.sec === s).map(l => l.amt)), sales = S('sales'), dir = S('direct');
  let pur = 0;
  if (hasTr) {
    const pc = pr.openStock + pr.purchases + pr.direct - pr.closeStock, pgp = pr.sales ? 1 - pc / pr.sales : 0;
    const step = isProv ? 0 : (blank(A.gpStep) ? 0.1 : +A.gpStep) / 100 * (1 + jit('gp', 0.4));
    const gp = (blank(A.gp) ? pgp + step : +A.gp / 100 + step * (k - (A.prov ? 2 : 1))) + (tw.gp || 0) / 100, cogs = sales * (1 - gp) * (t1 && tw.dc ? tw.dc : 1);
    const sd = blank(A.stockDays) ? (pc > 0 ? pr.closeStock / pc * 365 : 0) : +A.stockDays;
    let close = rn(cogs / fr * sd / 365); const open = pr.closeStock; pur = rn(cogs - dir - open + close);
    if (pur < 0) { close -= pur; pur = 0; }
    y.lines.push({ id: 'openStock', key: 'openStock', sec: 'openStock', label: K.openStock[1], amt: open, src: 'proj' });
    y.lines.push({ id: 'closeStock', key: 'closeStock', sec: 'closeStock', label: K.closeStock[1], amt: close, src: 'proj' });
    distribute(pur, pPur, u, (l, v) => l ? Object.assign({}, l, { amt: v, src: 'proj', lock: false }) : { id: 'purch', key: 'purch', sec: 'purchases', label: 'Purchases', amt: v, src: 'proj' }).forEach(l => y.lines.push(l));
  }
  const revPrev = pr.revenue, revNew = sales + sum(y.lines.filter(l => l.sec === 'income' && /^svc/.test(l.key || '')).map(l => l.amt)) || sales || S('income');
  const dd = blank(A.debtorDays) ? (revPrev ? pr.debtors / revPrev * 365 : 0) : +A.debtorDays;
  distribute(rn(revNew / fr * dd / 365), pDeb, u, (l, v) => l ? Object.assign({}, l, { amt: v, src: 'proj', lock: false }) : { id: 'debtors', key: 'debtors', sec: 'debtors', label: K.debtors[1], amt: v, src: 'proj' }).forEach(l => y.lines.push(l));
  const cd = blank(A.creditorDays) ? (pr.purchases ? pr.creditors / pr.purchases * 365 : 0) : +A.creditorDays;
  distribute(rn(pur / fr * cd / 365), pCred, u, (l, v) => l ? Object.assign({}, l, { amt: v, src: 'proj', lock: false }) : { id: 'creditors', key: 'creditors', sec: 'curLiab', label: K.creditors[1], amt: v, src: 'proj' }).forEach(l => y.lines.push(l));
  y.fa = pr.fa.rows.map(b => ({ name: b.name, rate: b.rate, open: b.close, add1: 0, add2: 0, del: 0 }));
  if (fr < 1) y.months = Math.round(fr * 12);
  /* the asset is taken to be put to use when its loan starts: nothing is shown before that month, and a start from November on is under 180 days in the year, so half the rate */
  const mNow = Math.round(fr * 12), tl0 = sch.find(({ l }) => l.id === 'schTL' && (+l.fromYear || 0) === k), sm0 = tl0 ? +tl0.l.startMonth || 0 : 0, capex = sm0 >= mNow ? 0 : A.capex && +A.capex[k - 1] || 0, ak = sm0 >= 7 ? 'add2' : 'add1', cxB = (name, rate) => Object.assign({ name, rate, open: 0, add1: 0, add2: 0, del: 0 }, { [ak]: capex });
  const capB = capex && k === 1 && A.capexHead ? DEP_BLOCKS.find(b => b[0] === A.capexHead) : null; /* the kind of asset bought, chosen in EZ: it takes its own rate of depreciation */
  if (capB) { const b = y.fa.find(b => b.name === capB[0]); if (b) b[ak] += capex; else y.fa.push(cxB(capB[0], capB[1])); }
  else if (capex) { const b = y.fa.find(b => /plant|machin/i.test(b.name)) || y.fa.find(b => b.rate > 0); if (b) b[ak] += capex; else y.fa.push(cxB(DEP_BLOCKS[0][0], 15)); }
  if (fr < 1) { const d1 = faCalc(y.fa).rows; y.fa.forEach((b, i) => { b.manualDep = R(d1[i].dep * fr); }); } /* after the new asset is in, so its depreciation is for the months gone too */
  sch.forEach(({ l, s }) => { if (k < (+l.fromYear || 0)) return; const yy = s.Y[k]; if (!yy) return;
    let cl = yy.close, it = yy.int;
    if (fr < 1) { /* the months gone only, as per the schedule; a loan not yet taken is not shown */ const g1 = (+l.fromYear || 0) * 12 + (+l.startMonth || 0), g2 = k * 12 + mNow; if (g1 >= g2) return;
      if (l.kind === 'OD') it = R((+l.amount || 0) * (+l.rate || 0) / 100 * Math.min(mNow, g2 - g1) / 12); else { const w = s.rows.filter(q => q.g >= k * 12 && q.g < g2); it = sum(w.map(q => q.int)); cl = w.length ? w[w.length - 1].close : yy.open + yy.disb; } }
    if (cl > 0) y.lines.push({ id: 'loan:' + l.id, key: 'loan:' + l.id, sec: 'secured', label: l.name, amt: cl, src: 'proj', lk: l.kind, auto: 1 });
    if (it > 0) y.lines.push({ id: 'int:' + l.id, key: 'int:' + l.id, sec: 'indirect', label: 'Interest on ' + l.name, amt: it, src: 'proj', lk: l.kind, auto: 1 }); });
  const sl = schemeLines(c, k, fr < 1 ? sch.filter(({ l }) => (+l.fromYear || 0) * 12 + (+l.startMonth || 0) < k * 12 + mNow) : sch); sl.lines.forEach(l => y.lines.push(l));
  const fdPrev = sum(prev.lines.filter(l => l.key === 'fdAuto').map(l => l.amt)); if (fdPrev > 0) y.lines.push({ id: 'fdAutoInt', key: 'fdAutoInt', sec: 'income', label: 'Interest on Term Deposits', amt: rn(fdPrev * (+A.fdRate || 0) / 100 * fr), src: 'proj', auto: 1 });
  pBank.forEach(l => y.lines.push(Object.assign({}, l, { src: 'proj', lock: false, b0: l.amt })));
  y.cash0 = pCash.length ? pCash[0].amt : 0; pCash.forEach((l, i) => y.lines.push(Object.assign({}, l, { amt: i ? l.amt : 0, src: i ? 'proj' : 'plug', lock: false })));
  if (!pCash.length) y.lines.push({ id: 'cash', key: 'cash', sec: 'cash', label: K.cash[1], amt: 0, src: 'plug' });
  const bankLine = y.lines.find(l => l.src === 'plug' && l.sec === 'cash');
  // projections move upward and smoothly: each ordinary expense head stays between a small rise and a moderate rise over the previous year,
  // net profit is kept within the band (8% to 10% unless changed) and does not fall below the previous year; what the expense heads cannot carry comes from gross profit (stress tests are left alone)
  if (!(tw.sales || tw.exp || tw.gp || tw.dc || tw.rate)) {
    const adj = y.lines.filter(l => l.sec === 'indirect' && !l.auto && !l.fix && !l.rule && l.amt > 0), smooth = A.smooth !== false && fr === 1 && !prev.months && g >= 0 && xg >= 0;
    const loG = 1 + Math.min(0.02, xg / 2 || 0.01), hiG = 1 + Math.max(0.12, xg * 2.5), pv = id => { const x = prev.lines.find(q => q.id === id); return x ? +x.amt || 0 : 0; };
    const bd = adj.map(l => { const p = smooth ? pv(l.id) : 0; return p > 0 ? (drvOf(l) === 'sales' ? [rn(p * sf * 0.97), rn(p * sf * 1.03)] : [rn(p * loG), rn(p * hiG)]) : [rn(l.amt * 0.5), rn(l.amt * 1.5)]; });
    adj.forEach((l, i) => { l.amt = Math.min(bd[i][1], Math.max(bd[i][0], l.amt)); });
    if (nat !== 'A' && A.npBand !== false) { /* the 8% to 10% band is for a proprietorship; for a firm or company only the rule that profit does not fall is kept */ const r0 = compute(Object.assign({}, y, { partners: [], cap: { open: 0, add: 0, draw: 0 } }), Object.assign({}, c, { statusOv: 'proprietorship' })), rev = r0.revenue;
      if (rev > 0) { const fromAct = (c.baseKind || (c.mode === 'synth' ? 'Estimated' : 'Actual')) === 'Actual' && blank(A.npMin) && blank(A.npMax) /* books that are actual: profit starts from the actual figure and rises from there; it is not pulled to the 8% to 10% band unless the user sets one */, [lo, hi] = bandOn(c) && !fromAct ? npBand(c) : [0, 100], w = Math.min(0.6, (hi - lo) / 2), PP = 0, pEarn = pr.partners.length ? sum(pr.partners.map(p => p.int + p.rem + p.share)) : pr.np;
        const loE = Math.min(hi, Math.max(lo, smooth && pEarn > 0 ? pEarn * 1.02 / rev * 100 : 0)), pct = (r0.np - PP) / rev * 100, tgt = pct < loE ? Math.min(hi, loE + Math.abs(jit('npb', w))) : pct > hi ? Math.max(loE, hi - Math.abs(jit('npb', w))) : null;
        if (tgt != null) { const tot = sum(adj.map(l => l.amt)), delta = rn(r0.np - PP - tgt / 100 * rev), Tmin = sum(bd.map(b => b[0])), Tmax = sum(bd.map(b => b[1])), d1 = Math.min(Tmax, Math.max(Tmin, tot + delta)) - tot;
          if (d1 < 0 && tot > Tmin) adj.forEach((l, i) => { l.amt = rn(l.amt - (l.amt - bd[i][0]) * -d1 / (tot - Tmin)); });
          else if (d1 > 0 && Tmax > tot) adj.forEach((l, i) => { l.amt = rn(l.amt + (bd[i][1] - l.amt) * d1 / (Tmax - tot)); });
          const rem = delta - (sum(adj.map(l => l.amt)) - tot), pl = y.lines.filter(l => l.sec === 'purchases' && l.amt > 0), pt = sum(pl.map(l => l.amt)), tgl = pl.length && pt + rem > pt * 0.3 ? pl : adj, tt = sum(tgl.map(l => l.amt)); let acc = 0;
          if (rem && tgl.length && tt + rem > tt * 0.3) tgl.forEach((l, i) => { const v = i === tgl.length - 1 ? rem - acc : rn(rem * l.amt / tt); l.amt += v; acc += v; }); } } }
    /* an association: the surplus does not fall below the previous year (rule 10): ordinary expense heads give up what they can within their own range, then the members' income carries the rest */
    if (nat === 'A' && smooth && pr.np > 0) { const r0 = compute(y, c); let need = Math.ceil((pr.np - r0.np) / 10) * 10; if (need > 0) { const tot = sum(adj.map(l => l.amt)), Tmin = sum(bd.map(b => b[0])), cut = Math.min(need, Math.max(0, tot - Tmin)); if (cut > 0) { adj.forEach((l, i) => { l.amt = rn(l.amt - (l.amt - bd[i][0]) * cut / (tot - Tmin)); }); } const r1 = compute(y, c); need = Math.ceil((pr.np - r1.np) / 10) * 10; const inc = y.lines.filter(l => l.sec === 'income' && !l.nonop && l.amt > 0).sort((x, z) => z.amt - x.amt)[0]; if (need > 0 && inc && need <= inc.amt * 0.03) inc.amt += need; } }
  }
  // capital / partners
  const earn = pr.partners.length ? sum(pr.partners.map(p => p.int + p.rem + p.share)) : pr.np;
  const dpBase = Math.min(0.5, Math.max(0.25, earn > 0 ? pr.draw / earn : 0.4)) + jit('draw', 0.03), dp = nat === 'A' ? 0 : blank(A.drawPct) ? dpBase : +A.drawPct / 100;
  if (st === 'partnership' && pr.partners.length) {
    const trr = sum(pr.partners.map(p => p.ratio)) || 1;
    y.partners = pr.partners.map(p => ({ name: p.name, ratio: p.ratio, fixed: p.fixed, curOpen: p.curClose, add: R(sl.capAdd * p.ratio / trr), draw: 0, intRate: blank(p.intRate) ? p.intRate : p.intRate * fr, rem: rn(p.rem * fr), working: p.working }));
    const r0 = compute(y, c);
    if (A.remMax) { const t = sum(y.partners.map(p => p.rem)) || 1, mx = Math.floor(r0.maxRem / 1000) * 1000; y.partners.forEach(p => { p.rem = Math.floor(mx * p.rem / t / 100) * 100; }); }
    const r1 = compute(y, c); y.partners.forEach((p, i) => { const e = r1.partners[i].int + r1.partners[i].rem + r1.partners[i].share; p.draw = Math.min(rn(Math.max(0, e) * dp), Math.max(0, Math.floor(((+p.fixed || 0) + (+p.curOpen || 0) + (+p.add || 0) + e) / 10) * 10)); });
  } else { y.cap = { open: pr.capClose, add: sl.capAdd, draw: 0 }; const r1 = compute(y, c); y.cap.draw = Math.min(rn(Math.max(0, r1.np) * dp), Math.max(0, Math.floor((pr.capClose + sl.capAdd + r1.np) / 10) * 10)); /* never more than the capital there is to draw on */ }
  const r = compute(y, c), gap = r2(r.liab - r.assets);
  if (gap >= 0) { const capB = Math.max(50000, r.revenue / fr * 0.03) /* working cash kept in hand: well inside the level the checks call large */, ex = A.sweep !== true ? 0 : Math.floor((gap - capB) / 10000) * 10000; // deposits and the interest on them are carried as per the last actual figures; surplus cash is moved to new term deposits only when the user asks for it
    if (ex >= 50000) { const f = y.lines.find(l => l.key === 'fdAuto'); if (f) f.amt += ex; else y.lines.push({ id: 'fdAuto', key: 'fdAuto', sec: 'invest', label: 'Term Deposits with Bank', amt: ex, src: 'proj' }); bankLine.amt = r2(gap - ex); } else bankLine.amt = gap; } else coverShort(y, -gap, c);
  shiftPlug(y, c); y.r = compute(y, c);
  return y;
}
/* typed figures for a calculated year: loans, opening stock and the balancing figure are never typed; cash in hand rebalances */
/* deposits and the interest on them come only from the actual and provisional figures; in a projected year they are never typed or estimated */
const depOrInt = l => (l.sec === 'income' && (/^(fdInt|sbInt|fdAutoInt)$/.test(l.key || '') || INT_RE.test(l.label || '') || /^interest/i.test(l.label || ''))) || (l.sec === 'invest' && (l.key === 'fd' || FD_RE.test(l.label || '')));
function typedFixed(l, y) { return l.src === 'plug' || /^professional tax$/i.test(l.label || '') || l.key === 'odAuto' || l.sec === 'openStock' || !!l.auto || l.key === 'fdAuto' || !!l.ro || (!!y && y.kind === 'Projected' && (depOrInt(l) || l.sec === 'bank')); }
function typedYear(c, y, ov) { let ch = 0;
  y.lines.forEach(l => { const v = ov[l.id]; if (blank(v) || typedFixed(l, y)) return; y.calc = y.calc || {}; y.calc[l.id] = l.amt; l.amt = r2(+v || 0); l.src = 'typed'; ch++; });
  if (!ch) return; rebalance(y, c);
  shiftPlug(y, c); y.typed = ch; y.r = compute(y, c); }
function buildYears(c, tw) {
  tw = tw || {}; c.assum.prov = c.assum.years !== 0 && !c.assum.noProv; /* a new unit made in EZ has not begun, so it has no provisional year */ // the order is always: financial year, then the provisional year, then the projected years; with projected years set to none, only the financial year is prepared
  const A = c.assum, n = Math.min(10, Math.max(0, +A.years || 0)) + (A.prov ? 1 : 0);
  const sch = c.loans.map(l => ({ l, s: loanSched(Object.assign({}, l, { rate: (+l.rate || 0) + (tw.rate || 0) }), n + 2) }));
  const b = c.mode === 'synth' ? synth(c) : resolveBase(c, sch);
  if (c.mode === 'synth') (c.synth.extra || []).forEach(e => { const l = b.lines.find(x => x.key === e.id); if (l) { l.rule = e.rule; l.rp = e.rp; l.nonop = e.nonop; l.cust = 1; l.src = 'custom'; } });
  if (b.synth) shiftPlug(b, c); b.r = compute(b, c); const Y = [b];
  const stress = !!(tw.sales || tw.exp || tw.gp || tw.dc || tw.rate);
  for (let k = 1; k <= n; k++) { const yk = projectYear(c, Y[k - 1], k, sch, tw); if (A.projEdit && A.projOv && A.projOv[k] && !stress) typedYear(c, yk, A.projOv[k]); Y.push(yk); } /* a figure typed for a projected year (only when switched on) replaces the calculated one; the next year is built on it */
  const pm = provMonthsOf(c), ru = [1, 10, 100, 1000].indexOf(+A.round) >= 0 ? +A.round : 10, rn = x => Math.round((+x || 0) / ru) * ru; let part = null; if (A.prov && n && pm >= 1 && pm < 12) part = projectYear(c, Y[0], 1, sch, tw, pm / 12);
  /* the part-year (to the last month-end) follows the full provisional year: its profit is not below that year's profit for the months gone (rule 10); ordinary expense heads give up what they can, then purchases */
  if (part && !stress && Y[1] && Y[1].r) { try { part.r = compute(part, c); const want = Math.round(Y[1].r.np * pm / 12 / 10) * 10; let need = want - part.r.np;
    if (need > 0) { const keep = part.lines.map(l => Object.assign({}, l)), adj = part.lines.filter(l => l.sec === 'indirect' && !l.auto && !l.fix && !l.rule && l.amt > 0 && !/interest|depreciation/i.test(l.label || '')), tot = sum(adj.map(l => l.amt)), cut = Math.min(need, tot * 0.2);
      if (cut > 0) { adj.forEach(l => { l.amt = rn(l.amt - l.amt * cut / tot); }); } part.r = compute(part, c); need = want - part.r.np;
      if (need > 0) { const pl = part.lines.filter(l => l.sec === 'purchases' && l.amt > 0), pt = sum(pl.map(l => l.amt)), c2 = Math.min(need, pt * 0.05); if (c2 > 0) pl.forEach(l => { l.amt = rn(l.amt - l.amt * c2 / pt); }); }
      rebalance(part, c); part.r = compute(part, c);
      if (!(Math.abs(part.r.diff) < 0.5)) { part.lines = keep; rebalance(part, c); part.r = compute(part, c); } } } catch (e) { } }
  // provisional period: figures typed from the actual books replace the calculated ones (only when the switch is on); the bank balance then balances
  if (part && A.provEdit && A.provOv && !(tw.sales || tw.exp || tw.gp || tw.dc || tw.rate)) { let ch = 0;
    part.lines.forEach(l => { const v = A.provOv[l.id]; if (blank(v) || l.src === 'plug' || l.key === 'odAuto' || l.sec === 'openStock') return; part.calc = part.calc || {}; part.calc[l.id] = l.amt; l.amt = r2(+v || 0); l.src = 'actual'; ch++; });
    if (ch) { rebalance(part, c);
      part.r = compute(part, c); } }
  // provisional period: the bank balance is taken as per the passbook when it is entered; the difference is capital introduced or drawings
  if (part && !blank(A.provBank) && !(tw.sales || tw.exp || tw.gp || tw.dc || tw.rate)) { const bl = part.lines.find(l => l.sec === 'bank');
    if (bl) { /* bank as per the passbook; cash in hand balances; if cash cannot cover it, the rest is capital brought in */ bl.amt = r2(+A.provBank || 0); bl.src = 'passbook'; delete bl.b0; rebalance(part, c); const od = part.lines.find(l => l.key === 'odAuto'), d = od ? od.amt : 0; if (od) part.lines.splice(part.lines.indexOf(od), 1);
      if (part.partners && part.partners.length) { const tr = sum(part.partners.map(p => p.ratio)) || 1; let acc = 0; part.partners.forEach((p, i) => { const v = i === part.partners.length - 1 ? r2(d - acc) : Math.round(d * p.ratio / tr); acc += v; if (v >= 0) p.add = (p.add || 0) + v; else p.draw = (p.draw || 0) - v; }); }
      else if (part.cap) { if (d >= 0) part.cap.add = (part.cap.add || 0) + d; else part.cap.draw = (part.cap.draw || 0) - d; }
      part.r = compute(part, c); } }
  return { Y, sch, n, part };
}

/* ---------- aggregates for CMA / DSCR / ratios ---------- */
function agg(B, i) {
  const y = B.Y[i], r = y.r, L = y.lines, f = (p) => sum(L.filter(p).map(l => l.amt));
  const isTL = l => l.lk ? l.lk === 'TL' : !ODRE.test(l.label);
  const a = { label: y.label, kind: y.kind, sales: r.sales, revenue: r.revenue, income: r.income, openStock: r.openStock, purchases: r.purchases, direct: r.direct, closeStock: r.closeStock, gp: r.gp, dep: r.dep, np: r.np, npBefore: r.npBefore,
    partnerPay: r.totInt + r.totRem, capital: r.capitalTotal, unsecured: r.unsecured, creditors: r.creditors, otherCL: r2(r.curLiab - r.creditors), fa: r.fa.net, invest: r.invest, loansAdv: r.loansAdv, debtors: r.debtors, stock: r.closeStock, cash: r.cash, bank: r.bank, draw: r.draw, capAdd: r.capAdd, liab: r.liab, assets: r.assets };
  const fdCA = f(l => l.key === 'fdAuto'); a.bank = r2(a.bank + fdCA); a.invest = r2(a.invest - fdCA); // surplus term deposits with banks rank as current assets
  a.intTL = f(l => l.sec === 'indirect' && (l.lk === 'TL' || l.key === 'intLoan'));
  a.intOD = f(l => l.sec === 'indirect' && l.lk !== 'TL' && (l.lk === 'OD' || l.key === 'intOD')); /* one line of interest is counted once */
  a.tl = f(l => l.sec === 'secured' && isTL(l)); a.od = r2(r.secured - a.tl);
  a.indEx = r2(r.indirect - a.intTL - a.intOD);
  a.svc = r2(r.revenue - r.sales); a.otherInc = r2(r.income - a.svc);
  a.nonOpInc = f(l => l.sec === 'income' && l.nonop); a.nonOpExp = f(l => l.sec === 'indirect' && l.nonop); a.nonOp = r2(a.nonOpInc - a.nonOpExp); a.indEx = r2(a.indEx - a.nonOpExp); a.otherInc = r2(a.otherInc - a.nonOpInc); // kept out of operating profit and DSCR
  a.cogs = r2(r.openStock + r.purchases + r.direct - r.closeStock);
  a.tlPrin = 0; a.tlSub = 0; a.tlDisb = 0; a.cmNext = 0; /* the subsidy deposit set off against a loan (tlSub) is not an instalment the business pays, so it is no part of debt service */
  B.sch.forEach(({ l, s }) => { if (l.kind === 'OD' || i < (+l.fromYear || 0)) return; const yy = s.Y[i], nx = s.Y[i + 1]; if (yy) { a.tlPrin += yy.prin - (yy.sub || 0); a.tlSub += yy.sub || 0; a.tlDisb += yy.disb; } if (nx) a.cmNext += nx.prin - (nx.sub || 0); });
  /* a loan that starts in the next year, but is already in the books: the amount due within 12 months is its first year's principal, not the run-off guess */
  a.cmFromSch = 0; B.sch.forEach(({ l, s }) => { if (l.kind === 'OD' || !l.link || !(i < (+l.fromYear || 0)) || +l.fromYear !== i + 1) return; const nx = s.Y[i + 1]; if (nx) a.cmFromSch += nx.prin; });
  a.roPrin = 0; a.roNext = 0; L.forEach(l => { if (l.sec !== 'secured') return; const ro = l.ro || (oldLoan(l) ? R(l.amt / oldTenor(l.amt)) : 0); if (!ro) return; const p0 = i > 0 && l.ro ? B.Y[i - 1].lines.find(x => x.id === l.id) : null; if (p0) a.roPrin += Math.max(0, p0.amt - l.amt); a.roNext += Math.min(ro, l.amt); }); a.tlPrin += a.roPrin; a.cmNext += a.roNext; /* loans in the books without a schedule: the yearly run-off is debt service too */
  if (a.cmFromSch > 0) a.cmNext = Math.max(0, a.cmNext - a.roNext) + a.cmFromSch; a.cmNext = Math.min(a.cmNext, a.tl);
  a.ca = r2(a.debtors + a.stock + a.cash + a.bank); a.cl = r2(a.creditors + a.otherCL + a.od);
  a.pbdit = r2(a.np + a.dep + a.intTL + a.intOD);
  a.service = r2(a.tlPrin + a.intTL); a.accr = r2(a.np - a.nonOp + a.dep + a.intTL);
  a.dscr = a.service > 0 ? a.accr / a.service : null;
  a.varCost = a.cogs; a.fixCost = r2(r.indirect - a.nonOpExp + r.dep + a.partnerPay);
  const contrib = a.revenue - a.varCost; a.bep = contrib > 0 ? a.fixCost / contrib * a.revenue : null; a.cashBep = contrib > 0 ? (a.fixCost - a.dep) / contrib * a.revenue : null;
  return a;
}
function dscrSet(B) {
  const all = B.Y.map((y, i) => agg(B, i)), rows = all.filter((a, i) => a.service > 0 && (i > 0 || B.Y[0].synth || B.sch.some(x => (+x.l.fromYear || 0) === 0 && x.l.kind !== 'OD')));
  const tA = sum(rows.map(a => a.accr)), tB = sum(rows.map(a => a.service));
  return { rows, min: rows.length ? Math.min(...rows.map(a => a.dscr)) : null, avg: tB ? tA / tB : null };
}
function irr(cf) { let lo = -0.95, hi = 5; const f = r => cf.reduce((s, v, t) => s + v / Math.pow(1 + r, t), 0); if (f(lo) * f(hi) > 0) return null; for (let i = 0; i < 90; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; }
const npv = (rate, cf) => cf.reduce((s, v, t) => s + v / Math.pow(1 + rate, t), 0);

/* ---------- cross-statement audit ---------- */
/* common-sense checks on what has been entered, for every year and the provisional period: each figure is read against what gives rise to it */
function entryChecks(c, B) { const out = [], add = (s, t, d) => out.push([s, t, d]), nat = natureOf(c), ys = B.Y.map((y, i) => ({ y, p: i ? B.Y[i - 1] : null, f: 1, lb: y.label })); if (B.part) ys.push({ y: B.part, p: B.Y[0], f: (B.part.months || 12) / 12, lb: 'the ' + B.part.months + ' months of ' + B.part.label });
  ys.forEach(({ y, p, f, lb }) => { const r = y.r, rev = r.revenue || 0, pur = r.purchases || 0, cogs = (r.openStock || 0) + pur + (r.direct || 0) - (r.closeStock || 0), avail = (r.openStock || 0) + pur + (r.direct || 0), trade = nat !== 'A' && (pur > 0 || r.closeStock > 0 || r.openStock > 0);
    if (rev <= 0 && (pur > 0 || r.indirect > 0)) add('warn', 'No sales or receipts but costs are entered - ' + lb, 'Purchases ' + inr(pur) + ' and expenses ' + inr(r.indirect || 0) + ' stand against nil income.');
    if (trade && rev > 0 && pur > rev) add('warn', 'Purchases exceed sales - ' + lb, 'Purchases ' + inr(pur) + ' against sales ' + inr(rev) + '. This holds only where stock has been built up: opening stock ' + inr(r.openStock || 0) + ', closing stock ' + inr(r.closeStock || 0) + '.');
    if (trade && rev > 0 && r.gp < 0) add('err', 'Gross loss - ' + lb, 'Cost of goods sold ' + inr(cogs) + ' is more than sales ' + inr(rev) + '. Check purchases, direct expenses and closing stock.');
    if (trade && r.closeStock > avail + 0.5) add('err', 'Closing stock is more than the goods available - ' + lb, 'Closing stock ' + inr(r.closeStock) + ' against opening stock, purchases and direct expenses of ' + inr(avail) + '.');
    else if (trade && cogs > 0 && r.closeStock > cogs / f * 0.5) add('warn', 'Closing stock is more than six months of consumption - ' + lb, 'Closing stock ' + inr(r.closeStock) + ' against cost of goods sold ' + inr(cogs) + '.');
    if (rev > 0 && r.debtors > rev / f) add('warn', 'Receivables exceed a full year of sales - ' + lb, 'Receivables ' + inr(r.debtors) + ' against sales ' + inr(rev) + '.');
    if (pur > 0 && r.creditors > pur / f) add('warn', 'Creditors exceed a full year of purchases - ' + lb, 'Creditors ' + inr(r.creditors) + ' against purchases ' + inr(pur) + '.');
    if (pur <= 0 && r.creditors > 0 && trade) add('warn', 'Creditors without purchases - ' + lb, 'Sundry creditors ' + inr(r.creditors) + ' stand though no purchases are entered.');
    if (rev <= 0 && r.debtors > 0 && !p) add('info', 'Receivables without sales - ' + lb, 'Receivables ' + inr(r.debtors) + ' stand though no sales are entered.');
    if (rev > 0 && r.cash > rev / f / 6) add('warn', 'Cash in hand is high - ' + lb, 'Cash ' + inr(r.cash) + ' is more than two months of sales (' + inr(rev) + ' for the period).');
    if (rev > 0) y.lines.filter(l => l.sec === 'indirect' && l.amt > rev).forEach(l => add('warn', l.label + ' exceeds the income - ' + lb, inr(l.amt) + ' against income of ' + inr(rev) + '.'));
    if (p) y.lines.filter(l => l.amt < 0 && l.sec !== 'bank').forEach(l => add('warn', 'Negative amount - ' + l.label + ' (' + lb + ')', inr(l.amt) + '. A contra balance usually belongs on the other side.'));
    if (p && f === 1 && trade && rev > 0 && p.r.revenue > 0) { const g1 = p.r.gp / p.r.revenue * 100, g2 = r.gp / rev * 100; if (Math.abs(g2 - g1) > 5) add('warn', 'Gross profit ratio moves sharply - ' + lb, g1.toFixed(1) + '% in ' + p.label + ', ' + g2.toFixed(1) + '% in ' + y.label + '.');
      if (rev < p.r.revenue) add('warn', 'Sales fall - ' + lb, inr(p.r.revenue) + ' in ' + p.label + ', ' + inr(rev) + ' in ' + y.label + '.'); }
    if (p && f === 1 && r.capitalTotal > 0 && r.draw > Math.max(0, r.npBefore) + (r.capOpen || 0) * 0.5 && r.draw > 0 && nat !== 'A') add('warn', 'Drawings are heavy - ' + lb, 'Drawings ' + inr(r.draw) + ' against profit of ' + inr(r.npBefore) + '.'); });
  /* general tests that go by the nature (section) of an item, not its name, so a head added later is covered too */
  const BSG = /^(unsecured|curLiab|invest|loansAdv|cash|debtors)$/, PLG = /^(direct|indirect|income)$/, seen = new Set();
  ys.forEach(({ y, p, f, lb }) => { const r = y.r, rev = r.revenue || 0, tot = Math.max(r.assets || 0, r.liab || 0), floor = Math.max(10000, rev * 0.005);
    y.lines.forEach(l => { if (typedFixed(l) || l.sec === 'secured' || l.sec === 'bank') return; const a = +l.amt || 0;
      if (!isFinite(a)) { add('err', 'Not a number - ' + l.label + ' (' + lb + ')', 'The amount entered cannot be read as a figure.'); return; }
      if (rev > 0 && l.sec === 'direct' && a > rev) add('warn', l.label + ' exceeds the income - ' + lb, inr(a) + ' against income of ' + inr(rev) + '.');
      if (rev > 0 && l.sec === 'income' && a > rev && !seen.has('i' + l.id)) { seen.add('i' + l.id); add('warn', l.label + ' is more than the main income - ' + lb, inr(a) + ' against ' + inr(rev) + '. If this is the main activity it belongs under sales or receipts.'); }
      if (BSG.test(l.sec) && l.key !== 'creditors' && tot > 0 && a > tot * 0.5 && !seen.has('s' + l.id)) { seen.add('s' + l.id); add('info', l.label + ' is more than half of the Balance Sheet - ' + lb, inr(a) + ' out of a total of ' + inr(tot) + '.'); }
      if (p && f === 1 && l.src !== 'typed') { const q = p.lines.find(x => x.id === l.id); if (q && q.amt > 0 && Math.abs(a - q.amt) > floor && (a > q.amt * 2 || a < q.amt * 0.5) && (PLG.test(l.sec) || BSG.test(l.sec) || l.sec === 'sales' || l.sec === 'purchases')) add('warn', l.label + ' moves sharply - ' + lb, inr(q.amt) + ' in ' + p.label + ', ' + inr(a) + ' in ' + y.label + '.'); } });
    if (f === 1 && tot > 0) { const ag = agg(B, y.idx || 0), ca = ag.ca, cl = r2(ag.cl + ag.cmNext) /* as in Form III and Bank check: instalments due in the next year are current liabilities */, tol = (r.liab || 0) - (r.capitalTotal || 0);
      if (cl > 0 && ca < cl) add('warn', 'Current liabilities exceed current assets - ' + lb, 'Current assets ' + inr(ca) + ' against current liabilities ' + inr(cl) + (ag.cmNext > 0 ? ', instalments due in the next year included' : '') + ' (current ratio ' + (ca / cl).toFixed(2) + ').');
      if (r.capitalTotal > 0 && tol > r.capitalTotal * 4) add('warn', 'Outside liabilities are more than four times the capital - ' + lb, 'Outside liabilities ' + inr(tol) + ' against capital ' + inr(r.capitalTotal) + '.'); } });
  /* the same remark in several years is said once */
  const grp = new Map(); out.forEach(x => { const i = x[1].lastIndexOf(' - '), k = x[0] + '|' + (i > 0 ? x[1].slice(0, i) : x[1]); if (!grp.has(k)) grp.set(k, []); grp.get(k).push(x); });
  return [...grp.values()].map(g => g.length === 1 ? g[0] : [g[0][0], g[0][1] + ' and ' + (g.length - 1) + (g.length === 2 ? ' more period' : ' more periods'), g[0][2] + ' Also: ' + g.slice(1).map(x => x[1].slice(x[1].lastIndexOf(' - ') + 3)).join(', ') + '.']); }
function audit(c, B) {
  const out = [], add = (sev, t, d) => out.push({ sev, t: ieWord(t, c), d: ieWord(d, c) }), y = B.Y[0]; B.Y.forEach((yy, i) => { if (!i || !yy.typed) return; const pv = B.Y[i - 1], big = []; yy.lines.filter(l => l.src === 'typed' && /^(sales|income|direct|indirect|purchases)$/.test(l.sec)).forEach(l => { const p = pv.lines.find(x => x.id === l.id); if (p && p.amt > 0 && (l.amt < p.amt * 0.7 || l.amt > p.amt * 1.5)) big.push(l.label + ' ' + inr(p.amt) + ' to ' + inr(l.amt)); }); add('info', 'Typed figures in ' + yy.label, yy.typed + (yy.typed === 1 ? ' figure was' : ' figures were') + ' typed over the calculated ones on Books; cash in hand was worked out again.'); if (false) add('warn', 'Net profit falls in ' + yy.label + ' after the typed figures', inr(pv.r.np) + ' in ' + pv.label + ', ' + inr(yy.r.np) + ' in ' + yy.label + '. A lender will ask why.'); if (big.length) add('warn', 'Typed figures move sharply in ' + yy.label, big.slice(0, 4).join('; ') + '.'); }); if (natureOf(c) !== 'A' && B.Y.some(q => q.typed)) B.Y.forEach((yy, i) => { if (i && (yy.typed || B.Y[i - 1].typed) && yy.r.np < B.Y[i - 1].r.np) add('warn', 'Net profit falls in ' + yy.label + ' (typed figures)', inr(B.Y[i - 1].r.np) + ' in ' + B.Y[i - 1].label + ', ' + inr(yy.r.np) + ' in ' + yy.label + '. A lender will ask why.'); }); entryChecks(c, B).forEach(x => add(x[0], x[1], x[2]));
  /* continuity between the periods: an item (bank account, deposit, customer, supplier, advance, income or expense head) shown in one period
     and not in another, in any combination of actual, provisional and projected. It may be genuine (a new account opened, a new customer or
     supplier, a head that stopped), so it is a caution and not an error. Loans begin and end by their repayment schedule, and the balancing
     bank balance and stock follow from the rest, so those are left out. */
  if (B.Y.length > 1) { const P = B.Y, lab = yy => (yy.kind === 'Provisional' ? 'Provisional ' : '') + yy.label, seen = new Map();
    const what = s => s === 'bank' ? 'bank account' : s === 'invest' ? 'deposit or investment' : s === 'debtors' ? 'customer balance' : s === 'curLiab' ? 'supplier balance or liability' : s === 'loansAdv' ? 'advance or deposit given' : /^(sales|income)$/.test(s) ? 'income head' : 'expense head';
    P.forEach((yy, i) => yy.lines.forEach(l => { if (/^(secured|unsecured|openStock|closeStock|capital|cash)$/.test(l.sec) || l.sec === 'bank' || l.key === 'odAuto' || /^int:/.test(l.key || '') || l.key === 'intLoan' || l.key === 'intOD' /* interest on a loan follows its schedule: the book line is replaced by the scheduled one, and ends with it */ || l.key === 'fdAuto' /* surplus moved to term deposits because the user ticked it */ || /^interest on .*deposit/i.test(l.label) /* follows the deposit */) return; const one = /^(sales|purchases)$/.test(l.sec), k = one ? l.sec : l.sec + '|' + String(l.label).trim().toLowerCase(); /* turnover and purchases are read as a whole, other heads by name */ if (!seen.has(k)) seen.set(k, { label: one ? (l.sec === 'sales' ? 'Sales' : 'Purchases') : l.label, sec: l.sec, on: P.map(() => false) }); if (Math.abs(+l.amt || 0) >= 1) seen.get(k).on[i] = true; }));
    const span = a => a.length > 2 && a.every((v, j) => !j || v === a[j - 1] + 1) ? lab(P[a[0]]) + ' to ' + lab(P[a[a.length - 1]]) : a.map(j => lab(P[j])).join(', ');
    const gaps = []; seen.forEach(s => { const yes = [], no = []; s.on.forEach((v, j) => (v ? yes : no).push(j)); if (yes.length && no.length) gaps.push(s.label + ' (' + what(s.sec) + '): shown in ' + span(yes) + ', not in ' + span(no)); });
    if (gaps.length) add('warn', gaps.length === 1 ? 'An item is not in every period' : gaps.length + ' items are not in every period', gaps.slice(0, 8).join('; ') + (gaps.length > 8 ? '; and ' + (gaps.length - 8) + ' more' : '') + '. This can be genuine, such as a new bank account or deposit opened, a new customer or supplier, or a head that has stopped. If so, keep the basis ready and add the name under Schedules; if not, correct the entry.'); }
  if (typeof dpCalc === 'function') { const dm = dpCalc(c, B), over = B.Y.map((y, i) => agg(B, i)).filter(a => a.od > 0 && a.od > dm.dp(a) + 1); if (over.length) add('warn', 'Working capital borrowings exceed the drawing power', over[0].label + (over.length > 1 ? ' and ' + (over.length - 1) + ' more' : '') + ': the limit is more than paid stock and receivables support after margins of ' + dm.s + '% and ' + dm.d + '%. See CMA, Form V.'); } const _y0 = 0, r = y.r, L = y.lines, has = k => sum(L.filter(l => l.key === k).map(l => l.amt)), st = statusOf(c), ind = getInd(c), nat = natureOf(c);
  B.Y.forEach(yy => { if (Math.abs(yy.r.diff) >= 0.01) add('err', 'Balance Sheet does not tally - ' + yy.label, 'Liabilities ' + inr(yy.r.liab, 1) + ' vs Assets ' + inr(yy.r.assets, 1) + '; difference ' + inr(yy.r.diff, 1) + '.'); });
  if (B.Y.every(yy => Math.abs(yy.r.diff) < 0.01)) add('ok', 'Balance Sheet tallies in all ' + B.Y.length + ' year(s)', 'Liabilities equal Assets to the rupee from ' + B.Y[0].label + ' to ' + B.Y[B.Y.length - 1].label + '.');
  B.Y.forEach(yy => { if (yy.r.cash < 0) add('err', 'Negative cash in hand - ' + yy.label, 'Cash ' + inr(yy.r.cash) + '. Check unrecorded receipts or drawings.');
    { const ch = sum(yy.lines.filter(l => l.sec === 'cash').map(l => l.amt)), rv = (yy.r && (yy.r.revenue || yy.r.sales)) || 0; if (yy.kind !== 'Actual' && ch > Math.max(200000, rv * 0.05)) add('warn', 'Cash in hand is large - ' + yy.label, 'Cash in hand of ' + inr(ch) + ' is the balancing figure of this year. A bank will ask why so much is held in cash: raise the drawings, or tick the option under Assumptions to move surplus to term deposits.'); }
    yy.lines.filter(l => l.sec === 'bank' && l.amt < 0).forEach(l => add('warn', 'Bank balance is negative - ' + yy.label, l.label + ' ' + inr(l.amt) + '. A credit balance is an overdraft: show under Secured Loans.'));
    if (yy.r.capitalTotal < 0) add('err', 'Negative capital - ' + yy.label, 'Closing capital ' + inr(yy.r.capitalTotal) + '. Review drawings or losses.'); });
  if (r.capOpen < 0) add('warn', 'Opening capital is negative', 'Derived opening capital ' + inr(r.capOpen) + '. Lock a realistic opening capital or correct the asset/liability anchors.');
  // later years: interest on term deposits must agree with the deposits held at the start of that year
  B.Y.forEach((yy, i) => { if (!i) return; const P = B.Y[i - 1].lines, isI = l => l.sec === 'income' && (/^(fdInt|fdAutoInt)$/.test(l.key || '') || (FD_RE.test(l.label || '') && /interest/i.test(l.label || ''))), isD = l => l.sec !== 'income' && l.sec !== 'indirect' && !/subsid/i.test(l.label || '') && (/^(fd|fdAuto)$/.test(l.key || '') || FD_RE.test(l.label || ''));
    const ii = sum(yy.lines.filter(isI).map(l => l.amt)), dd = sum(P.filter(isD).map(l => l.amt)), rt = dd > 0 ? ii / dd * 100 : 0;
    if (ii > 0 && dd <= 0) add('warn', 'Interest on term deposits without a deposit (' + yy.label + ')', 'Interest of ' + inr(ii) + ' is shown but no term deposit stands at the start of the year.');
    else if (dd > 0 && (rt < 2 || rt > 12)) add('warn', 'Interest on term deposits does not agree with the deposits (' + yy.label + ')', 'Interest ' + inr(ii) + ' on deposits of ' + inr(dd) + ' works out to ' + rt.toFixed(1) + '% a year.'); });
  const fdI = has('fdInt'), fd = has('fd'), sbI = has('sbInt'), ra = has('rentAdv'), rent = has('rent');
  if (fdI > 0 && !fd) add('warn', 'FD interest without a Fixed Deposit asset', 'Interest on FD ' + inr(fdI) + ' is in income but no Fixed Deposit appears under Investments.');
  if (fd > 0 && !fdI) add('warn', 'Fixed Deposit without FD interest', 'FD of ' + inr(fd) + ' on the Balance Sheet but no interest income is recognised (accrued interest missing?).');
  if (fd > 0 && fdI > 0 && (fdI / fd > 0.11 || fdI / fd < 0.025)) add('info', 'FD interest yield looks unusual', 'Interest ' + inr(fdI) + ' on FD ' + inr(fd) + ' = ' + (fdI / fd * 100).toFixed(1) + '%. Check part-year deposits or accrual.');
  if (sbI > 0 && !r.bank && !L.some(l => l.sec === 'bank')) add('warn', 'Savings interest without a bank account', 'SB interest ' + inr(sbI) + ' is in income but no bank balance is on the Balance Sheet.');
  { /* a rental advance is read by its side: paid to a landlord (asset) goes with rent expense; received from a tenant (liability) goes with rental income */
    const RA = /rent(al)?\s*(advance|deposit)|shop deposit|advance.*(rent|landlord|tenant)|deposit.*(landlord|tenant)/i, amt = p => sum(L.filter(p).map(l => +l.amt || 0));
    const paid = amt(l => /^(loansAdv|invest)$/.test(l.sec) && (l.key === 'rentAdv' || RA.test(l.label || ''))), recd = amt(l => /^(curLiab|unsecured)$/.test(l.sec) && RA.test(l.label || ''));
    const rentEx = amt(l => /^(indirect|direct)$/.test(l.sec) && (l.key === 'rent' || /\brent\b|lease/i.test(l.label || ''))), rentIn = amt(l => l.sec === 'income' && /\brent|lease/i.test(l.label || ''));
    if (paid > 0 && !rentEx) add('warn', 'Rental advance paid without rent expense', 'Rental advance ' + inr(paid) + ' paid to a landlord is shown as an asset, but no Rent is charged as an expense in the year.');
    if (recd > 0 && !rentIn) add('warn', 'Rental advance received without rental income', 'Rental advance ' + inr(recd) + ' received from a tenant is shown as a liability, but no rental income is shown in the year.'); }
  if (rent > 0 && !ra) add('info', 'Rent paid without a rental advance', 'Rent ' + inr(rent) + ' is charged; confirm whether a shop deposit / advance exists.');
  if (ra > 0 && rent > 0) { const m = ra / (rent / 12); if (m < 2 || m > 18) add('info', 'Rental advance to rent ratio', 'Advance equals ' + m.toFixed(1) + ' months of rent; typical range is 3 to 12 months.'); }
  const a0 = agg(B, 0);
  if (a0.intTL + a0.intOD > 0 && !r.secured && !r.unsecured) add('warn', 'Loan interest without a loan liability', 'Interest ' + inr(a0.intTL + a0.intOD) + ' is charged but no loan appears on the Balance Sheet.');
  if (r.secured > 0 && a0.intTL + a0.intOD === 0) add('warn', 'Secured loan without interest', 'Secured loans ' + inr(r.secured) + ' but no loan/OD interest in the Profit & Loss side. Split EMIs into principal and interest.');
  if (has('procFee') > 0 && !r.secured) add('info', 'Processing fee without a loan', 'Loan processing charges are booked but no loan liability exists.');
  const depB = has('depBooks');
  if (depB > 0) add('err', 'Depreciation counted twice', 'A depreciation expense ledger of ' + inr(depB) + ' exists in addition to the WDV schedule charge of ' + inr(r.dep) + '. Remove one.');
  r.fa.rows.filter(b => b.rate > 0 && b.gross > 0 && !b.dep).forEach(b => add('warn', 'No depreciation on ' + b.name, 'Block value ' + inr(b.gross) + ' at ' + b.rate + '% shows nil depreciation.'));
  r.fa.rows.filter(b => b.gross < -0.5).forEach(b => add('err', 'Deletions are more than the block - ' + b.name, 'The block is short by ' + inr(-b.gross) + '. Its written down value is nil, not negative: the excess is a short-term capital gain (' + (parseInt(c.fy, 10) >= 2026 ? 'Sec 74, Income-tax Act 2025; Sec 50 of the 1961 Act' : 'Sec 50, Income-tax Act 1961') + '). Enter deletions only up to the value of the block, and show the excess of ' + inr(-b.gross) + ' as profit on sale of asset under Other Income, as a one-time head.'));
  if (y.depNote) add('info', 'Depreciation taken from the schedule', y.depNote);
  /* books read from TallyPrime: nothing may hide a difference (stock, surplus brought forward, cash in hand, Tally's own opening balances) */
  if (y.tallyChk && c.mode !== 'synth' && (c.baseKind || 'Actual') === 'Actual') { const tk = y.tallyChk, st = tk.stock, rr = y.r, I = v => inr(v, 1), nz = v => Math.abs(v) >= 1, cashNow = sum(y.lines.filter(l => l.sec === 'cash').map(l => l.amt));
    const fs = o => o ? 'opening ' + I(o.open) + ', closing ' + I(o.close) : 'none found';
    if (st && st.differ) add('warn', 'Stock in Tally: the figures differ', 'Stock ledger: ' + fs(st.ledger) + '. Stock items: ' + fs(st.items) + '. Tally\'s own Profit & Loss: ' + fs(st.pl) + '. Used in the books: ' + st.used + ' (Tally\'s Profit & Loss works from the stock items, so a typed stock ledger can hide the real stock).');
    if (tk.pl && nz(tk.pl.open)) add('info', 'Surplus brought forward is in capital', 'Opening balance of Profit & Loss A/c ' + I(tk.pl.open) + (tk.sbShared ? ' is shared among the partners\' current accounts in the profit ratio; change it if the partners hold it differently' : ' is in opening capital') + '. Its closing balance in Tally (' + I(tk.pl.close) + ') already holds this year\'s profit and the change in stock, so it is not added again.');
    if (tk.pl && Math.abs(tk.pl.close - (tk.pl.open + rr.np)) >= 1) add('warn', 'Profit in Tally differs from the profit worked out', 'Tally\'s Profit & Loss A/c closes at ' + I(tk.pl.close) + '; its opening ' + I(tk.pl.open) + ' plus the profit worked out here ' + I(rr.np) + ' is ' + I(tk.pl.open + rr.np) + '; difference ' + I(tk.pl.close - tk.pl.open - rr.np) + '. Likely reasons: the stock figures above, profit appropriated through the Profit & Loss A/c, or a ledger that is not read.');
    if (tk.diffOpen && tk.diffOpen.amt >= 1) add('warn', 'Tally\'s own opening balances do not agree', 'Tally shows a Difference in opening balances of ' + I(tk.diffOpen.amt) + ' ' + tk.diffOpen.side + '. It is a fault in Tally\'s opening balances, so it is not posted here and the Balance Sheet cannot tally by this amount until the opening balances are corrected in Tally.');
    if (tk.unmapped) add('warn', tk.unmapped.n + ' ledger(s) in Tally were not read', 'These sit in groups the tool does not map: ' + tk.unmapped.names.join(', ') + (tk.unmapped.n > 6 ? ' and ' + (tk.unmapped.n - 6) + ' more' : '') + '; net balance ' + I(tk.unmapped.net) + '. Put them under a standard Tally group.');
    if (!tk.pl && nz(rr.diff)) add('warn', 'Profit & Loss A/c was not read from Tally', 'Surplus brought forward is not in capital. If this company has one, it is the likely reason the Balance Sheet does not tally.');
    if (nz(rr.diff)) { const why = []; if (tk.diffOpen && tk.diffOpen.amt >= 1) why.push('Tally\'s own opening balances do not agree (' + I(tk.diffOpen.amt) + ')'); if (tk.unmapped) why.push(tk.unmapped.n + ' ledger(s) not read (' + I(tk.unmapped.net) + ')'); if (tk.pl && Math.abs(tk.pl.close - tk.pl.open - rr.np) >= 1) why.push('profit in Tally differs from the profit worked out (' + I(tk.pl.close - tk.pl.open - rr.np) + ')'); if (!tk.pl) why.push('Profit & Loss A/c not read'); if (st && st.differ) why.push('stock figures differ in Tally');
      add('warn', 'Cash in hand does not agree with Tally', 'Tally\'s cash ledgers total ' + I(tk.cashTally) + (Math.abs(cashNow - tk.cashTally) >= 1 ? ' (books now ' + I(cashNow) + ')' : '') + '. For the Balance Sheet to tally, cash in hand would have to be ' + I(cashNow + rr.diff) + ', a difference of ' + I(rr.diff) + '. Likely reason: ' + (why.length ? why.join('; ') : 'no single cause found; check the figures above against Tally') + '. Nothing has been pushed into cash to hide it.'); }
    if (tk.personal && tk.personal.length) add('info', 'Personal ledgers taken as drawings', tk.personal.map(p => p.name + ' ' + I(p.amt) + ' (to ' + p.to + ')').join('; ') + '. They are not partners and carry no profit share; they are put against the partner named in the ledger, or the first partner when no name is given.'); }
  for (let i = 1; i < B.Y.length; i++) if (Math.abs(B.Y[i].r.openStock - B.Y[i - 1].r.closeStock) >= 1) add('err', 'Opening stock ≠ previous closing stock - ' + B.Y[i].label, inr(B.Y[i].r.openStock) + ' vs ' + inr(B.Y[i - 1].r.closeStock) + '.');
  if (c.prior && !blank(c.prior.closeStock) && Math.abs(c.prior.closeStock - r.openStock) >= 1) add('warn', 'Opening stock differs from last year\'s closing stock', 'Books ' + inr(r.openStock) + ' vs prior-year closing ' + inr(c.prior.closeStock) + '.');
  if (c.prior && !blank(c.prior.capital) && Math.abs(c.prior.capital - r.capOpen) >= 1) add('warn', 'Opening capital differs from last Balance Sheet', 'Books ' + inr(r.capOpen) + ' vs prior-year closing capital ' + inr(c.prior.capital) + '.');
  if (st === 'partnership') {
    r.partners.filter(p => p.intRate > 12).forEach(p => add('warn', 'Interest on capital above 12% - ' + p.name, 'Rate ' + p.intRate + '%. The excess over 12% simple interest is beyond the limit in ' + SEC40(c) + '.'));
    if (r.totRem > r.maxRem) add('warn', 'Partners\' remuneration exceeds the limit in ' + SEC40(c), 'Paid ' + inr(r.totRem) + ' against a maximum of ' + inr(r.maxRem) + ' on book profit of ' + inr(r.bookProfit) + '.');
    else if (r.partners.length) add('ok', 'Partners\' remuneration within the limit in ' + SEC40(c), 'Paid ' + inr(r.totRem) + '; maximum ' + inr(r.maxRem) + ' on book profit of ' + inr(r.bookProfit) + '.');
    const tr = sum(r.partners.map(p => p.ratio)); if (r.partners.length && Math.abs(tr - 100) > 0.01) add('err', 'Profit sharing ratios do not total 100%', 'Total is ' + tr + '%.');
  }
  (c.docs || []).forEach(d => { const F = k => { const f = (d.fields || []).find(f => f.k === k); return f ? f.v : null; };
    if (d.type === 'cashLedger' || d.type === 'creditLedger') { const key = d.type === 'cashLedger' ? 'ecl' : 'ecrl', v = num(F('closing')), to = F('to') || '';
      if (to && !/^31\/03\//.test(to)) add('warn', d.name + ': period does not end on 31 March', 'Ledger period ends ' + to + '. The Balance Sheet needs the 31 March closing balance.');
      if (Math.abs(v - has(key)) >= 1) add('warn', K[key][1] + ' differs from the portal', 'Portal closing ' + inr(v) + ' vs Balance Sheet ' + inr(has(key)) + ' (' + d.name + ').'); }
    if (d.type === 'challan' && num(F('ignored')) > 0) add('info', d.name + ': unpaid challans ignored', F('ignored') + ' CPIN(s) with no deposit date were excluded; ' + F('count') + ' paid challan(s) total ' + inr(num(F('paid'))) + '.');
    if (d.type === 'ais') { const t = num(F('tds')); if (t > 0 && Math.abs(t - has('tds')) >= 1) add('warn', 'TDS as per AIS not on the Balance Sheet', 'AIS TDS ' + inr(t) + ' vs TDS Receivable ' + inr(has('tds')) + '.');
      const fi = num(F('fdInt')), si = num(F('sbInt')); if (fi > 0 && Math.abs(fi - fdI) >= 1) add('warn', 'FD interest differs from AIS', 'AIS ' + inr(fi) + ' vs books ' + inr(fdI) + '.'); if (si > 0 && Math.abs(si - sbI) >= 1) add('warn', 'SB interest differs from AIS', 'AIS ' + inr(si) + ' vs books ' + inr(sbI) + '.');
      if (num(F('inactive')) > 0) add('info', d.name + ': inactive AIS rows ignored', F('inactive') + ' row(s) marked Inactive were excluded to avoid double counting.'); }
    if (d.type === 'gstr3b') { const it = num(F('inelig')), lf = num(F('lateFee')) + num(F('interest')); if (it > 0 && !has('itcWO')) add('warn', 'Ineligible ITC not charged to P&L', d.name + ' shows ineligible ITC of ' + inr(it) + '.'); if (lf > 0 && !has('gstFee')) add('warn', 'GST late fee / interest not charged to P&L', d.name + ' shows ' + inr(lf) + '.'); } });
  L.filter(l => /suspense/i.test(l.label) && Math.abs(l.amt) >= 1).forEach(l => add('err', 'Suspense balance on the Balance Sheet', l.label + ' ' + inr(l.amt) + '. Clear before finalisation.'));
  L.filter(l => l.amt < 0 && l.sec !== 'bank').forEach(l => add('warn', 'Negative amount - ' + l.label, inr(l.amt) + ' under ' + SECS[l.sec] + '. A contra balance usually belongs on the other side.'));
  if (!isIE(c) && r.sales > 0 && ind.gr[1]) { const gp = r.gp / r.sales * 100; if (gp < ind.gr[0] || gp > ind.gr[1]) add('warn', 'Gross profit outside the usual band', 'GP ' + gp.toFixed(1) + '% vs ' + ind.gr[0] + '–' + ind.gr[1] + '% typical for ' + ind.n + '.'); }
  if (r.revenue > 0) { const np = r.npBefore / r.revenue * 100; if (np < 0) add('warn', 'Net loss for the year', 'Net result ' + inr(r.npBefore) + ' (' + np.toFixed(1) + '% of revenue).'); else if (ind.np && (np < ind.np * 0.4 || np > ind.np * 2.2)) add('info', 'Net profit ratio is unusual for the vertical', 'NP ' + np.toFixed(1) + '% vs about ' + ind.np + '% typical for ' + ind.n + '.'); }
  if (y.capNote) add('info', 'Expense heads held to realistic amounts', y.capNote[0] === 'gp' ? 'The ticked heads could not realistically carry ' + inr(y.capNote[1]) + ' more, so that sum is shown as cost of goods (a lower gross profit) and net profit stays on target. Tick more heads if the business has them.' : 'The ticked heads could not realistically carry ' + inr(y.capNote[1]) + ' more, and the gross profit is as given, so net profit is higher than the target by that sum. Tick more heads, lower the gross profit %, or raise the net profit target.');
  if (y.squeezed) add('warn', 'Fixed commitments exceed the industry expense budget', 'Rent, interest and depreciation leave too little for operating heads at the target NP%; net profit has been allowed to fall. Lower the NP% or revisit the anchors.');
  if (nat !== 'A' && r.np > 0 && r.draw > r.np) add('info', 'Drawings exceed the year\'s profit', 'Drawings ' + inr(r.draw) + ' vs profit ' + inr(r.np) + '; capital is being eroded.');
  B.Y.forEach(yy => { if (yy.drawCap) add('info', 'Drawings held to the capital available - ' + yy.label, 'Drawings cannot be more than the opening capital, the capital brought in and the profit of the year. ' + inr(yy.drawCap) + ' more was asked for and is left as cash in hand.'); }); B.Y.forEach(yy => { if (yy.capIn) add('warn', 'Capital brought in to meet a cash shortfall - ' + yy.label, inr(yy.capIn) + '. Cash in hand could not go below nil even after drawings and closing stock were brought down, so the rest is shown as capital brought in.'); }); if (bandOn(c) && c.assum.npBand !== false && B.Y[1] && !B.Y[1].typed && B.Y[1].r.revenue > 0 && r.revenue > 0) { /* books marked Estimated with a profit above the band */ const q = B.Y[1].r, p0 = r.np / r.revenue * 100, band = npBand(c); if (q.np < r.np - 0.5 && p0 > band[1] + 0.005) add('warn', 'Net profit falls - ' + B.Y[1].label, inr(r.np) + ' in ' + y.label + ' (' + p0.toFixed(1) + '% of turnover), ' + inr(q.np) + ' in ' + B.Y[1].label + ' (' + (q.np / q.revenue * 100).toFixed(1) + '%). Reason: the base year is marked ' + y.kind + ', so the profit of later years is kept within ' + band[0] + '% to ' + band[1] + '% of turnover. If the figures of ' + y.label + ' are actual, set Base year figures to Actual; otherwise set your own net profit range.'); } const ds = dscrSet(B); ds.rows.filter(a => a.dscr < 1.25).forEach(a => add('warn', 'DSCR below 1.25 - ' + a.label, 'DSCR ' + a.dscr.toFixed(2) + ' (accruals ' + inr(a.accr) + ' vs debt service ' + inr(a.service) + ').'));
  if (nat !== 'A') { const sh = ds.rows.filter(a => a.draw > 0 && a.accr - a.draw < a.service); if (sh.length) add('warn', 'Drawings leave too little for the instalments - ' + sh[0].label, 'Cash accruals ' + inr(sh[0].accr) + ' less drawings ' + inr(sh[0].draw) + ' leave ' + inr(sh[0].accr - sh[0].draw) + ' against debt service of ' + inr(sh[0].service) + (sh.length > 1 ? ' (and in ' + (sh.length - 1) + ' more year(s))' : '') + '. A bank reads repayment capacity after what the owners take out; reduce drawings or lengthen the repayment period.'); }
  if (ds.rows.length && ds.min >= 1.25) add('ok', 'DSCR at or above 1.25 in every year', 'Minimum ' + ds.min.toFixed(2) + ', average ' + ds.avg.toFixed(2) + ' across ' + ds.rows.length + ' year(s).');
  B.Y.forEach(yy => { const od = yy.lines.find(l => l.key === 'odAuto'); if (od) add('warn', 'Projected cash shortfall - ' + yy.label, 'Funds fall short by ' + inr(od.amt) + '; shown as Bank OD requirement. Reduce drawings or arrange a working-capital limit.'); });
  const unc = (c.bank || []).reduce((n, s) => n + s.txns.filter(t => t.cat === 'review').length, 0); if (unc) add('warn', unc + ' bank transaction(s) need review', 'Open Data Intake → Bank transactions and assign a head before posting.');
  if (typeof verifyAll === 'function') { const V = verifyAll(c, B); B.verify = V; V.fails.slice(0, 6).forEach(f => add('err', 'Double-check: a working does not agree', f + ' Do not submit until this is cleared.')); if (!V.off && !V.fails.length) add('ok', 'Double-check passed', V.n + ' workings were worked out a second time with exact arithmetic (totals, depreciation, capital, loan schedules, CMA groupings, DSCR and ratios) and all agree.'); }
  const o = { err: 0, warn: 1, info: 2, ok: 3 }; out.sort((a, b) => o[a.sev] - o[b.sev]);
  return out;
}

/* ---------- bank file check: what a bank reads first in a loan file, on one press ---------- */
function bankCheck(c, B) {
  const out = [], add = (sev, t, d) => out.push({ sev, t, d }), all = B.Y.map((y, i) => agg(B, i)), pc = v => (Math.round(v * 10) / 10).toFixed(1) + '%', x2 = v => v.toFixed(2);
  const errs = (B.audit || []).filter(a => a.sev === 'err');
  if (errs.length) add('err', 'Clear the errors first', errs.length + (errs.length === 1 ? ' error is' : ' errors are') + ' listed in the checks below (' + errs.slice(0, 3).map(e => e.t).join('; ') + '). A file with an error should not go to the bank.');
  const ds = dscrSet(B);
  if (ds.rows.length) { const low = ds.rows.filter(a => a.dscr < 1.25);
    if (low.length) add('err', 'DSCR below 1.25', low.map(a => a.label + ' ' + x2(a.dscr)).join(', ') + '. The profit of these years does not cover the instalments and interest with a margin. Lengthen the repayment period, reduce the loan or reduce drawings.');
    else if (ds.avg < 1.5) add('warn', 'Average DSCR is ' + x2(ds.avg), 'Banks are comfortable at 1.50 and above; between 1.25 and 1.50 they ask questions. A longer repayment period improves it.');
    else add('ok', 'DSCR', 'Average ' + x2(ds.avg) + ', lowest ' + x2(ds.min) + '.'); }
  const cr = all.filter(a => a.cl + a.cmNext > 0).map(a => ({ a, v: a.ca / (a.cl + a.cmNext) })) /* the same ratio as Form III and Bank norms: instalments due in the next year are current liabilities */, crLow = cr.filter(x => x.v < 1.33);
  if (crLow.some(x => x.v < 1)) add('err', 'Current ratio below 1', crLow.filter(x => x.v < 1).map(x => x.a.label + ' ' + x2(x.v)).join(', ') + '. Current liabilities are more than current assets: short-term money is funding long-term use.');
  if (crLow.some(x => x.v >= 1)) add('warn', 'Current ratio below 1.33', crLow.filter(x => x.v >= 1).map(x => x.a.label + ' ' + x2(x.v)).join(', ') + '. Banks look for 1.33 (the owner bringing a quarter of the working capital gap).');
  if (cr.length && !crLow.length) add('ok', 'Current ratio', 'At or above 1.33 in every year (lowest ' + x2(Math.min.apply(null, cr.map(x => x.v))) + ').');
  const lev = all.map(a => ({ a, tol: a.unsecured + a.tl + a.od + a.creditors + a.otherCL, tnw: a.capital })), neg = lev.filter(x => x.tnw <= 0), high = lev.filter(x => x.tnw > 0 && x.tol / x.tnw > 4);
  if (neg.length) add('err', 'Net worth is nil or negative', neg.map(x => x.a.label).join(', ') + '. Bring in capital or reduce drawings before applying.');
  if (high.length) add(high.some(x => x.tol / x.tnw > 5) ? 'err' : 'warn', 'Outside liabilities are high against net worth (TOL / TNW)', high.map(x => x.a.label + ' ' + x2(x.tol / x.tnw)).join(', ') + '. Banks look for 4 or less and seldom accept above 5.');
  if (!neg.length && !high.length) add('ok', 'TOL / TNW', 'Within 4 in every year.');
  const fall = lev.filter((x, i) => i && x.a.kind === 'Projected' && x.tnw < lev[i - 1].tnw - 0.5);
  if (fall.length) add('warn', 'Net worth falls', fall.map(x => x.a.label).join(', ') + '. Drawings are more than the profit of the year; a bank expects the owner\'s stake to build up.');
  const jump = [], drop = []; all.forEach((a, i) => { if (!i || a.kind === 'Actual' || !(all[i - 1].revenue > 0)) return; const g = (a.revenue / all[i - 1].revenue - 1) * 100; if (g > 30) jump.push(a.label + ' ' + pc(g)); else if (g < -0.05) drop.push(a.label + ' ' + pc(g)); });
  if (jump.length) add('warn', 'Sales growth above 30% in a year', jump.join(', ') + '. Be ready with the basis (orders in hand, new capacity, new outlets); growth far above the past is discounted.');
  if (drop.length) add('warn', 'Sales fall', drop.join(', ') + '. A falling year in a loan file needs an explanation.');
  const pb = a => a.np + (a.partnerPay || 0) /* for a firm the profit is read before partners' interest and remuneration, which the partners fix themselves */, b0 = all[0], n0 = b0.revenue > 0 ? pb(b0) / b0.revenue * 100 : null, sw = n0 === null ? [] : all.filter((a, i) => i && a.revenue > 0 && Math.abs(pb(a) / a.revenue * 100 - n0) > 5);
  if (sw.length) add('warn', 'Net profit ratio moves away from the last accounts', pc(n0) + ' in ' + b0.label + '; ' + sw.map(a => a.label + ' ' + pc(pb(a) / a.revenue * 100)).join(', ') + '. The bank compares the projections with the filed accounts.');
  const loss = all.filter(a => a.np < 0); if (loss.length) add('err', 'Loss shown', loss.map(a => a.label).join(', ') + '.');
  const odHi = all.filter((a, i) => i && a.od > 0 && (a.revenue || a.sales) > 0 && a.od > (a.revenue || a.sales) * 0.2 + 0.5);
  if (odHi.length) add('warn', 'Working capital borrowing above one fifth of turnover', odHi.map(a => a.label + ' ' + pc(a.od / (a.revenue || a.sales) * 100)).join(', ') + '. Small limits are normally fixed at 20% of the accepted turnover; above that the bank works it out from stock and receivables.');
  const days = (v, base) => base > 0 ? v / base * 365 : 0, hd = []; all.forEach((a, i) => { if (!i) return; const d0 = days(b0.debtors, b0.revenue), d1 = days(a.debtors, a.revenue), s0 = days(b0.stock, b0.cogs), s1 = days(a.stock, a.cogs); if (Math.abs(d1 - d0) > 30) hd.push(a.label + ': receivables ' + Math.round(d0) + ' to ' + Math.round(d1) + ' days'); if (Math.abs(s1 - s0) > 30) hd.push(a.label + ': stock ' + Math.round(s0) + ' to ' + Math.round(s1) + ' days'); });
  if (hd.length) add('warn', 'Holding periods change', hd.slice(0, 4).join('; ') + '. Stock and receivable days should stay near the past unless there is a reason.');
  const cover = all.filter(a => a.intTL + a.intOD > 0 && a.pbdit < (a.intTL + a.intOD) * 1.5); if (cover.length) add('warn', 'Profit barely covers the interest', cover.map(a => a.label + ' ' + x2(a.pbdit / (a.intTL + a.intOD)) + ' times').join(', ') + '.');
  const bad = out.filter(o => o.sev === 'err').length, chk = out.filter(o => o.sev === 'warn').length;
  return { items: out, bad, chk, verdict: bad ? 'Not ready: ' + bad + (bad === 1 ? ' point' : ' points') + ' must be set right' + (chk ? ', ' + chk + ' to look at' : '') + '.' : chk ? 'Can go with explanations: ' + chk + (chk === 1 ? ' point' : ' points') + ' the bank is likely to ask about.' : 'Ready: nothing here that a bank would normally question.',
    ready: ['Turnover of the financial year agrees with the GST returns and the income-tax return filed.', 'Provisional figures agree with the bank statements and GST returns up to that date.', 'Name, address and PAN read the same on PAN, GST registration, Udyam registration and the bank account.', 'Stock and receivables agree with the stock and book-debt statement given to the bank.', 'Balances of existing loans agree with the loan statements.', 'Quotations are in hand for every asset to be bought with the loan.'] };
}