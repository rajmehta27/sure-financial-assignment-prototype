// Build: npm i pptxgenjs jszip && node build.js   (APPLY_THEME = path to apply_theme.js, optional)
const pptxgen = require('pptxgenjs');
const M = require('./model.js');
const OUT = process.env.OUT || 'ScorePath_Credit_Score_Solution.pptx';
const THEME = { name: 'ScorePath', headFontFace: 'Calibri', bodyFontFace: 'Calibri', colors: {
  dk1:'10231F', lt1:'FFFFFF', dk2:'0B3F39', lt2:'EEF4F1', accent1:'0E7C66', accent2:'F0A202',
  accent3:'C8415A', accent4:'7FB8A4', accent5:'52665F', accent6:'C9DDD5', hlink:'0E7C66', folHlink:'52665F' } };
const pres = new pptxgen(); pres.layout = 'LAYOUT_WIDE'; pres.title = 'ScorePath: a credit score improvement platform';
pres.author = 'Raj Mehta'; pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor, S = pres.ShapeType;
const INK=C.text1, W=C.background1, PINE=C.text2, MIST=C.background2, GRN=C.accent1, GOLD=C.accent2, RED=C.accent3, SAGE=C.accent4, MUT=C.accent5, LINE=C.accent6;

const titlePh = color => ({ placeholder: { options: { name:'title', type:'title', x:.6, y:.4, w:12.13, h:1.0, fontSize:30, bold:true, color, align:'left', valign:'middle', margin:0 }, text:'' } });
pres.defineSlideMaster({ title:'CONTENT', background:{ color:W }, objects:[ titlePh(INK),
  { placeholder:{ options:{ name:'source', type:'body', x:.6, y:6.88, w:10.6, h:.34, fontSize:10, color:MUT, align:'left', valign:'middle', margin:0 }, text:'' } } ],
  slideNumber:{ x:12.13, y:6.88, w:.6, h:.34, fontSize:10, color:MUT, align:'right' } });
pres.defineSlideMaster({ title:'DARK', background:{ color:PINE }, objects:[
  { placeholder:{ options:{ name:'title', type:'title', x:.8, y:2.0, w:6.6, h:1.7, fontSize:44, bold:true, color:W, align:'left', valign:'bottom', margin:0 }, text:'' } },
  { placeholder:{ options:{ name:'body', type:'body', x:.8, y:3.95, w:6.2, h:1.3, fontSize:20, color:LINE, align:'left', valign:'top', margin:0 }, text:'' } } ] });

let section, n = 0;
const sec = t => { pres.addSection({ title:t }); section = t; };
const slide = (title, source, notes) => { const s = pres.addSlide({ masterName:'CONTENT', sectionTitle:section });
  s.addText(title, { placeholder:'title' }); s.addText(source || 'Design proposal. No production data used.', { placeholder:'source' }); if (notes) s.addNotes(notes); return s; };
const T = (s, text, x,y,w,h, o={}) => s.addText(text, { isTextBox:true, x,y,w,h, fontSize:14, color:INK, margin:0, valign:'top', align:'left', objectName:o.objectName||`Text ${++n}`, ...o });
const box = (s, x,y,w,h, fill=MIST, o={}) => s.addShape(o.square?S.rect:S.roundRect, { x,y,w,h, fill:{ color:fill }, line:o.line?{ color:o.line, width:1 }:{ type:'none' }, ...(o.square?{}:{ rectRadius:o.r??.1 }), objectName:`Card ${++n}` });
const dot = (s, label, x,y,d=.5, fill=GRN, color=W, fs=16) => s.addText(label, { shape:S.ellipse, x,y,w:d,h:d, fill:{ color:fill }, color, bold:true, fontSize:fs, align:'center', valign:'middle', margin:0, objectName:`Marker ${++n}` });
const arrow = (s, x1,y1,x2,y2, color=MUT) => s.addShape(S.line, { x:Math.min(x1,x2), y:Math.min(y1,y2), w:Math.abs(x2-x1), h:Math.abs(y2-y1), flipH:x2<x1, flipV:y2<y1, line:{ color, width:1.5, endArrowType:'triangle' }, objectName:`Arrow ${++n}` });
const node = (s, text, x,y,w,h, fill=MIST, color=INK, fs=13, o={}) => s.addText(text, { shape:S.roundRect, rectRadius:.08, x,y,w,h, fill:{ color:fill }, color, fontSize:fs, align:'center', valign:'middle', margin:4, objectName:`Node ${++n}`, ...o });
const hd = (t,color=INK,size=18) => ({ text:t, options:{ bold:true, fontSize:size, color, breakLine:true, paraSpaceAfter:4 } });
const chartText = { catAxisLabelFontFace:'+mn-lt', valAxisLabelFontFace:'+mn-lt', dataLabelFontFace:'+mn-lt', legendFontFace:'+mn-lt', catAxisLabelFontSize:13, valAxisLabelFontSize:12, dataLabelFontSize:13, legendFontSize:13, catAxisLabelColor:INK, valAxisLabelColor:MUT, dataLabelColor:INK, legendColor:INK, catGridLine:{ style:'none' }, valGridLine:{ color:'C9DDD5', size:.5 } };
const gauge = (s, x,y,d, stops, label, sub, big=54) => { stops.forEach(([a,b,c]) => s.addShape(S.blockArc, { x,y,w:d,h:d, angleRange:[a,b], arcThicknessRatio:.16, fill:{ color:c }, line:{ type:'none' }, objectName:`Gauge ${++n}` }));
  T(s, label, x+d*.2, y+d*.33, d*.6, d*.2, { fontSize:big, bold:true, align:'center', valign:'middle', color:s._dark?W:INK });
  T(s, sub, x+d*.2, y+d*.54, d*.6, d*.13, { fontSize:s._dark?15:11, align:'center', color:s._dark?LINE:MUT }); };
const th = t => ({ text:t, options:{ bold:true, color:W, fill:{ color:PINE } } });
const inr = v => '₹' + Math.round(v).toLocaleString('en-IN');

