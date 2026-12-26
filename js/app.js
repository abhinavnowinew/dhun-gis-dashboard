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
