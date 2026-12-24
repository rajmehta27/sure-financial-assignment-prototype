// Reference model behind the deck's worked example. Synthetic borrower, no real data.
// It does NOT reproduce the CIBIL score (that formula is proprietary). It estimates the
// change in score from an action, under three published weight sets, and reports the spread.
const WEIGHTS = {
  BajajFinserv: { pay: .35, util: .30, age: .15, mix: .10, fresh: .10 },
  // "credit type and duration" 25% is split evenly between mix and age (our assumption)
  BankBazaar: { pay: .30, util: .25, age: .125, mix: .125, fresh: .20 },
  // published figures add to 95%, so they are normalised
  Paytm:      { pay: .35/.95, util: .30/.95, age: .10/.95, mix: .10/.95, fresh: .10/.95 },
};
const UTIL_CURVE = [[0,1],[.10,1],[.30,.85],[.50,.55],[.75,.25],[1,0]]; // our assumption
function curve(u) {
  if (u >= 1) return 0;
  for (let i = 1; i < UTIL_CURVE.length; i++) {
    const [x0,y0] = UTIL_CURVE[i-1], [x1,y1] = UTIL_CURVE[i];
    if (u <= x1) return y0 + (y1-y0)*(u-x0)/(x1-x0);
  }
}
const sum = a => a.reduce((x,y)=>x+y,0);
const overall = cards => sum(cards.map(c=>c.bal))/sum(cards.map(c=>c.limit));
const utilScore = cards => .6*curve(overall(cards)) + .4*sum(cards.map(c=>curve(c.bal/c.limit)))/cards.length;
const clamp = x => Math.max(0, Math.min(1, x));
function factors(p) {
  return {
    pay: clamp(1 - sum(p.lates.map(l => (l.dpd/90) * Math.exp(-l.monthsAgo/18)))),
    util: utilScore(p.cards),
    age: clamp(p.avgAgeMonths/84),
    mix: p.hasSecured && p.hasUnsecured ? 1 : .5,
    fresh: clamp(1 - .15*p.enquiries6m),
  };
}
function delta(before, after) {
  const a = factors(before), b = factors(after);
  const d = Object.values(WEIGHTS).map(w => 600*sum(Object.keys(w).map(k => w[k]*(b[k]-a[k]))));
  return { low: Math.round(Math.min(...d)), high: Math.round(Math.max(...d)) };
}
// Exact knapsack: best split of `cash` over cards in fixed steps, after minimum dues.
function allocate(cards, cash, step = 500) {
  const mins = cards.map(c => Math.min(c.min, c.bal));
  if (sum(mins) > cash) return { shortfall: sum(mins) - cash, pays: null };
  const n = Math.floor((cash - sum(mins))/step);
  let best = Array(n+1).fill(null); best[0] = { v: 0, pays: [] };
  cards.forEach((c,i) => {
    const next = Array(n+1).fill(null);
    best.forEach((s,used) => { if (!s) return;
      for (let k = 0; used+k <= n; k++) {
        const pay = mins[i] + k*step; if (pay > c.bal) break;
        const v = s.v + curve((c.bal-pay)/c.limit);
        if (!next[used+k] || v > next[used+k].v + 1e-12) next[used+k] = { v, pays: [...s.pays, pay] };
      }});
    best = next;
  });
  // Use every rupee: what does not fill a whole step goes to the highest-interest card.
  const pays = best.filter(Boolean).at(-1).pays.slice();
  let left = Math.min(cash, sum(cards.map(c=>c.bal))) - sum(pays);
  for (const i of cards.map((_,i)=>i).sort((a,b)=>cards[b].rate-cards[a].rate)) {
    const extra = Math.min(left, cards[i].bal - pays[i]); pays[i] += extra; left -= extra;
  }
  const win = { u: utilScore(cards.map((c,i)=>({...c, bal: c.bal - pays[i]}))), pays };
  return win;
}
const emi = (P, annual, months) => { const r = annual/1200; return P*r/(1-(1+r)**-months); };
const pay = (p, pays) => ({ ...p, cards: p.cards.map((c,i)=>({ ...c, bal: c.bal-pays[i] })) });
const persona = {
  bureauScore: 684, avgAgeMonths: 50, hasSecured: false, hasUnsecured: true, enquiries6m: 3,
  lates: [{ dpd: 30, monthsAgo: 14 }, { dpd: 30, monthsAgo: 4, disputed: true }],
  cards: [
    { name: 'Card A', limit: 100000, bal: 82000, min: 4100, rate: 42 },
    { name: 'Card B', limit: 50000,  bal: 21000, min: 1050, rate: 36 },
    { name: 'Card C', limit: 150000, bal: 30000, min: 1500, rate: 39 },
  ],
};
module.exports = { WEIGHTS, UTIL_CURVE, factors, delta, allocate, emi, pay, overall, utilScore, persona, curve };
if (require.main === module) {
  const cash = 40000, p = persona, T = sum(p.cards.map(c=>c.bal));
  const opt = allocate(p.cards, cash).pays;
  const plans = { optimised: opt, equal: [13333,13333,13334], prorata: p.cards.map(c=>Math.round(cash*c.bal/T)), highestUtilFirst: [37450,1050,1500] };
  console.log('factors', factors(p), 'overall', overall(p.cards));
  for (const [k,v] of Object.entries(plans)) { const q = pay(p,v); console.log(k, v, 'util', q.cards.map(c=>(c.bal/c.limit*100).toFixed(1)), overall(q.cards).toFixed(3), 'u', utilScore(q.cards).toFixed(3), delta(p,q)); }
  // brute-force check that the allocator is optimal on the same grid
  let bf = 0; const m = p.cards.map(c=>c.min);
  for (let a=0;a<=66;a++) for (let b=0;a+b<=66;b++) for (let c=0;a+b+c<=66;c++) {
    const x=[m[0]+a*500,m[1]+b*500,m[2]+c*500]; if (x.some((y,i)=>y>p.cards[i].bal)) continue;
    bf=Math.max(bf,utilScore(pay(p,x).cards)); }
  console.log('brute force', bf, 'allocator', allocate(p.cards,cash).u);
  const fixed = {...p, lates: p.lates.filter(l=>!l.disputed)};
  const calm = {...p, enquiries6m: 0};
  const all = {...pay(fixed,opt), enquiries6m: 0};
  console.log('dispute', delta(p,fixed), 'no new enquiries 6m', delta(p,calm), 'all', delta(p,all));
  for (const r of [8.0,8.25,8.5,8.75,9.0]) { const e=emi(5e6,r,240); console.log(r, Math.round(e), Math.round(e*240-5e6)); }
}