// ---------- numbers from the model ----------
const p = M.persona, cash = 40000, opt = M.allocate(p.cards, cash).pays, paid = M.pay(p,opt);
const fixed = { ...p, lates:p.lates.filter(l=>!l.disputed) }, calm = { ...p, enquiries6m:0 };
const D = { pay:M.delta(p,paid), dispute:M.delta(p,fixed), calm:M.delta(p,calm), all:M.delta(p,{ ...M.pay(fixed,opt), enquiries6m:0 }) };
const rng = d => `+${d.low} to +${d.high}`;
const minOnly = p.cards.map(c=>c.min), equal = [13333,13333,13334], hi = [37450,1050,1500];
const E = r => M.emi(5e6, r, 240);
const saveM = E(9)-E(8.5), saveT = saveM*240;

// ---------- slides ----------
sec('Opening');
{ const s = pres.addSlide({ masterName:'DARK', sectionTitle:section }); s._dark = true;
  s.addText('ScorePath', { placeholder:'title' });
  s.addText('The next best action for a better credit score, with proof that it worked', { placeholder:'body' });
  T(s, 'Full-stack intern assignment  |  Raj Mehta', .8,6.5,6.5,.4,{ color:LINE, fontSize:14 });
  gauge(s, 7.9,1.35,4.7, [[180,222,RED],[224,276,GOLD],[278,360,SAGE]], String(p.bureauScore), 'sample borrower, today', 66);
  T(s, `Estimated ${p.bureauScore+D.all.low} to ${p.bureauScore+D.all.high} after three actions`, 7.9,4.75,4.7,.4,{ align:'center', color:W, bold:true, fontSize:16 });
  T(s, 'Synthetic example. Model estimate, not a bureau score.', 7.9,5.17,4.7,.3,{ align:'center', color:LINE, fontSize:12 });
  s.addNotes('One line: most apps show a number. ScorePath ranks what to do next, times it to the bureau reporting cycle, and checks the result.'); }

{ const s = slide('Borrowers can see their score, but not which action to take first', 'Sources 1, 2 and 6 (see last slide). EMI figure is computed, for illustration.',
   'Summary slide. If the reviewer reads only one slide, it should be this one.');
  [['1','The gap','183 million Indians have checked their own CIBIL score. Nearly 45% of those who monitor improved it within six months, so more than half did not.'],
   ['2','The solution','ScorePath reads a credit report, ranks actions by estimated gain, cost and speed, times them to bureau reporting dates, then compares the next report with the estimate.'],
   ['3','Why it fits Sure','Better credit helps a borrower qualify for a cheaper home loan. ScorePath prepares borrowers for the rate negotiation that Sure already runs.']]
   .forEach(([a,h,b],i)=>{ const y=1.75+i*1.62; dot(s,a,.6,y+.03); T(s,[hd(h),{text:b,options:{fontSize:16}}],1.35,y,6.35,1.45); });
  box(s,8.35,1.7,4.38,4.75,PINE);
  [['183M','people monitor their CIBIL score'],['4','bureau reporting dates every month'],[inr(saveM),'lower EMI from a 0.5 point rate cut on a ₹50 lakh, 20-year loan']]
   .forEach(([a,b],i)=>{ const y=1.95+i*1.48; T(s,a,8.7,y,3.7,.7,{fontSize:40,bold:true,color:GOLD,valign:'middle'}); T(s,b,8.7,y+.72,3.7,.6,{fontSize:14,color:W}); }); }

sec('Problem and opportunity');
{ const s = slide('Monitoring is mainstream, but more than half of monitors do not improve in six months', 'Source 1: TransUnion CIBIL, March 2026 report, data to December 2025. Correlation only: monitoring is not shown to cause the improvement.');
  s.addChart(pres.charts.DOUGHNUT,[{name:'Share of monitoring consumers',labels:['Improved within 6 months','Did not improve'],values:[45,55]}],{ x:.6,y:1.6,w:5.4,h:5.0, holeSize:62, chartColors:[GRN,LINE], showPercent:true, showLegend:true, legendPos:'b', showTitle:true, title:'Consumers who monitor their score', titleFontFace:'+mn-lt', titleFontSize:14, titleColor:INK, dataLabelFontFace:'+mn-lt', dataLabelFontSize:18, dataLabelFontBold:true, dataLabelColor:INK, legendFontFace:'+mn-lt', legendFontSize:13, legendColor:INK, dataBorder:{pt:1,color:'FFFFFF'}, altText:'45 percent improved, 55 percent did not' });
  T(s,[hd('What a score alone leaves unanswered',INK,20)],6.6,1.75,6.1,.45);
  [['Which action first?','Advice lists say pay on time and keep utilisation low. They rarely rank the options for one person.'],
   ['When will it show?','A payment only helps after the lender reports it to the bureau.'],
   ['Is the report even right?','A wrong late mark lowers the score, and no change in behaviour will remove it.'],
   ['What is it worth?','Points are abstract. A lower EMI is not.']]
   .forEach(([a,b],i)=>{ const y=2.4+i*1.05; dot(s,'?',6.6,y,.42,GOLD,INK,15); T(s,[{text:a,options:{bold:true,fontSize:16,breakLine:true}},{text:b,options:{fontSize:14,color:MUT}}],7.25,y-.05,5.45,.95); }); }

