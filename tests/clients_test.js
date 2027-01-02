/* node tests/clients_test.js : backup, restore, the next year and two windows (js/ui.js). Made-up clients only. */
'use strict';
const { load, same, ok, done } = require('./load.js');
const start = () => { const f = load(); f.ev('refresh = () => { faSync(C()); B = buildYears(C()); B.audit = audit(C(), B); };'); return f; };
const H = 'Account No: 123456789012\nDate,Narration,Withdrawal,Deposit,Balance\n01/04/2025,Cust A,,500000.00,600000.00\n02/05/2025,Supplier B,20000.00,,580000.00\n31/03/2026,Customer C,,100000.00,680000.00\n';
const mk = "(o=>{const c=newClient(Object.assign({name:'Alpha Stores',activity:'hardware shop',pan:'AAAPA1111A'},o));c.synth.a.sales=2000000;DB.clients.push(c);DB.cur=c.id;refresh();return c})";
(async () => {
  { const { ev, w } = start(); ev(mk + '({})'); w.__a = [ev('C()'), { name: 'b.csv', data: new TextEncoder().encode(H) }, []]; await ev('ingestFile(...__a)'); ev('C().prior={capital:1};ACT.nextYear();refresh()'); same('next year: last year\'s bank statements and prior figures stay behind', ev('[C().fy,C().bank.length,C().prior===undefined,fam(C())[0].bank.length]'), ['2026-27', 0, true, 1]);
    /* backup of both years, delete, restore */
    ev("dl=(b,n)=>{globalThis.__blob=b};ACT.backup()"); w.__t = await ev('__blob').text(); same('a backup holds every year', JSON.parse(w.__t).years.length, 2);
    ev('ACT.delClientId(C().id)'); same('deleted', ev("DB.clients.filter(c=>c.name==='Alpha Stores').length"), 0); ev('restoreBackup(__t)'); same('restored with both years, on the year that was open', ev('[fam(C()).map(x=>x.fy).join(),C().fy]'), ['2025-26,2026-27', '2026-27']);
    /* restore beside the live client */
    ev("C().name='Alpha Stores New';C().pan='BBBPB2222B';save()"); const m = ev('restoreBackup(__t)'); ev('save()'); ok('said', /separate client/.test(m)); same('a restored copy is never mixed with the live one', ev("DB.clients.filter(x=>!x.sampleNo).map(x=>x.name+' '+x.pan+' '+x.fy).sort()"), ['Alpha Stores AAAPA1111A 2025-26', 'Alpha Stores AAAPA1111A 2026-27', 'Alpha Stores New BBBPB2222B 2025-26', 'Alpha Stores New BBBPB2222B 2026-27']);
    /* one lost year comes back to its client */
    ev("{const g=grpOf(C()),y=C().fy;DB.clients=DB.clients.filter(x=>grpOf(x)!==g||x.fy===y);}"); w.__one = JSON.stringify({ finsuite: 1, client: Object.assign(JSON.parse(w.__t).years[0], { grp: ev('grpOf(C())') }) }); ev('restoreBackup(__one)'); same('an old backup of one year joins its client when that year is missing', ev('fam(C()).map(x=>x.fy)'), ['2025-26', '2026-27']);
    let e = ''; const n = ev('DB.clients.length'); try { ev("restoreBackup('{\"client\":{\"name\":\"x\"}}')"); } catch (x) { e = x.message; } same('a file that is no backup changes nothing', [e, ev('DB.clients.length')], ['not a Fin Desk backup', n]); }
  /* two clients with one name */
  const pair = p2 => { const { ev, w } = start(); w.__p = p2; ev("{const a=newClient({name:'Sri Traders',pan:'AAAPA1111A',fy:'2024-25'}),b=newClient({name:'Sri Traders',pan:__p,fy:'2025-26',mode:'manual'});a.synth.a.sales=100;b.base.label='2025-26';b.base.lines=[{id:'q',sec:'sales',key:'sales',label:'Sales',amt:5}];DB.clients.push(a,b);DB.cur=a.id;save();load();save()}"); return ev("[fam(C()).length,DB.clients.map(x=>x.pan).join()]"); };
  same('same name, another PAN: kept apart', pair('ZZZPZ9999Z'), [1, 'AAAPA1111A,ZZZPZ9999Z']); same('same name and PAN: years of one client, as before', pair('AAAPA1111A'), [2, 'AAAPA1111A,AAAPA1111A']);
  /* two windows */
  { const { ev, w, store, fire } = start(); ev(mk + '({})'); ev('save()'); const LS = ev('LS'), other = JSON.parse(store[LS]); other.clients[0].synth.a.sales = 999; const send = o => { store[LS] = JSON.stringify(o); fire('storage', { key: LS, newValue: store[LS] }); }; w.__keep = ev('C()'); send(other); same('the other window\'s entry is taken in', ev('C().synth.a.sales'), 999); ok('work in hand keeps its client', ev('__keep===C()')); ev("C().address='x';save()"); same('and is not written over by the next save here', JSON.parse(store[LS]).clients[0].synth.a.sales, 999);
    other.clients[0].synth.a.sales = 5; ev('busyN=1'); send(other); same('while a file is being read here, this window\'s copy stays', ev('C().synth.a.sales'), 999); }
  /* a name edited by hand brings in the new rule for the trade: see engine_test.js */
  done('clients');
})().catch(e => { console.log('ERROR', e.stack.slice(0, 900)); process.exitCode = 1; });
