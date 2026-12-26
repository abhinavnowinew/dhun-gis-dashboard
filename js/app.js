/* Dhun v2 — satellite GIS + research questions + PLFA calculator + test gallery */
const fmt=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];

/* ---------- tabs ---------- */
$$('.tab').forEach(t=>t.addEventListener('click',()=>{
  $$('.tab').forEach(x=>x.classList.remove('active')); t.classList.add('active');
  document.getElementById(t.dataset.go)?.scrollIntoView({behavior:'smooth'});
  if(t.dataset.go==='satellite') setTimeout(()=>map.invalidateSize(),350);
}));

/* ---------- before/after ---------- */
const baRange=$('#baRange'), baClip=$('#baClip'), baHandle=$('#baHandle');
function ba(){const v=baRange.value; baClip.style.clipPath=`inset(0 ${100-v}% 0 0)`; baHandle.style.left=v+'%';}
baRange.addEventListener('input',ba); ba();

/* ---------- Q5 scenario ---------- */
function scen(){
  const s=+$('#scStorage').value||0, p=+$('#scPlant').value||0, a=+$('#scAqua').value||0;
  const okP=p<=s*.8, okA=a<=s*.8, both=(p+a)<=s*.8;
  $('#scOut').innerHTML=
   `<b>Scenario A — native planting:</b> ${p} ML vs 80% usable (${(s*.8).toFixed(1)} ML) → <b>${okP?'SUPPORTED':'OVER BUDGET'}</b><br>`+
   `<b>Scenario B — aquaculture expansion:</b> ${a} ML → <b>${okA?'SUPPORTED':'OVER BUDGET'}</b><br>`+
   `<b>Both together:</b> ${p+a} ML → <b>${both?'SUPPORTED':'NOT SUPPORTED'}</b> · `+
   (both?'Water budget allows the combined plan on these assumptions — still needs measured stage/pumping data before capital.':'Choose one, phase the other, or increase verified storage. An unsupported scenario must be rejected before spending.');
}
['scStorage','scPlant','scAqua'].forEach(id=>$('#'+id)?.addEventListener('input',scen)); scen();

/* ---------- PLFA calc ---------- */
function plfa(){
  let a=Math.max(4,Math.round(+$('#plAssays').value||4)); if(a%2)a++;
  $('#plAssays').value=a;
  const price=+$('#plPrice').value||0, h=+$('#plHandling').value||0, g=+$('#plGst').value||0;
  const ac=a*price, before=ac+h, gst=before*g/100;
  $('#rAssay').textContent=fmt(ac); $('#rHandling').textContent=fmt(h);
  $('#rBefore').textContent=fmt(before); $('#rGst').textContent=fmt(gst); $('#rTotal').textContent=fmt(before+gst);
}
['plAssays','plPrice','plHandling','plGst'].forEach(id=>$('#'+id)?.addEventListener('input',plfa)); plfa();

/* ---------- seeded points inside indicative polygon ---------- */
const DHUN=[26.711302,75.590133];
const C=[26.71490,75.59440];               // indicative centre, NE of Dhun pin
const HLAT=0.00203, HLON=0.00227;          // ~225 m half-sides ≈ 50 acres
function rng(seed){let s=seed;return()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff}}
const STRATA=[
 {id:'pond',name:'Pond / Earthworks',color:'#2f7fc4',quad:[-1,-1]},
 {id:'grading',name:'Proposed Grading',color:'#e79a1e',quad:[-1,1]},
 {id:'productive',name:'Productive / Planting',color:'#5da832',quad:[1,-1]},
 {id:'reference',name:'Undisturbed Reference',color:'#0fa3a3',quad:[1,1]}];
const soilPts=[];
STRATA.forEach((st,si)=>{
  const r=rng(997+si*131);
  for(let i=0;i<6;i++){
    const lat=C[0]+st.quad[0]*(0.15+r()*0.78)*HLAT;
    const lng=C[1]+st.quad[1]*(0.15+r()*0.78)*HLON;
    soilPts.push({lat,lng,stratum:st,id:`S${si+1}-${i+1}`});
  }
});
const byStratum=id=>soilPts.filter(p=>p.stratum.id===id);