{ const s = slide('With four reporting dates a month, feedback can arrive in weeks', 'Sources 2 and 3: RBI Amendment Directions, 4 December 2025, as summarised by SCC Online and Taxmann. Confirm final text before production use.',
   'RBI pages were not reachable while preparing this deck, so these points come from legal and tax publishers that summarise the directions.');
  box(s,.6,1.65,12.13,2.75,MIST);
  T(s,'One month under the rules in force since 1 July 2026',.9,1.82,8,.35,{bold:true,fontSize:16});
  s.addShape(S.line,{x:1.2,y:2.95,w:10.9,h:0,line:{color:SAGE,width:3},objectName:'Month line'});
  const X=d=>1.2+10.9*(d-1)/30;
  [[9,'9th'],[16,'16th'],[23,'23rd'],[31,'Last day']].forEach(([d,l])=>{ dot(s,'',X(d)-.17,2.78,.34,GRN); T(s,l,X(d)-.8,2.35,1.6,.35,{align:'center',bold:true,fontSize:15}); });
  T(s,'Reporting dates. Changes from the 9th, 16th and 23rd go to the bureau within 4 days; the full file follows by the 5th of the next month.',.9,3.4,11.5,.7,{fontSize:15,color:MUT});
  [['Time the payment','Pay card dues before the next reporting date, so the lower balance is the one reported.'],
   ['Shorten the loop','Compare the estimate with a fresh report after each cycle, not after months of waiting.'],
   ['Stay honest','A reporting date is not a score date. The bureau still has to process the file, so we show a window.']]
   .forEach(([a,b],i)=>{ const x=.6+i*4.14; T(s,[hd(a,GRN),{text:b,options:{fontSize:15}}],x,4.8,3.8,1.7); }); }

{ const s = slide(`Half a point off a home loan rate is worth about ${inr(saveM)} a month`, 'EMI computed for ₹50 lakh over 240 months. Sources 5 and 6: SBI card rates vary by CIBIL score; Sure cites a 0.5% gap as worth a transfer.',
   'The rates are illustrative. The arithmetic is standard reducing-balance EMI. No claim is made that a given score guarantees a given rate.');
  const rs=[8,8.25,8.5,8.75,9];
  s.addChart(pres.charts.BAR,[{name:'Monthly EMI',labels:rs.map(r=>r.toFixed(2)+'%'),values:rs.map(r=>Math.round(E(r)))}],{x:.6,y:1.6,w:7.2,h:5.0,barDir:'col',barGapWidthPct:55,chartColors:[GRN],...chartText,showValue:true,dataLabelPosition:'outEnd',dataLabelFormatCode:'"₹"#,##0',valAxisHidden:true,valAxisMinVal:0,valGridLine:{style:'none'},showLegend:false,showTitle:true,title:'Monthly EMI by interest rate, ₹50 lakh over 20 years',titleFontFace:'+mn-lt',titleFontSize:14,titleColor:INK,altText:'EMI rises with the interest rate'});
  box(s,8.3,1.7,4.43,2.05,PINE); T(s,inr(saveT/1e5*1e5).replace(/,\d+$/,m=>m),8.6,1.85,3.9,.85,{fontSize:42,bold:true,color:GOLD,valign:'middle'});
  T(s,'less interest over the full term at 8.50% than at 9.00%',8.6,2.75,3.9,.75,{color:W,fontSize:15});
  T(s,[hd('The link to Sure'),{text:'Sure helps borrowers renegotiate or transfer home loans.',options:{bullet:true,fontSize:15,breakLine:true,paraSpaceAfter:6}},{text:'A borrower with a weak profile gets less out of that conversation.',options:{bullet:true,fontSize:15,breakLine:true,paraSpaceAfter:6}},{text:'ScorePath gets them ready, then hands them over at the right time.',options:{bullet:true,fontSize:15}}],8.3,4.1,4.43,2.5); }

{ const s = slide('Three kinds of borrower need three different plans', 'Segments are our product hypothesis, to be tested in user interviews.');
  [['Repair','“I have a late mark or a settled loan”',RED,W,['Check every entry for errors','Clear overdue amounts first','Dispute what is wrong'],'Overdue accounts at zero'],
   ['Optimise','“I pay on time but I am stuck near 700”',GOLD,INK,['Bring card utilisation down','Pay before reporting dates','Pause new applications'],'Utilisation under 30%'],
   ['Build','“I have little or no credit history”',GRN,W,['Start with one simple product','Automate every payment','Let the account age'],'Six on-time months']]
   .forEach(([a,q,c,tc,l,m],i)=>{ const x=.6+i*4.14; box(s,x,1.65,3.85,4.9,MIST); node(s,a,x+.3,1.95,1.5,.45,c,tc,16,{bold:true});
    T(s,q,x+.3,2.6,3.25,.75,{italic:true,fontSize:16}); T(s,l.map((t,k)=>({text:t,options:{bullet:true,fontSize:15,breakLine:k<2,paraSpaceAfter:6}})),x+.3,3.55,3.3,1.5);
    T(s,[{text:'First milestone',options:{fontSize:12,color:MUT,breakLine:true}},{text:m,options:{fontSize:17,bold:true}}],x+.3,5.5,3.3,.8); }); }

{ const s = slide('Published guides disagree on the weights, so any exact prediction is false precision', 'Sources 7, 8 and 9. CIBIL does not publish its formula. FICO weights are for the US. BankBazaar’s 25% “type and duration” split evenly by us. Paytm sums to 95%.');
  const L=['Payment history','Utilisation','Length of history','Credit mix','New credit / other'];
  s.addChart(pres.charts.BAR,[{name:'myFICO (US)',labels:L,values:[35,30,15,10,10]},{name:'BankBazaar',labels:L,values:[30,25,12.5,12.5,20]},{name:'Paytm',labels:L,values:[35,30,10,10,10]}],{x:.6,y:1.6,w:7.6,h:5.0,barDir:'col',barGrouping:'clustered',barGapWidthPct:45,chartColors:[PINE,GRN,GOLD],...chartText,catAxisLabelFontSize:12,showValue:false,showLegend:true,legendPos:'b',valAxisLabelFormatCode:'0"%"',valAxisMinVal:0,valAxisMaxVal:40,valAxisMajorUnit:10,showTitle:true,title:'Published factor weights',titleFontFace:'+mn-lt',titleFontSize:14,titleColor:INK,altText:'Three sets of published factor weights'});
  T(s,[hd('What they agree on',GRN,20),{text:'Payment history matters most and utilisation comes second.',options:{fontSize:16}}],8.7,1.75,4.03,1.4);
  T(s,[hd('Where they differ',RED,20),{text:'New credit ranges from 10% to 20%. That alone can change which action ranks first.',options:{fontSize:16}}],8.7,3.3,4.03,1.4);
  T(s,[hd('Our design response',INK,20),{text:'Run all three and show the spread as a range. The real bureau score stays the anchor.',options:{fontSize:16}}],8.7,4.95,4.03,1.5); }

sec('Solution');
{ const s = slide('ScorePath closes the loop from report to proven result', 'Product design. Prototype uses synthetic credit reports only.');
  [['Read','Import a report with consent and turn it into clean account data'],['Diagnose','Score five factors, flag likely errors, explain each in plain words'],['Rank','Order actions by estimated gain, cash needed and time to show'],['Act','Payment dates, reminders and ready-to-send dispute letters'],['Verify','Compare the next report with the estimate and re-rank']]
   .forEach(([a,b],i)=>{ const x=.6+i*2.49; dot(s,String(i+1),x+.72,1.9,.85,i===2?GOLD:GRN,i===2?INK:W,26); if(i<4) arrow(s,x+1.72,2.325,x+3.06,2.325,SAGE);
    T(s,[{text:a,options:{bold:true,fontSize:20,align:'center',breakLine:true,paraSpaceAfter:6}},{text:b,options:{fontSize:14,align:'center',color:MUT}}],x,2.95,2.3,1.75); });
  box(s,.6,4.95,12.13,1.6,PINE);
  T(s,[{text:'The core idea',options:{bold:true,fontSize:18,color:GOLD,breakLine:true,paraSpaceAfter:4}},{text:'A score is an outcome. ScorePath manages the actions behind it, and step 5 holds the product accountable: if an estimate misses, the user sees that too.',options:{fontSize:17,color:W}}],.95,5.12,11.4,1.3); }

{ const s = slide('Simulators and planners already exist; ranking, timing and dispute tracking are our edge', 'Source 10: public OneScore app listings. We did not test the app, so “not listed” does not mean “not available”.',
   'Be candid if asked: this comparison is from public listings. A hands-on teardown is a sensible next step.');
  const r=(a,b,c,k)=>[{text:a,options:{bold:true}},{text:b,options:{color:b==='Listed'?INK:MUT}},{text:c,options:k?{bold:true,color:GRN}:{}}];
  s.addTable([[th('Capability'),th('OneScore listing'),th('ScorePath design')],
   r('Score, accounts and change alerts','Listed','Included as a baseline'),r('What-if simulator','Listed','Included, shows a range instead of one number'),r('Step-by-step score planner','Listed','Ranks by estimated gain, cash and time',1),
   r('Payments timed to reporting dates','Not listed','Uses the 9th, 16th, 23rd and last day',1),r('Reporting an inaccuracy','Listed','Adds a 30-day clock and drafted letters',1),r('Estimate checked against result','Not listed','Shown to the user after every new report',1),r('Home loan rate readiness','Not listed','Hands ready borrowers to Sure',1)],
   {x:.6,y:1.65,w:12.13,colW:[4.2,2.63,5.3],rowH:.58,fontSize:15,color:INK,valign:'middle',border:{type:'solid',pt:.75,color:LINE},margin:[.04,.12,.04,.12],objectName:'Comparison table'}); }

sec('Engine');
{ const s = slide('The estimator is transparent: five factors, three weight sets, one range', 'Curve and decay constants are our assumptions. They need calibration on consented before-and-after reports.',
   'Implemented and run in deck/model.js. Constants are declared assumptions.');
  const cols=[['Report data',['Late payments and age','Balance and limit per card','Age of accounts','Secured and unsecured','Enquiries, last 6 months'],MIST,INK],['Factor score, 0 to 1',['Late mark fades with time','Utilisation curve, 0 to 100%','Average age ÷ 7 years','Both types 1.0, one type 0.5','Minus 0.15 per enquiry'],LINE,INK]];
  cols.forEach(([t,l,f,c],i)=>{ const x=.6+i*3.45; T(s,t,x,1.65,2.95,.35,{bold:true,fontSize:16}); l.forEach((q,k)=>{ node(s,q,x,2.12+k*.56,2.95,.46,f,c,14); if(!i) arrow(s,x+2.99,2.35+k*.56,x+3.41,2.35+k*.56,SAGE); }); });
  T(s,'Weight sets',7.5,1.65,2.2,.35,{bold:true,fontSize:16});
  ['myFICO','BankBazaar','Paytm'].forEach((q,k)=>{ node(s,q,7.5,2.4+k*.8,2.2,.55,GRN,W,15,{bold:true}); arrow(s,9.74,2.675+k*.8,10.26,3.475,SAGE); });
  arrow(s,7.04,3.475,7.46,3.475,SAGE);
  node(s,[{text:'Lowest to highest',options:{bold:true,fontSize:16,breakLine:true}},{text:'change across the three sets',options:{fontSize:13}}],10.3,2.85,2.43,1.25,PINE,W);
  box(s,.6,5.2,7.45,1.4,MIST);
  T(s,[{text:'change = 600 × Σ weight × (factor after − factor before)',options:{fontFace:'Courier New',fontSize:13,bold:true,breakLine:true,paraSpaceAfter:6}},{text:'late mark penalty = (days late ÷ 90) × e^(−months ago ÷ 18)',options:{fontFace:'Courier New',fontSize:13,bold:true}}],.85,5.35,7.0,1.1,{valign:'middle'});
  T(s,[hd('Why not machine learning?',INK,16),{text:'There is no labelled outcome data yet. Rules can be audited, tested and explained to a borrower today.',options:{fontSize:14}}],8.4,5.2,4.33,1.4); }