/* ---------- Leaflet satellite map ---------- */
const map=L.map('map').setView(C,15);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{attribution:'Esri World Imagery · Dhun pin: Google Places geo',maxZoom:19}).addTo(map);
L.tileLayer('https://basemaps.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,opacity:.85}).addTo(map);
// verified Dhun pin
L.marker(DHUN).addTo(map).bindPopup('<b>Dhun (verified pin)</b><br>Chak Gulabpura, Jaipur<br>26.711302, 75.590133<br>500-acre existing bioreserve');
// indicative boundary
const poly=[[C[0]-HLAT,C[1]-HLON],[C[0]-HLAT,C[1]+HLON],[C[0]+HLAT,C[1]+HLON],[C[0]+HLAT,C[1]-HLON]];
L.polygon(poly,{color:'#fff',weight:2.5,dashArray:'8 6',fillOpacity:.05}).addTo(map)
 .bindPopup('<b>Indicative 50-acre pilot outline — UNVERIFIED</b><br>Offset from Dhun pin for this prototype. Replace with surveyed KML/SHP/GeoJSON before any earthworks. Points re-seat inside confirmed strata at M1.');
STRATA.forEach(st=>{
  L.rectangle([[C[0]-HLAT,C[1]-HLON],[C[0]+HLAT,C[1]+HLON]],{color:st.color,weight:1,fillOpacity:0}).addTo(map);
  const clat=C[0]+st.quad[0]*HLAT*.78, clng=C[1]+st.quad[1]*HLON*.78;
  L.marker([clat,clng],{icon:L.divIcon({className:'',html:`<span style="background:${st.color};color:#fff;padding:3px 8px;border-radius:999px;font:700 11px Inter,sans-serif;white-space:nowrap">${st.name}</span>`})}).addTo(map).setZIndexOffset(-100);
});
let layerGroup=L.layerGroup().addTo(map);
const pop=(t,b)=>`<b>${t}</b><br>${b}`;
function circ(p,color,r,html,title){return L.circleMarker([p.lat,p.lng],{radius:r,color:'#fff',weight:1.5,fillColor:color,fillOpacity:.95}).bindPopup(pop(p.id||title,html));}

const LAYERS={
 all(){soilPts.forEach(p=>circ(p,'#20302a',6,`Stratum: <b>${p.stratum.name}</b><br>Soil sites ×2 depths (0–15, 15–30 cm) + bulk density.<br>C6 baseline before earthworks.`).addTo(layerGroup)); return 24;},
 soil(){LAYERS.all(); return 24;},
 plfa(){
   const pts=[...soilPts.slice(0,8),...soilPts.slice(12,20)]; // 8 pairs: baseline + repeat positions shown distinct
   pts.slice(0,8).forEach((p,i)=>{circ(p,'#7c3aed',7,`PLFA <b>baseline</b> (M1, frozen custody). Pair ${i+1} of 8.`,'PLFA').addTo(layerGroup);
     const q=pts[i+8]; L.polyline([[p.lat,p.lng],[q.lat,q.lng]],{color:'#7c3aed',dashArray:'5 5',weight:2}).addTo(layerGroup);});
   pts.slice(8).forEach((p,i)=>circ(p,'#7c3aed',7,`PLFA <b>matched repeat</b>. Pair ${i+1} of 8 — same location protocol, frozen dispatch.`,'PLFA').addTo(layerGroup));
   return 16;},
 retention(){
   soilPts.filter((_,i)=>i<8||(i>=12&&i<18)).forEach((p,i)=>circ(p,'#be185d',7,`Intact core ${i<8?'baseline':'repeat (~M10–11)'} — retention curve θ vs kPa incl. FC & −1,500 kPa.`).addTo(layerGroup)); return 14;},
 infiltration(){
   [...byStratum('productive').slice(0,6),...byStratum('reference').slice(0,2)].forEach(p=>circ(p,'#0284c7',7,`Single-ring infiltration (mm/hr) + antecedent moisture. Before treatment & ~M10.`).addTo(layerGroup)); return 8;},
 moisture(){
   byStratum('productive').slice(0,6).forEach(p=>circ(p,'#15803d',8,`Logged probe @ ~15 cm, 15–60 min. Sentinel pair member (Q1/Q4).`).addTo(layerGroup));
   soilPts.filter(p=>p.stratum.id==='productive').forEach(p=>circ(p,'#86c98a',5,`Handheld check @ 0–15 & 15–30 cm — all 12 trial plots, fortnightly + post-rain.`).addTo(layerGroup));
   return 18;},
 vegetation(){
   STRATA.forEach((st,i)=>{const a=byStratum(st.id)[0],b=byStratum(st.id)[1];
     L.polyline([[a.lat,a.lng],[b.lat,b.lng]],{color:'#166534',weight:3}).addTo(layerGroup)
      .bindPopup(pop(`Transect ${i+1} · 50 m`,`${st.name} stratum. Fixed quadrats inside; cover % + species/morphospecies (C7).`));
     circ(a,'#166534',5,'Transect start.').addTo(layerGroup); circ(b,'#166534',5,'Transect end.').addTo(layerGroup);});
   return 4;},
 birds(){[0,1,2,3].forEach(i=>{const p=soilPts[i*6]; circ(p,'#4338ca',7,`Bird-count point ${i+1} — fixed point, fixed effort/time (C7). Occurrence ≠ abundance trend.`).addTo(layerGroup)}); return 4;},
 photo(){soilPts.filter((_,i)=>i%3===0).forEach(p=>circ(p,'#555',6,`Fixed photo point — same point/season/framing each visit (C7).`).addTo(layerGroup)); return 8;},
 climate(){
   [...byStratum('productive').slice(0,2),...byStratum('reference').slice(0,2)].forEach((p,i)=>circ(p,'#dc2626',7,`Shielded T/RH logger @ ~1.5 m, 15-min (${i<2?'project':'reference'} pair). Co-located 24–48 h pre/post.`).addTo(layerGroup));
   L.marker(C).addTo(layerGroup).bindPopup(pop('Weather station','Rain (mm) + wind (m/s, direction) — shared station for C2/C5.')); return 5;},
 wells(){
   const w=[[C[0]-HLAT*.55,C[1]-HLON*.55,'Well 1 — near pond (project)'],[DHUN[0]+.001,DHUN[1]+.001,'Well 2 — Dhun campus (existing)'],[C[0]+HLAT*.7,C[1]+HLON*.7,'Well 3 — reference comparator']];
   w.forEach(x=>L.circleMarker([x[0],x[1]],{radius:8,color:'#fff',weight:1.5,fillColor:'#ca8a04',fillOpacity:.95}).addTo(layerGroup).bindPopup(pop(x[2],'Monthly depth-to-water from fixed datum + pumping log (C3). <b>Indicative location</b> — confirm real wells & access at M1.')));
   return 3;},
 pilots(){
   const defs=[
     [byStratum('pond')[2],'#0284c7','Aquaculture (screened)','L1 welfare gates stocking. DO/temp/feed regime set by specialist.'],
     [byStratum('productive')[3],'#b45309','Salinity-tolerant crops (screened)','EC-fit species; C8/C9 records.'],
     [byStratum('productive')[4],'#2e7d5b','Algae / spirulina (screened)','Food-safety review (FAO) before any production.'],
     [byStratum('productive')[5],'#7a5c2e','Indigenous spinach (screened)','Local varieties; harvested kg, water/kg, labour.']];
   defs.forEach(d=>circ(d[0],d[1],9,d[3],d[2]).addTo(layerGroup)); return 4;}
};
function setLayer(name){
  layerGroup.clearLayers();
  const n=LAYERS[name]?LAYERS[name]():0;
  const lbl={all:'All soil points',soil:'Soil C6',plfa:'PLFA pairs',retention:'Retention cores',infiltration:'Infiltration C1',moisture:'Moisture C2',vegetation:'Vegetation transects C7',birds:'Bird points',photo:'Photo points',climate:'Climate C5 + station',wells:'Wells C3',pilots:'Production pilots Q6'}[name]||name;
  $('#mapcount').textContent=`Showing: ${lbl} · ${n} features`;
  $$('.chip').forEach(c=>c.classList.toggle('active',c.dataset.layer===name));
}
$$('.chip').forEach(c=>c.addEventListener('click',()=>setLayer(c.dataset.layer)));
setLayer('all');
setTimeout(()=>map.invalidateSize(),400);

/* ---------- test gallery C1-L1 ---------- */
const TESTS=[
 ['C1','Infiltration & erosion proxy','CORE','assets/tests/infiltration.jpg','Single-ring mm/hr + bare-ground % (fixed quads/photos); antecedent moisture, residue.','6 sentinel + 2 reference, pre & M10.','SL/ST/SS · IR audits','Ring geometry, volumes, timing sheets, photos. Cover ≠ tonnes eroded.'],
 ['C2','Soil moisture & plant-available water','CORE','assets/tests/moisture.jpg','6 logged probes + 12-plot handheld (2 depths) + retention curves → capacity mm.','Baseline pre-treatment; logger 15–60m, manual fortnightly + events; retention base + M10–11.','SL/ST + lab · PL · IR','Raw series, gravimetric calibration, EC, custody, lab curves, missing-data log.'],
 ['C3','Groundwater','CORE','assets/tests/well.jpg','Depth-to-water (m, fixed datum, dip meter) + EC/pH; pumping log.','≤3 wells monthly; quality pre/post-monsoon.','ST/hydrologist · SS · IR','Datum survey, dated sheets, pumping records, lab certs. No inferred recharge.'],
 ['C4','Water storage, use & quality','CORE','assets/tests/staffgauge.jpg','Staff-gauge stage, stage–volume (m³), withdrawals (L), EC/pH (+ funded extras).','Pre-work survey; gauge weekly→monthly; lab pre/post-monsoon.','ST/SS · hydrologist · IR','Survey + stage table, gauge photos, meter logs. Unknown seepage = residual.'],
 ['C5','Air temperature & humidity','CORE','assets/tests/climate.jpg','4 shielded loggers ~1.5 m: °C, RH% + rain/wind at station.','2 pairs, 12 mo, 15-min; co-location checks.','SL/ST · SS · IR','Raw files, calibration/co-location, siting/shade, weather, missing periods.'],
 ['C6','Soil carbon, salinity & land condition','CORE','assets/tests/soilcore.jpg','SOC g/kg + stock t/ha (BD, depth, coarse frag.), BD, EC, pH, texture, cover %.','24 sites×2 depths pre-earthworks; 16 repeats @8 sites ~M11.','SL/ST + lab · IR','Plan, cores, custody, certs, stock formula. Yr-1 SOC change may be undetectable.'],
 ['C7','Biodiversity & habitat','CORE','assets/tests/vegetation.jpg','Plant cover % + species/quads; birds per fixed effort; repeat photos.','4 transects, 4 bird pts, 8 photos pre + wet/dry.','BS + SS · IR','Effort/time/weather sheets, ID photos, coords (sensitive restricted).'],
 ['C8','Crop survival, yield & loss','CONDITIONAL','assets/dhun/soil.jpg','Survival %, saleable kg, rejected %, L/kg; counts/scales/meters.','Pre-plant baseline; matched plots; harvest cycles.','PL/farmer · SS · IR','Areas, scales, dated harvest & rejection records.'],
 ['C9','Agricultural inputs & risk','CONDITIONAL','assets/tests/spirulina.jpg','Seed/stock, materials kg/L, water, energy, cost ₹, safety measures — per plot/cycle.','Inventory pre-pilot; log each purchase/application.','PL/SS · SL safety · IR','Receipts, labels, application + safety records. Quantity ≠ toxicity proof.'],
 ['C10','Economics, finance & offtake','CONDITIONAL','assets/tests/aquaculture.jpg','Revenue/costs ₹, family labour hrs/₹, kg, margin, break-even ₹/kg, contracted kg.','Budget/demand pre-launch; per-cycle actuals + downside.','FL + PL · buyer · IR','Invoices, wage assumptions, signed terms, delivery/payment records.'],
 ['C11','Farmers, workers & skills','CORE','assets/tests/spirulina.jpg','Participants, training hrs, agreed pay ₹/day, payment timeliness, safety checklist.','Consented review at mobilisation + quarterly.','SG + SS · IR (anonymised)','Consent, timesheets/receipts, training + follow-up records.'],
 ['C12','Community & knowledge','CORE','assets/dhun/restoring.jpg','Consenting interviews/walks, participation, stated benefits/concerns/actions.','≤6 interviews + 2 walks; expectations start→final.','SG · holders control attribution · IR','Consent, guides, anonymised notes, action register. Counts ≠ trust.'],
 ['C13','Governance, rights & participation','CORE','assets/dhun/dhun-and-jaipur.jpg','Access/consent status, decisions, grievances, roles, resolution.','Record rights at mobilisation; quarterly review.','Dhon lead + SG · IR/legal','Signed access/consent, minutes, grievance trail. Not a title opinion.'],
 ['C14','Infrastructure & access','CORE','assets/tests/climate.jpg','Inventory/condition of gauges, irrigation, paths; inspected/due; safety fixes.','Pre-work inventory, monthly checks.','SS + engineer · DL · IR','Inspection/maintenance sheets, permissions, photos.'],
 ['L1','Fish welfare','CONDITIONAL','assets/tests/aquaculture.jpg','Daily mortalities %, water temp °C, DO mg/L, pH, feed kg (specialist thresholds).','Pre-stocking water/stock baseline; daily checks.','Aquaculture specialist + PL · IR','Stocking source, welfare/water logs, calibration, approvals. No stock until gates pass.']];
$('#testgrid').innerHTML=TESTS.map(t=>`
 <article class="testcard"><img src="${t[3]}" alt="${t[1]}" loading="lazy">
  <div class="tb"><h4><span>${t[0]}</span> ${t[1]}<em class="pill ${t[2]==='CONDITIONAL'?'cond':''}">${t[2]}</em></h4>
  <dl><div><dt>Measure:</dt> ${t[4]}</div><div><dt>When:</dt> ${t[5]}</div>
  <div><dt>Who:</dt> ${t[6]}</div><div><dt>Verifies with:</dt> ${t[7]}</div></dl></div></article>`).join('');

/* ---------- Lenses -> credits ledger (activity -> evidence -> claim -> shadow unit) ---------- */
/* tier: A evidence unit · B verified outcome claim (shadow credit) · C standard credit (gated off Yr1) · E enabler (oracle fact, no unit) */
const ACT=[
 ['Baseline soil sampling — 24 sites × 2 depths','soil','A','Evidence-ready · M1 gate','GPS points, depth-labelled samples, chain of custody, lab certs','Custody-complete sample set archived (Tier-A). Change claims only via repeat C6.'],
 ['Bulk-density intact cores (48)','soil','A','Evidence-ready · M1 gate','Core rings, volumes, coarse-fragment record','Enables SOC-stock & PAW calculations (Tier-A enabler for C6/C2 claims).'],
 ['Continuous moisture probes ×6 @ ~15cm (Q1)','soil','B','Pending verifier','Raw logger files, gravimetric calibration, EC, missing-data log','Verified moisture-persistence Δ vs paired control (per ha-season).'],
 ['Handheld moisture — 12 plots, 2 depths, fortnightly + post-rain','soil','B','Pending verifier','Dated handheld sheets tied to plot IDs & events','Supports C2 claim; alone = Tier-A series.'],
 ['Infiltration tests — 6 trial + 2 reference (C1)','soil','B','Pending verifier','Ring geometry, volumes, timing, antecedent moisture, photos','Δ infiltration mm/hr vs paired control → ha-seasons shadow units.'],
 ['Retention curves — 8 baseline + 6 repeat intact cores','soil','B','Pending lab quote','Lab θ-vs-kPa curves, suctions, custody','Δ plant-available water (mm/root depth) → storage-capacity units (m³/ha).'],
 ['Rainfall + applied-water logging (equal-pair irrigation)','soil','E','Enabler — no unit','Rain gauge log, litres per pair/plant, event times','Oracle fact: without it, Q1/Q4 outcome claims FAIL.'],
 ['Cover / mulch trial application (Q4 intervention)','soil','B','Gate: Q4 outcome','Randomisation, treatment dates, photos, plant inventory','Credit only if survival + water behaviour both pass (no credit for spreading mulch).'],
 ['Pond excavation + mud reuse / land levelling','soil','A','Gate: engineering sign-off','Pre/post surveys, cut volumes, salinity/sodicity tests, approvals','Recorded earthworks (Tier-A). Excavation itself earns no outcome credit.'],
 ['Staff gauge + stage–volume survey (C4)','soil','B','Evidence-ready','Survey, stage table, gauge photos, assumptions','ML storage RECORDED (fact). Attributed recharge: separate, stronger claim.'],
 ['Well dipping — ≤3 wells monthly (C3)','soil','A','Evidence-ready','Datum survey, dip sheets, pumping logs, lab certs','Baseline-referenced level series (Tier-A/B context). No recharge volume claimed.'],
 ['PLFA baseline + matched repeat (8 pairs, frozen)','carbon','B','M1-only · frozen','Frozen custody log, lab report (markers, not species/carbon proof)','Microbial-marker state/change records. Explicitly NOT stable-carbon proof.'],
 ['SOC stock — baseline + M11 repeats (C6)','carbon','C','EXCLUDED Yr1','Intact cores, BD, formula, lab certs, reference plots','Indicative tCO₂e = ΔtC/ha×ha×3.667 — shown greyed, 0 issuable in Year 1.'],
 ['Land-condition screening vs baseline (UNCCD logic)','carbon','B','Pending verifier','Land-cover maps, productivity proxy, strata-matched baselines','Verified land-condition state per stratum (avoid/reduce/reverse record).'],
 ['Shielded T/RH loggers ×4, paired (C5)','climate','B','Pending verifier','Raw 15-min files, co-location, siting/shade photos, calibration','Paired Δair-T/ΔRH distributions by season — exploratory (2 pairs).'],
 ['Weather station — rain + wind','climate','E','Enabler — no unit','Rain mm, wind m/s+direction, maintenance log','Oracle fact for C2/C5 claims.'],
 ['Advanced cooling / bioaerosol study design (optional)','climate','A','Design only','Literature + feasibility design doc (no sampling)','Design deliverable only. Zero measurement credits.'],
 ['Vegetation transects & quadrats — 4×50m (C7)','bio','B','Evidence-ready','Observer sheets (effort/weather), ID photos, coordinates','Verified cover % + species/morphospecies sets at fixed effort.'],
 ['Bird point counts — 4 fixed points (C7)','bio','B','Evidence-ready','Checklists with effort/time/conditions, ID photos','Verified occurrence records. Single sightings ≠ trend credits.'],
 ['Fixed photo points ×8','bio','A','Evidence-ready','Dated repeat photos, same point/season/framing','Evidence anchor for habitat/land claims across lenses.'],
 ['Native planting — Miyawaki / food forest (Vinod)','bio','B','Pending census','Species list, planted count, survival census, photos','Verified surviving natives by species (planted × survival).'],
 ['Habitat protection zoning — Stratum 4 reference','bio','A','Gate: agreement','Zone map, permitted/prohibited activities, steward record','Governance fact (Tier-A). Outcome credit only via C7 repeats.'],
 ['Aquaculture pilot operations (L1)','live','B','Gate: welfare+permits','Daily mortality, DO/temp/pH/feed logs, stocking source','Verified compliant cycles + saleable kg (welfare pass required).'],
 ['Salinity-tolerant crop pilot','live','B','Conditional activity','EC records, inputs, harvest/rejection sheets (C8/C9)','Verified saleable kg per L water, within welfare/safety gates.'],
 ['Spirulina / algae pilot','live','B','Conditional · food-safety','Pond logs, harvest, quality/safety checks','Verified saleable kg + water-quality pass records.'],
 ['Indigenous spinach pilot','live','B','Conditional activity','Varieties, harvest kg, labour hours, water L/kg','Verified kg + landrace varieties maintained (count).'],
 ['Input purchase & application logging (C9)','live','E','Enabler — no unit','Receipts, labels, quantities, safety checklist','Oracle fact: margin & safety claims fail without it.'],
 ['Harvest, grading & rejection recording (C8)','live','A','Evidence-ready','Scales, dated harvest/rejection sheets','Saleable-vs-rejected kg facts (Tier-A feeding C10 claims).'],
 ['Hotel delivery, acceptance & payment (Q7/C10)','live','B','Gate: signed terms','PO/contract, delivery notes, rejection & payment records','Verified delivered kg under signed offtake — the finance trigger. Estimates earn 0.'],
 ['Farmer unit-economics ledger (Q6)','live','B','Pending IR check','Receipts, timesheets, shadow-wage assumption, formulae','Auditable margin/break-even credential (finance-readiness, not saleable).'],
 ['School programme sessions (≥30 students + makerspace)','know','B','Consent-gated','Attendance (consented), session plans, safeguarding record','Verified participant-sessions (learning credential). Names never published.'],
 ['Knowledge interviews & field walks (C12)','know','A','Consent-gated','Consent forms, guides, anonymised notes, action register','Consented knowledge records with agreed attribution. No consent → no record.'],
 ['Worker pay, safety & skills records (C11)','know','B','Restricted data','Timesheets/receipts, safety checklist, training logs','Aggregated compliance facts (pay timeliness %). Raw records restricted.'],
 ['Governance decisions & grievances (C13)','know','A','Evidence-ready','Minutes, decision/grievance trail, rights register','Decision-trail facts — the authority record every other claim points to.'],
 ['Infrastructure inspection & maintenance (C14)','know','A','Evidence-ready','Dated inspection sheets, photos, corrective actions','Asset-condition facts (Tier-A) for gauges/irrigation/paths.'],
 ['GIS atlas layer updates + satellite checks','soil','A','Evidence-ready','Dated layers, source/resolution/accuracy metadata, versions','Digital-twin state (Tier-A anchor). Map change alone ≠ outcome credit.']];
const LENSNAME={soil:'💧 Soil & Water',climate:'🌡️ Climate',bio:'🦚 Biodiversity',carbon:'🌍 Carbon & Land',live:'🌾 Livelihood',know:'📚 Knowledge & Gov.'};
const TIERCLS={A:'lA',B:'lB',C:'lC',E:'lA'};
const TIERLBL={A:'Tier A · evidence',B:'Tier B · shadow credit',C:'Tier C · gated OFF',E:'Enabler · no unit'};
let lensFilter='all';
function renderLedger(){
  const q=($('#ledgerSearch').value||'').toLowerCase();
  const rows=ACT.filter(a=>(lensFilter==='all'||a[1]===lensFilter)&&(!q||(a[0]+a[4]+a[5]).toLowerCase().includes(q)));
  $('#ledgerBody').innerHTML=rows.map(a=>`<tr>
    <td>${a[0]}</td>
    <td>${LENSNAME[a[1]]}<br><span class="ltier ${TIERCLS[a[2]]}">${TIERLBL[a[2]]}</span></td>
    <td>${a[4]}</td><td>${a[5]}</td>
    <td><span class="lstat">${a[3]}</span></td></tr>`).join('')||'<tr><td colspan="5">No activities match — clear the search or pick another lens.</td></tr>';
  $('#ledgerCount').textContent=`${rows.length} of ${ACT.length} farm activities · Tier B = proposed shadow units only (independent signature required) · Tier C = 0 issued in Year 1`;
}
$$('#lensfilter .chip').forEach(c=>c.addEventListener('click',()=>{
  $$('#lensfilter .chip').forEach(x=>x.classList.remove('active')); c.classList.add('active');
  lensFilter=c.dataset.lens; renderLedger();
}));
$('#ledgerSearch').addEventListener('input',renderLedger);
renderLedger();

/* ---------- shadow-credit simulator (per-lens units, never summed) ---------- */
function sim(){
  const ha=+$('#simHa').value||0, inf=+$('#simInfil').value||0, paw=+$('#simPaw').value||0,
        pond=+$('#simPond').value||0, tr=+$('#simTrees').value||0, sv=+$('#simSurv').value||0,
        kg=+$('#simKg').value||0, soc=+$('#simSoc').value||0, socHa=+$('#simSocHa').value||0;
  const capM3=ha*paw*10;
  const alive=Math.round(tr*sv/100);
  const tco2=soc*socHa*3.667;
  $('#simOut').innerHTML=`
   <div class="simrow">💧 <b>${ha.toFixed(1)} ha-seasons</b> with verified infiltration/moisture outcome<small>Lens 1 · Tier B shadow — only if Δ vs paired control is signed (${inf} mm/hr in this scenario; the Δ itself is the science claim, ha is the credit scale).</small></div>
   <div class="simrow">💧 Capacity equivalent: <b>${capM3.toLocaleString('en-IN')} m³</b> of additional plant-available water storage<small>${ha} ha × ${paw} mm × 10 — a laboratory-capacity figure (retention curves), NOT water present today.</small></div>
   <div class="simrow">💧 Pond storage recorded: <b>${pond.toFixed(1)} ML</b><small>Stage-derived fact with stage–area–volume assumptions printed. NOT "recharge caused".</small></div>
   <div class="simrow">🦚 <b>${alive.toLocaleString('en-IN')}</b> verified surviving native plants<small>Lens 3 · Tier B — by species, from census (photo: ${tr.toLocaleString('en-IN')} planted × ${sv}%).</small></div>
   <div class="simrow">🌾 <b>${kg.toLocaleString('en-IN')} kg</b> verified saleable output delivered<small>Lens 5 · Tier B — only kg delivered &amp; accepted under signed terms count; estimates/interest = 0.</small></div>
   <div class="simrow excluded">🌍 ${tco2.toFixed(1)} tCO₂e indicative from ΔSOC — EXCLUDED from issuable total<small>Lens 4 · Tier C gated OFF Year 1: Δ may be undetectable in 12 months and no eligible methodology is confirmed. Shown only so finance sees what is NOT being claimed.</small></div>
   <div class="simrow" style="border-left-color:var(--ink)"><b style="color:var(--ink)">Issuable standard credits in Year 1: 0</b><small>Tier-B shadow units above exist for alignment — science, regeneration and finance discussions — until an independent verifier signs and a Tier-C standard (if any) accepts the methodology. No composite "regeneration score" is summed.</small></div>`;
}
['simHa','simInfil','simPaw','simPond','simTrees','simSurv','simKg','simSoc','simSocHa'].forEach(id=>$('#'+id)?.addEventListener('input',sim));
sim();

/* ---------- IXO-style front door: four-checks explainer + claim composer ---------- */
const FLOWTXT=[
 'Step 1 · CLAIM — The work is done in the field and a claim is made with evidence attached: GPS photos, logger files, lab certificates. The credit waits for proof.',
 'Step 2 · MATCH — Identities and plots are matched automatically: this probe, this plot ID, this steward, this timestamp. A photo from the wrong plot stops here.',
 'Step 3 · CHECK — The oracle checks criteria against the rubric: calibration valid? Paired control present? Equal irrigation logged? Each fact is true, false, or could-not-establish.',
 'Step 4 · CLOSE GAPS — A gap goes back to the steward as an exception with the exact missing item named — not a rejected season. Evidence is completed, then rechecked.',
 'Step 5 · AUTHORISE — The engine applies the published rules to the frozen facts and an independent reviewer signs. The decision receipt is replayable by anyone.',
 'Step 6 · CREDIT — A Tier-B shadow credit is recorded against the claim and the milestone recommendation is released to finance. Standard (Tier-C) issuance stays gated OFF in Year 1.'];
const flowExplain=$('#flowExplain');
function setFlow(i){
  $$('#flowChips .ix-flowchip').forEach((b,j)=>b.classList.toggle('active',j===i));
  if(flowExplain) flowExplain.textContent=FLOWTXT[i];
}
$$('#flowChips .ix-flowchip').forEach(b=>b.addEventListener('click',()=>setFlow(+b.dataset.step)));
setFlow(0);
/* auto-advance like ixo's 24-second explainer, pause on interaction */
let flowTimer=setInterval(()=>{const cur=$('#flowChips .ix-flowchip.active');const n=cur?((+cur.dataset.step+1)%6):0;setFlow(n);},4000);
$$('#flowChips .ix-flowchip').forEach(b=>b.addEventListener('click',()=>{clearInterval(flowTimer);},{once:true}));

/* claim composer — local drafts only, nothing sent */
const LENS2={soil:'💧 Soil & Water',climate:'🌡️ Climate & Cooling',bio:'🦚 Biodiversity',carbon:'🌍 Carbon & Land',live:'🌾 Livelihood',know:'📚 Knowledge & Governance'};
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function loadDrafts(){try{return JSON.parse(localStorage.getItem('dhunClaims')||'[]')}catch(e){return[]}}
function saveDrafts(d){try{localStorage.setItem('dhunClaims',JSON.stringify(d))}catch(e){}}
function renderDrafts(){
  const d=loadDrafts(); const box=$('#claimDrafts'); if(!box) return;
  box.innerHTML=d.map((x,i)=>`<div class="claimdraft"><b>DRAFT ${String(i+1).padStart(2,'0')} · ${esc(LENS2[x.lens]||x.lens)} · STATUS: EVIDENCE NEEDED</b>${esc(x.text)}<span>Next check: match plot ID + attach GPS evidence → oracle facts → independent signature → Tier-B shadow credit. Stored only in this browser.</span></div>`).join('');
}
$$('#claimSuggest [data-suggest]').forEach(b=>b.addEventListener('click',()=>{$('#claimText').value=b.dataset.suggest;$('#claimText').focus();}));
$('#claimForm')?.addEventListener('submit',e=>{
  e.preventDefault();
  const text=$('#claimText').value.trim(); if(!text) return;
  const d=loadDrafts(); d.unshift({text,lens:$('#claimLens').value,ts:Date.now()}); saveDrafts(d.slice(0,12));
  $('#claimText').value=''; renderDrafts();
  $('#claimDrafts')?.scrollIntoView({behavior:'smooth',block:'nearest'});
});
renderDrafts();

/* ---------- ALL OF DHUN — one typical day, simultaneous field map ---------- */
const T=(h,m=0)=>h*60+m;
const DAYLOCS={
 bio:{n:'Bioreserve forest & bird points',ll:[26.7103,75.5883],c:'#4338ca'},
 food:{n:'Food forests / Miyawaki blocks',ll:[26.7072,75.5862],c:'#166534'},
 farms:{n:'Farms & Dairy (south)',ll:[26.7058,75.5922],c:'#7a5c2e'},
 haveli:{n:'Haveli hub — data, lab dispatch, decisions',ll:[26.7121,75.5912],c:'#111111'},
 school:{n:'School & Makerspace — at pilot plot',ll:[26.7149,75.5921],c:'#b45309'},
 pilot:{n:'50-acre pilot — probes & cover trial',ll:[26.7149,75.5944],c:'#15803d'},
 pond:{n:'Pilot pond, staff gauge & earthworks',ll:[26.7159,75.5933],c:'#0284c7'},
 prod:{n:'Production pilots (SE of pilot plot)',ll:[26.7139,75.5956],c:'#be185d'},
 stables:{n:'Stables — Marwari & Sindhi horses',ll:[26.7126,75.5972],c:'#6b4f2a'},
 watershed:{n:'Watershed farm ponds (region, SE)',ll:[26.6935,75.6095],c:'#0284c7'},
 commons:{n:'Forest Project commons (region, SW)',ll:[26.7012,75.5818],c:'#166534'}};
/* [start,end,loc,title,crew,measurable,effects(counterKey:ratePerHour)] — ILLUSTRATIVE cadence model */
const DAYEV=[
 [T(5,30),T(19),  'pilot','Soil probes + climate loggers syncing (continuous)','Devices · 6 probes @15cm + 4 loggers @1.5m','Moisture %, air T/RH — Q1/Q3',{readings:40}],
 [T(5,30),T(7),   'bio','Dawn bird count — fixed points','BS + steward','Species occurrences, matched effort (C7)',{species:8,photos:4}],
 [T(6),T(7,30),   'pond','Morning stage gauge + well dipping','ST · SS','Pond stage m, well depth-to-water (C3/C4)',{samples:6,photos:3}],
 [T(6,30),T(8),   'pilot','Equal-pair irrigation (cover trial)','Sunil + stewards','Litres/pair logged — Q4 oracle fact',{waterL:900,photos:2}],
 [T(7),T(9),      'food','Plantation watering & survival rounds','Vinod + crew','Plants checked/alive by species',{plants:70,photos:3}],
 [T(7),T(8),      'bio','Wellness session in the bioreserve','Practitioner + guests','Participant-hours in landscape',{peopleH:12}],
 [T(7,30),T(9,30),'pilot','Handheld moisture round — 12 plots × 2 depths','ST (fortnightly cadence day)','Moisture @0–15 & 15–30cm (C2)',{samples:14}],
 [T(8),T(10),     'farms','Farm & dairy rounds — grazing, feeding, soil care','Farm team','Grains/pulses/veg + cattle/poultry care',{tasks:6,photos:2}],
 [T(8,30),T(11,30),'school','School & Makerspace field session (≥30 students)','Teachers + Sunil','Participant-hours on pilot plot (C12)',{peopleH:30,photos:8}],
 [T(9),T(11),     'pilot','Infiltration pair tests (campaign window)','SL/ST','mm/hr vs paired control (C1)',{samples:8,photos:3}],
 [T(9,30),T(11),  'prod','Pilot tending — spirulina, spinach, saline crops, aqua checks','PL + farmers','EC, growth, welfare checks (C8/L1)',{samples:6,kg:8}],
 [T(7),T(8),      'stables','Stable morning routines','Stable team','Horse care, behaviour records',{tasks:4}],
 [T(9,30),T(11,30),'pond','Earthworks & baseline-hold supervision (gated)','Engineer + SL sign-off','Pre/post survey extents — no dig before baseline (Q2)',{photos:6}],
 [T(11),T(12),    'haveli','Frozen-sample dispatch & custody check','ST + lab courier','PLFA/soil custody chain intact',{samples:4,claims:1}],
 [T(12,30),T(13,30),'haveli','Culinary / hotel delivery quality check','FL + kitchen','Accepted kg vs rejection (Q7/C10)',{kg:25,photos:2}],
 [T(13),T(15),    'haveli','Data QA — oracle facts & claim checks','DL + independent reviewer','Completeness, calibration, GPS/time (dMRV)',{claims:3}],
 [T(14),T(16),    'watershed','Watershed pond rotation visits (60 ponds)','Water Project crew','Pond stage/care across 75km²',{tasks:5,photos:6}],
 [T(14,30),T(16,30),'commons','Forest Project commons — planting & care','Community stewards','Native trees surviving, by site',{plants:40,photos:4}],
 [T(15),T(17),    'bio','Photo points ×8 + vegetation transects','BS + SS','Cover % & species at fixed effort (C7)',{photos:10,species:3}],
 [T(16),T(17),    'stables','Stable afternoon routines','Stable team','Horse care records',{tasks:4}],
 [T(16),T(17,30), 'pilot','Afternoon moisture + probe calibration check','ST','Drift check vs gravimetric (C2)',{samples:10}],
 [T(17),T(18),    'pond','Evening stage & well levels','ST/SS','Daily Δ vs rain & pumping (Q2)',{samples:6,photos:3}],
 [T(17,30),T(18,30),'haveli','Day close — claims drafted, tomorrow planned','All leads (Haveli)','Signed-ready claims queued for review',{claims:4}]];
const COUNTERS=[
 ['readings','Logger readings synced'],['waterL','Litres applied'],['plants','Plants watered / checked'],
 ['samples','Samples & readings taken'],['species','Species recorded today'],['peopleH','Participant-hours'],
 ['photos','Evidence photos'],['claims','Claims drafted / checked'],['kg','kg harvested → delivered'],['tasks','Farm / care tasks']];
const dayMap=L.map('dayMap').setView([26.7110,75.5915],14);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{attribution:'Esri World Imagery',maxZoom:19}).addTo(dayMap);
L.tileLayer('https://basemaps.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,opacity:.85}).addTo(dayMap);
L.marker(DHUN).addTo(dayMap).bindPopup('<b>Dhun — verified pin</b><br>26.711302, 75.590133 · 500-acre bioreserve');
L.circle(DHUN,{radius:850,color:'#fff',weight:2,dashArray:'7 6',fillColor:'#2e7d5b',fillOpacity:.06}).addTo(dayMap).bindPopup('Existing 500-acre Dhun (indicative extent — verify boundary)');
L.polygon([[C[0]-HLAT,C[1]-HLON],[C[0]-HLAT,C[1]+HLON],[C[0]+HLAT,C[1]+HLON],[C[0]+HLAT,C[1]-HLON]],{color:'#fff',weight:2.5,dashArray:'8 6',fillOpacity:.08}).addTo(dayMap).bindPopup('<b>New 50-acre pilot (indicative)</b> — replace with surveyed boundary');
const dayMarkers={};
Object.entries(DAYLOCS).forEach(([k,v])=>{
  dayMarkers[k]=L.circleMarker(v.ll,{radius:9,color:'#fff',weight:2,fillColor:'#9db3a8',fillOpacity:.95}).addTo(dayMap)
    .bindPopup(`<b>${v.n}</b><br><span id="daypop-${k}">—</span>`);
});
$('#dayLegend').innerHTML=Object.values(DAYLOCS).map(v=>`<span>${v.n}</span>`).join('');
const fmtClock=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const fmtN=n=>Math.round(n).toLocaleString('en-IN');
let dayTimer=null;
function updateDay(now){
  const active=DAYEV.filter(e=>now>=e[0]&&now<e[1]);
  const done=DAYEV.filter(e=>now>=e[1]).length;
  const later=DAYEV.length-done-active.length;
  $('#dayTime').textContent=fmtClock(now); $('#dayTime2').textContent=fmtClock(now);
  $('#dayNowCount').textContent=active.length;
  const sc=$('#dayScrub'); if(+sc.value!==now) sc.value=now;
  Object.entries(DAYLOCS).forEach(([k,v])=>{
    const st=active.some(e=>e[2]===k)?'active':(DAYEV.some(e=>e[2]===k&&now>=e[1])?'done':'future');
    dayMarkers[k].setStyle({radius:st==='active'?13:9,fillColor:st==='active'?v.c:(st==='done'?'#20302a':'#9db3a8'),fillOpacity:st==='future'?.55:.97});
    const evs=DAYEV.filter(e=>e[2]===k).map(e=>`${fmtClock(e[0])}–${fmtClock(e[1])} ${e[3]}`).join('<br>');
    const pop=document.getElementById('daypop-'+k); if(pop) pop.innerHTML=evs;
  });
  $('#dayNow').innerHTML=active.length?active.map(e=>`<li><b>${e[3]}</b><em>${DAYLOCS[e[2]].n}</em><br>${e[4]} · moves: ${e[5]}</li>`).join(''):'<li><b>Field quiet</b>—between rounds. Loggers keep recording.</li>';
  $('#dayLater').textContent=`${done} activities done today · ${later} still to come · ${DAYEV.length} scheduled blocks on this illustrative day`;
  const totals={};
  DAYEV.forEach(e=>{const el=Math.max(0,Math.min(now,e[1])-e[0])/60; if(el<=0)return;
    Object.entries(e[6]).forEach(([k,r])=>totals[k]=(totals[k]||0)+el*r);});
  $('#dayCounters').innerHTML=COUNTERS.map(([k,l])=>`<div class="counter"><b>${fmtN(totals[k]||0)}</b><span>${l}</span></div>`).join('');
}
$('#dayScrub').addEventListener('input',e=>updateDay(+e.target.value));
$('#dayPlay').addEventListener('click',function(){
  if(dayTimer){clearInterval(dayTimer);dayTimer=null;this.textContent='▶ Play the day';return;}
  this.textContent='⏸ Pause'; let t=+$('#dayScrub').value; if(t>=1140)t=330;
  dayTimer=setInterval(()=>{t+=5; if(t>=1140){t=1140;clearInterval(dayTimer);dayTimer=null;$('#dayPlay').textContent='▶ Replay the day';} updateDay(t);},140);
});
updateDay(480);
setTimeout(()=>dayMap.invalidateSize(),350);