{ const s = slide('For our sample borrower, the best first step is a free dispute', 'Synthetic borrower: score 684, 44% utilisation, 3 enquiries, one wrong late mark. Estimates from deck/model.js. Dispute gain applies only if upheld.',
   `Combined estimate: ${rng(D.all)}. Low and high ends are the minimum and maximum across the weight sets, so they do not add up exactly across actions.`);
  const A=[['Pay ₹40,000 to cards',D.pay],['Pause applications, 6 months',D.calm],['Dispute the wrong late mark',D.dispute]];
  s.addChart(pres.charts.BAR,[{name:'Low estimate',labels:A.map(a=>a[0]),values:A.map(a=>a[1].low)},{name:'Extra in high estimate',labels:A.map(a=>a[0]),values:A.map(a=>a[1].high-a[1].low)}],{x:.6,y:1.6,w:7.5,h:4.95,barDir:'bar',barGrouping:'stacked',barGapWidthPct:60,chartColors:[GRN,SAGE],...chartText,showValue:false,showLegend:true,legendPos:'b',valAxisMinVal:0,valAxisMaxVal:70,valAxisMajorUnit:10,showTitle:true,title:'Estimated change in score, points',titleFontFace:'+mn-lt',titleFontSize:14,titleColor:INK,altText:'Dispute leads, then pausing applications, then paying cards'});
  s.addTable([[th('Action'),th('Points'),th('Cash')],['Dispute error',rng(D.dispute),'None'],['Pause applications',rng(D.calm),'None'],['Pay down cards',rng(D.pay),'₹40,000'],[{text:'All three',options:{bold:true}},{text:rng(D.all),options:{bold:true}},{text:'₹40,000',options:{bold:true}}]],{x:8.5,y:1.7,w:4.23,colW:[1.75,1.43,1.05],rowH:.46,fontSize:14,color:INK,valign:'middle',border:{type:'solid',pt:.75,color:LINE},margin:[.03,.08,.03,.08],objectName:'Action table'});
  T(s,[hd('What this changes'),{text:'A generic app would say “pay down your cards”. The ranked plan starts with a free dispute and holds off new applications, then uses cash.',options:{fontSize:15}}],8.5,4.45,4.23,2.1); }

{ const s = slide('Splitting cash cleverly adds only about 2 points, so the product leads with ranking', 'Computed in deck/model.js; allocator matches brute-force search on a ₹500 grid. Utilisation shown for cards A / B / C.',
   'This is a deliberately candid slide. We tested our own idea and it was weaker than expected, so it became a supporting feature.');
  const f=(name,pays,b)=>{ const q=M.pay(p,pays); return [name, inr(pays.reduce((a,c)=>a+c,0)), pays.map(v=>inr(v)).join(' / '), q.cards.map(c=>Math.round(c.bal/c.limit*100)+'%').join(' / '), rng(M.delta(p,q))].map(t=>({text:t,options:{bold:!!b,...(b?{fill:{color:LINE}}:{})}})); };
  s.addTable([[th('Strategy'),th('Cash'),th('Paid to A / B / C'),th('Utilisation after'),th('Est. points')],f('Minimum dues only',minOnly),f('Fullest card first',hi),f('Equal split',equal),f('ScorePath allocator',opt,1)],{x:.6,y:1.7,w:12.13,colW:[2.7,1.4,3.6,2.63,1.8],rowH:.56,fontSize:15,color:INK,valign:'middle',border:{type:'solid',pt:.75,color:LINE},margin:[.04,.12,.04,.12],objectName:'Allocation table'});
  [['How it works','An exact knapsack solver tries every ₹500 split. Minimum dues are always covered first, because a missed due hurts most.'],['What we learned','How much is paid matters far more than how it is split. We tested our own idea and scaled it back.'],['What the user sees','A suggested split, plus a note when paying the highest-interest card first would save more money.']]
   .forEach(([a,b],i)=>T(s,[hd(a,GRN),{text:b,options:{fontSize:15}}],.6+i*4.14,4.85,3.8,1.75)); }

{ const s = slide('A wrong entry has a legal deadline, and ScorePath runs the clock', 'Source 4: RBI framework on compensation for delayed updating of credit information, October 2023, as reported by Taxmann, Business Today and Probe42.');
  box(s,.6,1.65,12.13,2.6,MIST); s.addShape(S.line,{x:2.0,y:2.8,w:9.3,h:0,line:{color:SAGE,width:3},objectName:'Dispute line'});
  [[2.0,'Day 0','Complaint filed',GRN,W],[5.8,'Day 21','Lender must send corrected data',GOLD,INK],[8.4,'Day 30','Deadline to resolve',RED,W],[11.3,'After','₹100 for each day of delay',PINE,W]].forEach(([x,a,b,c,tc],i)=>{ dot(s,String(i+1),x-.24,2.56,.48,c,tc,15); const tx=x-1.15; T(s,a,tx,2.05,2.3,.35,{align:'center',bold:true,fontSize:16}); T(s,b,tx,3.2,2.3,.7,{align:'center',fontSize:14}); });
  [['Detect','Rules flag duplicate accounts, closed loans still shown open, balances above the limit, and late marks the user does not recognise.'],['Draft','A letter is filled in from the account data. The user confirms every fact before sending. We never dispute correct entries.'],['Track','Reminders at day 21 and day 30, the compensation due so far, and the route to the RBI Ombudsman.']]
   .forEach(([a,b],i)=>T(s,[hd(a,GRN),{text:b,options:{fontSize:15}}],.6+i*4.14,4.65,3.8,1.9)); }

sec('Prototype and engineering');
{ const s = slide('The prototype walks one borrower from diagnosis to a dated plan', 'Interface concept with synthetic data. The working build will replace these mock-ups.',
   'Demo path: sign in, load sample report, view diagnosis, move the simulator, accept the plan, open the dispute, load next report.');
  const scr=(i,t,cap)=>{ const x=.6+i*4.14; box(s,x,1.6,3.85,4.35,W,{line:SAGE,r:.05}); s.addShape(S.rect,{x:x+.02,y:1.68,w:3.81,h:.42,fill:{color:PINE},line:{type:'none'},objectName:`Bar ${i}`}); T(s,t,x+.2,1.68,3.4,.42,{color:W,bold:true,fontSize:13,valign:'middle'}); T(s,cap,x,6.08,3.85,.6,{fontSize:14}); return x+.2; };
  let x=scr(0,'Overview','1. See the score and what is holding it back');
  gauge(s,x+.72,2.2,2.0,[[180,222,RED],[224,276,GOLD],[278,360,SAGE]],'684','of 900',24);
  const F=M.factors(p); [['Payments',F.pay],['Utilisation',F.util],['Age',F.age],['Mix',F.mix],['New credit',F.fresh]].forEach(([l,v],k)=>{ const y=3.85+k*.4; T(s,l,x,y,1.1,.3,{fontSize:12,valign:'middle'}); box(s,x+1.15,y+.08,1.75,.14,LINE,{square:1}); box(s,x+1.15,y+.08,1.75*v,.14,v<.56?RED:v<.6?GOLD:GRN,{square:1}); T(s,Math.round(v*100)+'',x+2.98,y,.45,.3,{fontSize:12,bold:true,align:'right',valign:'middle'}); });
  x=scr(1,'What if?','2. Test choices before making them');
  [['Pay to cards','₹40,000',.7],['New applications','0 in 6 months',.02],['Resolve dispute','Yes',1]].forEach(([l,v,q],k)=>{ const y=2.3+k*.72; T(s,l,x,y,1.7,.3,{fontSize:12}); T(s,v,x+1.6,y,1.85,.3,{fontSize:12,bold:true,align:'right'}); box(s,x,y+.38,3.45,.07,LINE,{square:1}); box(s,x,y+.38,Math.max(.05,3.45*q),.07,GRN,{square:1}); dot(s,'',x+Math.min(3.25,3.45*q),y+.315,.2,GRN); });
  box(s,x,4.6,3.45,1.15,MIST); T(s,'Estimated score',x+.2,4.7,3,.28,{fontSize:12,color:MUT}); T(s,`${684+D.all.low} to ${684+D.all.high}`,x+.2,4.95,3.1,.45,{fontSize:24,bold:true,color:GRN}); T(s,'An estimate, not a promise',x+.2,5.42,3.1,.25,{fontSize:11,color:MUT});
  x=scr(2,'My plan','3. Follow dated steps, then check the result');
  [['Today','Send dispute for wrong late mark',rng(D.dispute),RED,W],['By the 15th',`Pay ${inr(opt[0])} to Card A`,'Before the 16th',GOLD,INK],['By the 15th',`Pay ${inr(opt[1])} to Card B`,`Plus ${inr(opt[2])} minimum on Card C`,GOLD,INK],['Six months','No new applications',rng(D.calm),GRN,W]].forEach(([a,b,c,f,tc],k)=>{ const y=2.25+k*.9; box(s,x,y,3.45,.8,MIST); dot(s,String(k+1),x+.12,y+.2,.4,f,tc,13); T(s,[{text:a,options:{fontSize:11,color:MUT,breakLine:true}},{text:b,options:{fontSize:13,bold:true,breakLine:true}},{text:c,options:{fontSize:11,color:GRN}}],x+.65,y+.05,2.75,.72,{valign:'middle'}); }); }

{ const s = slide('A modular monolith keeps the engine pure and bureaus swappable', 'Target architecture for the prototype build.',
   'Why a monolith: one developer, one deployable, clear module boundaries. Modules can be split out later if load requires it.');
  const lane=(y,h,t)=>{ box(s,.6,y,12.13,h,MIST); T(s,t,.8,y,1.5,h,{bold:true,fontSize:15,valign:'middle'}); };
  lane(1.6,.95,'Client'); lane(2.85,1.75,'API'); lane(4.9,.95,'Data');
  node(s,'Next.js web app, TypeScript, Tailwind',2.5,1.78,5.1,.6,PINE,W,15,{bold:true}); node(s,'Shared Zod schemas',7.9,1.78,2.3,.6,W,INK,14); node(s,'Accessible, mobile first',10.45,1.78,2.1,.6,W,INK,13);
  ['Auth and consent','Report import','Planner','Disputes','Reminders'].forEach((t,i)=>node(s,t,2.5+i*2.03,3.0,1.9,.6,GRN,W,14,{bold:true}));
  node(s,'Score engine: pure TypeScript package with no I/O, versioned rules',2.5,3.8,6.0,.62,GOLD,INK,15,{bold:true}); node(s,'BureauProvider interface',8.65,3.8,3.9,.62,W,INK,14,{bold:true});
  node(s,'PostgreSQL with Prisma',2.5,5.08,2.9,.6,W,INK,14,{bold:true}); node(s,'Redis and BullMQ jobs',5.6,5.08,2.9,.6,W,INK,14,{bold:true}); node(s,'Synthetic now',8.65,5.08,1.87,.6,GRN,W,13,{bold:true}); node(s,'Licensed later',10.68,5.08,1.87,.6,LINE,INK,13,{bold:true});
  arrow(s,5.05,2.4,5.05,2.98); arrow(s,3.95,4.62,3.95,5.06); arrow(s,7.05,4.62,7.05,5.06); arrow(s,9.58,4.44,9.58,5.06); arrow(s,11.6,4.44,11.6,5.06);
  [['Fastify API','Typed routes, schema validation, OpenAPI docs'],['Delivery','Docker Compose locally, GitHub Actions for checks'],['Observability','Structured logs without personal data, health checks']].forEach(([a,b],i)=>T(s,[{text:a+': ',options:{bold:true}},{text:b}],.6+i*4.14,6.08,3.85,.6,{fontSize:14})); }

{ const s = slide('Every estimate is stored with its inputs, so it can be checked later', 'Schema and API contract for the prototype. Amounts are stored as integer paise.');
  T(s,'Core data model',.6,1.6,6,.35,{bold:true,fontSize:18});
  const ent=(t,l,x,y,f=PINE)=>{ box(s,x,y,1.95,1.3,MIST); node(s,t,x,y,1.95,.4,f,W,13,{bold:true}); T(s,l,x+.12,y+.46,1.75,.8,{fontSize:12}); };
  ent('User','id, encrypted email\nlocale',.6,2.1); ent('Consent','purpose, granted\nexpires, revoked',.6,4.1); ent('Report','bureau, pulled at\nscore, consent',3.0,2.1); ent('Account','type, limit, balance\npayment history',5.4,2.1); ent('Plan','actions, low, high\nengine version',3.0,4.1,GRN); ent('Dispute','account, reason\nfiled, due, status',5.4,4.1);
  arrow(s,2.55,2.75,3.0,2.75); arrow(s,4.95,2.75,5.4,2.75); arrow(s,1.575,3.4,1.575,4.1); arrow(s,3.975,3.4,3.975,4.1); arrow(s,6.375,3.4,6.375,4.1); arrow(s,2.55,4.4,3.0,3.3);
  T(s,'When a new report arrives, the stored plan is compared with the real change. That record is what future calibration needs.',.6,5.7,6.75,.85,{fontSize:14,color:MUT});
  T(s,'API contract',7.75,1.6,4.9,.35,{bold:true,fontSize:18});
  const m=(a,b,c)=>[{text:a,options:{bold:true,color:GRN}},{text:b,options:{fontFace:'Courier New',fontSize:12}},c];
  s.addTable([[th('Verb'),th('Route'),th('Purpose')],m('POST','/consents','Grant access'),m('DELETE','/consents/:id','Withdraw, purge'),m('POST','/reports','Import report'),m('GET','/reports/:id/factors','Diagnosis'),m('POST','/simulations','What-if range'),m('POST','/plans','Ranked actions'),m('POST','/disputes','Open, start clock'),m('GET','/plans/:id/outcome','Estimate v actual')],{x:7.75,y:2.1,w:4.98,colW:[.85,2.35,1.78],rowH:.48,fontSize:13,color:INK,valign:'middle',border:{type:'solid',pt:.75,color:LINE},margin:[.03,.08,.03,.08],objectName:'API table'}); }

{ const s = slide('Consent and deletion are built in from the first release', 'Sources 11, 12 and 13. Engineering interpretation, not legal advice.',
   'If ScorePath is not itself an RBI specified user, it must work through a bureau agreement or partner.');
  s.addTable([[th('Rule'),th('What it asks for'),th('How the design handles it')],
   ['Bureau access','Consent-based sharing under an agreement with the bureau','Synthetic data now. A licensed partner sits behind the BureauProvider interface'],
   ['Retention','Shared credit data kept for at most six months, or until consent ends','Expiry date on every report and a daily purge job'],
   ['Access alerts','Bureau alerts the consumer by SMS or email when a specified user reads the report','Tell the user to expect the alert before each pull'],
   ['DPDP Rules 2025','Clear, separate notice for each purpose; duties apply from May 2027','Itemised consent screen and one-tap withdrawal']],
   {x:.6,y:1.65,w:12.13,colW:[2.0,4.9,5.23],rowH:[.42,.62,.62,.62,.62],fontSize:14,color:INK,valign:'middle',border:{type:'solid',pt:.75,color:LINE},margin:[.04,.12,.04,.12],objectName:'Compliance table'});
  [['Protect','TLS, field-level AES-256-GCM for identifiers, Argon2id password hashes'],['Restrict','Ownership check on every query, rate limits, short sessions in httpOnly cookies'],['Record','Append-only audit log of each access, with PAN and phone masked in logs']]
   .forEach(([a,b],i)=>T(s,[hd(a,GRN),{text:b,options:{fontSize:14}}],.6+i*4.14,5.15,3.8,1.45)); }

{ const s = slide('Quality gates test the money, the maths and the promises', 'Targets for the working build. Only the allocator check and the sample estimates have been run so far.');
  T(s,'How we will test',.6,1.6,6,.4,{bold:true,fontSize:20});
  [['Engine','Property tests: paying more never lowers the estimate; allocations never exceed cash or balance'],['API','Integration tests on a real PostgreSQL; one user can never read another user’s data'],['Journey','Playwright: report to plan to dispute to outcome, on mobile and desktop'],['Access','Automated WCAG 2.2 AA checks and full keyboard use']]
   .forEach(([a,b],i)=>{ const y=2.2+i*1.1; dot(s,String(i+1),.6,y,.45); T(s,[{text:a,options:{bold:true,fontSize:16,breakLine:true}},{text:b,options:{fontSize:14,color:MUT}}],1.25,y-.05,5.2,.95); });
  box(s,7.0,1.6,5.73,4.95,PINE);
  T(s,[hd('What we will not claim',GOLD,20),...['Estimates are not CIBIL scores and may be wrong','Constants are assumptions until calibrated on real outcomes','No guaranteed gains, and no removal of correct entries','Synthetic data proves the software, not the real-world effect'].map((t,i)=>({text:t,options:{bullet:true,fontSize:19,color:W,breakLine:i<3,paraSpaceAfter:14}}))],7.35,1.85,5.05,4.45,{valign:'middle'}); }

sec('Plan');
{ const s = slide('The build ships a usable slice at every phase', 'Phases are ordered by dependency. Each ends with a working demo.');
  s.addTable([[th('Phase'),th('What gets built'),th('Done when')],
   ['1. Foundation','Monorepo, database schema, sign-in, consent, synthetic report generator','A user can sign in and load a sample report'],
   ['2. Engine','Factor scores, three weight sets, allocator, reporting-date scheduler','Tests reproduce every number in this deck'],
   ['3. Core journey','Overview, simulator and ranked plan screens','A new user reaches a dated plan unaided'],
   ['4. Disputes and proof','Error rules, letters, 30-day clock, estimate v actual','A second report updates the outcome view'],
   ['5. Hardening','Security review, accessibility, end-to-end tests, deployment, README','All checks pass and a public demo is live']].map((r,i)=>i?[{text:r[0],options:{bold:true,color:GRN}},r[1],r[2]]:r),
   {x:.6,y:1.65,w:12.13,colW:[2.5,5.4,4.23],rowH:.62,fontSize:15,color:INK,valign:'middle',border:{type:'solid',pt:.75,color:LINE},margin:[.04,.12,.04,.12],objectName:'Roadmap table'});
  T(s,[{text:'After the prototype: ',options:{bold:true}},{text:'bureau partnership, calibration on consented outcomes, regional languages, and AI-written explanations that may only restate numbers from the engine.'}],.6,5.75,12.13,.8,{fontSize:15}); }

{ const s = slide('Success means verified improvement, not app opens', 'Metrics are proposals. Baselines come from the pilot.');
  box(s,.6,1.65,5.2,4.9,PINE);
  T(s,[{text:'North star',options:{fontSize:16,color:LINE,breakLine:true,paraSpaceAfter:10}},{text:'Share of users with a verified score gain within 90 days',options:{fontSize:30,bold:true,color:W,breakLine:true,paraSpaceAfter:16}},{text:'Measured from a new bureau report, against a comparison group. About 45% of monitors improve in six months anyway, so the raw share is not enough.',options:{fontSize:16,color:LINE}}],.95,1.95,4.5,4.3,{valign:'middle'});
  [['Activation','Users who finish their first action within 7 days'],['Accuracy','Actual changes that fall inside the estimated range'],['Disputes','Errors corrected within the 30-day limit'],['Business value','Rate-ready borrowers handed to Sure who get a lower rate'],['Guardrail','Missed payments and complaints must not rise']]
   .forEach(([a,b],i)=>{ const y=1.75+i*.98; dot(s,String(i+1),6.3,y,.5,i===4?RED:GRN); T(s,[{text:a,options:{bold:true,fontSize:18,breakLine:true}},{text:b,options:{fontSize:15,color:MUT}}],7.05,y-.06,5.68,.8); }); }

{ const s = pres.addSlide({ masterName:'DARK', sectionTitle:section }); s._dark=true;
  s.addText('Rank the action, time it, prove it', { placeholder:'title' });
  s.addText('Next: a working full-stack prototype that reproduces every number in this deck.', { placeholder:'body' });
  T(s,'Raj Mehta  |  Full-stack intern assignment',.8,6.5,6.5,.4,{color:LINE,fontSize:14});
  [['Rank','Free, high-impact fixes come before spending cash'],['Time','Payments land before the bureau reporting date'],['Prove','Each estimate is checked against the next report']].forEach(([a,b],i)=>{ const y=1.75+i*1.45; dot(s,String(i+1),8.1,y,.8,GOLD,INK,24); T(s,[{text:a,options:{bold:true,fontSize:22,color:W,breakLine:true}},{text:b,options:{fontSize:16,color:LINE}}],9.2,y-.05,3.5,1.15); }); }

{ const s = slide('Sources', 'Read as search extracts in December 2026; original pages could not be opened from the build environment. Recheck key figures before quoting.');
  const src=[['TransUnion CIBIL newsroom, credit monitoring report, March 2026','https://newsroom.transunioncibil.com/credit-monitoring-goes-mainstream-183-million-indians-now-self-monitor-their-cibil-score/'],
   ['SCC Online, RBI amendments to credit information reporting','https://www.scconline.com/blog/post/2025/12/06/rbi-amendment-directions-to-credit-information-reporting-acuuracy/'],
   ['Taxmann, weekly credit data submission','https://www.taxmann.com/post/blog/rbi-amends-credit-information-reporting-directions-to-mandate-weekly-credit-data-submission'],
   ['Taxmann, ₹100 a day compensation','https://www.taxmann.com/post/blog/rbi-mandates-cis-cics-to-compensate-complainants-with-rs-100-per-day-if-complaints-remain-unresolved-beyond-30-days/'],
   ['Finfod, home loan interest rates, 21 December 2026','https://www.finfod.com/rates/home-loan-interest-rates'],
   ['Sure, home loan platform and blog','https://www.sure.financial/'],
   ['myFICO, what is in your credit score','https://www.myfico.com/credit-education/credit-scores'],
   ['BankBazaar, CIBIL score calculation','https://www.bankbazaar.com/cibil/cibil-score-calculation.html'],
   ['Paytm, how the CIBIL score is calculated','https://paytm.com/blog/credit-score/how-cibil-score-is-calculated-key-factors-determining-your-creditworthiness-2/'],
   ['OneScore, Google Play listing','https://play.google.com/store/apps/details?id=tech.fplabs.score&hl=en_IN'],
   ['TaxGuru, RBI Credit Information Reporting Directions, 2025','https://taxguru.in/rbi/master-direction-reserve-bank-india-credit-information-reporting-directions-2025.html'],
   ['Moneylife, RBI revises master directions on credit information','https://www.moneylife.in/article/rbi-revises-master-directions-on-reporting-of-customers-credit-information/76056.html'],
   ['PIB, Digital Personal Data Protection Rules, 2025','https://pib.gov.in/PressReleasePage.aspx?PRID=2190655']];
  s.addTable(src.map(([t,u],i)=>[{text:String(i+1),options:{bold:true,color:GRN}},{text:t,options:{hyperlink:{url:u}}},{text:new URL(u).hostname.replace(/^www\./,''),options:{color:MUT}}]),{x:.6,y:1.5,w:12.13,colW:[.6,8.2,3.33],rowH:.385,fontSize:14,color:INK,valign:'middle',border:{type:'none'},margin:[.02,.08,.02,.08],objectName:'Sources table'}); }

(async()=>{ await pres.writeFile({ fileName:OUT }); if (process.env.APPLY_THEME) await require(process.env.APPLY_THEME).applyTheme(OUT, THEME); console.log(OUT); })();
