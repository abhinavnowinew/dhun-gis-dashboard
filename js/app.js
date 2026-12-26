/* ============ Dhun × FreeDesign — Regenerative Landscape GIS & Sampling Dashboard ============ */

// ----------------------------- State -----------------------------
const STATE = {
  view: 'dashboard',
  testLayer: 'all',
  plfa: {
    assays: 16,
    pricePerAssay: 18940,
    handling: 100000,
    gst: 18
  }
};

// ----------------------------- Helpers -----------------------------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function roundToEven(n) {
  n = Math.max(4, Math.round(n));
  return n % 2 === 0 ? n : n + 1;
}

function formatINR(n) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n);
}

// ----------------------------- Navigation -----------------------------
function initNav() {
  $$('.nav-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const view = link.dataset.view;
      STATE.view = view;
      $$('.nav-link').forEach(l => l.classList.remove('active'));
      link.classList.add('active');
      $$('.view').forEach(v => v.classList.remove('active'));
      $(`#${view}`).classList.add('active');
      if (view === 'gis') {
        setTimeout(() => drawMap(), 50);
      }
    });
  });
}

// ----------------------------- PLFA Calculator -----------------------------
function updatePLFA() {
  const assays = roundToEven(Number($('#plfaAssays').value) || 4);
  const price = Number($('#plfaPrice').value) || 0;
  const handling = Number($('#plfaHandling').value) || 0;
  const gst = Number($('#plfaGst').value) || 0;

  STATE.plfa.assays = assays;
  STATE.plfa.pricePerAssay = price;
  STATE.plfa.handling = handling;
  STATE.plfa.gst = gst;

  const assayCost = assays * price;
  const beforeTax = assayCost + handling;
  const gstAmt = beforeTax * (gst / 100);
  const grandTotal = beforeTax + gstAmt;

  $('#plfaAssays').value = assays;

  $('#resAssayCost').textContent = formatINR(assayCost);
  $('#resHandling').textContent = formatINR(handling);
  $('#resPlfaTotal').textContent = formatINR(beforeTax);
  $('#resGst').textContent = formatINR(gstAmt);
  $('#resGrandTotal').textContent = formatINR(grandTotal);
}

function initPLFA() {
  $$('#plfaAssays, #plfaPrice, #plfaHandling, #plfaGst').forEach(input => {
    input.addEventListener('input', updatePLFA);
  });
  updatePLFA();
}

// ----------------------------- GIS Canvas -----------------------------
const canvas = $('#gisMap');
const ctx = canvas.getContext('2d');

const W = canvas.width;
const H = canvas.height;

// Plot margins
const PX = 40, PY = 50;
const PW = W - PX * 2;
const PH = H - PY - 90; // leave room for bottom labels

// 4 strata zones approximating the proposal:
// 1 Pond / Earthworks (top-left), 2 Proposed Grading (top-right),
// 3 Productive / Planting (bottom-left), 4 Undisturbed Reference (bottom-right)
const STRATA = [
  { id: 'pond', name: 'Pond / Earthworks', color: '#4a90d9', pts: 6 },
  { id: 'grading', name: 'Proposed Grading', color: '#f5a623', pts: 6 },
  { id: 'productive', name: 'Productive / Planting', color: '#7ed321', pts: 6 },
  { id: 'reference', name: 'Undisturbed Reference', color: '#50e3c2', pts: 6 }
];

// Generate deterministic pseudo-random points inside each stratum quadrant
function seededRandom(stratum, index) {
  // simple deterministic seed
  let s = (stratum.charCodeAt(0) * 31 + index * 17 + 997) | 0;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function generatePoints() {
  const points = [];
  const cx = PX + PW / 2;
  const cy = PY + PH / 2;
  const hw = PW / 2;
  const hh = PH / 2;

  STRATA.forEach((s, si) => {
    const rnd = seededRandom(s.id, si);
    // quadrant bounds
    const x0 = si % 2 === 0 ? PX : cx;
    const x1 = si % 2 === 0 ? cx : PX + PW;
    const y0 = si < 2 ? PY : cy;
    const y1 = si < 2 ? cy : PY + PH;

    for (let i = 0; i < s.pts; i++) {
      const x = x0 + rnd() * (x1 - x0 - 24) + 12;
      const y = y0 + rnd() * (y1 - y0 - 24) + 12;
      points.push({
        id: `${s.id}-${i + 1}`,
        stratum: s.id,
        x, y,
        label: `${s.name.charAt(0)}${si + 1}-${i + 1}`
      });
    }
  });
  return points;
}

const POINTS = generatePoints();

// Test layer -> which point ids to highlight + what to draw
const LAYER_DEFS = {
  all: { label: 'All sampling points', color: '#1f2a33' },
  plfa: { label: 'PLFA microbial profiling — 8 paired locations (baseline + repeat)', color: '#7c3aed' },
  soil: { label: 'Soil carbon & land condition — 24 sites × 2 depths', color: '#b45309' },
  bulk: { label: 'Bulk-density cores — 48 cores', color: '#0f766e' },
  retention: { label: 'Retention curves — 8 base + 6 repeat intact cores', color: '#be185d' },
  infiltration: { label: 'Infiltration tests — 8 plots + 2 reference', color: '#0284c7' },
  moisture: { label: 'Moisture probes — 6 logged + 12 handheld plots', color: '#15803d' },
  vegetation: { label: 'Vegetation transects — 4 × 50 m', color: '#166534' },
  birds: { label: 'Bird-count points — 4 fixed points', color: '#4338ca' },
  photo: { label: 'Photo points — 8 fixed points', color: '#6b7280' },
  climate: { label: 'Climate loggers — 4 pairs + weather station', color: '#dc2626' },
  wells: { label: 'Wells — up to 3 existing', color: '#ca8a04' }
};

// Select which points belong to each test layer
function pointsForLayer(layer) {
  if (layer === 'all') return POINTS;
  // Deterministically assign points to test layers
  return POINTS.filter(p => {
    const idx = POINTS.indexOf(p);
    switch (layer) {
      case 'plfa': return idx < 16; // 8 pairs baseline+repeat
      case 'soil': return idx < 24;
      case 'bulk': return idx < 48; // all soil points get bulk density
      case 'retention': return idx < 14;
      case 'infiltration': return idx < 10;
      case 'moisture': return idx < 18;
      case 'vegetation': return idx < 16;
      case 'birds': return idx < 8;
      case 'photo': return idx < 16;
      case 'climate': return idx < 8;
      case 'wells': return idx < 6;
      default: return true;
    }
  });
}

// Draw strata zones
function drawStrata() {
  const cx = PX + PW / 2;
  const cy = PY + PH / 2;
  const hw = PW / 2;
  const hh = PH / 2;

  const zones = [
    { x: PX, y: PY, w: hw, h: hh, s: STRATA[0] }, // top-left pond
    { x: cx, y: PY, w: hw, h: hh, s: STRATA[1] }, // top-right grading
    { x: PX, y: cy, w: hw, h: hh, s: STRATA[2] }, // bottom-left productive
    { x: cx, y: cy, w: hw, h: hh, s: STRATA[3] }  // bottom-right reference
  ];

  zones.forEach(z => {
    ctx.fillStyle = z.s.color + '1a'; // alpha
    ctx.fillRect(z.x, z.y, z.w, z.h);
    ctx.strokeStyle = z.s.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(z.x, z.y, z.w, z.h);

    // label
    ctx.fillStyle = z.s.color;
    ctx.font = 'bold 12px ' + varFontSans();
    ctx.fillText(z.s.name, z.x + 10, z.y + 20);
    ctx.fillStyle = '#6b7280';
    ctx.font = '11px ' + varFontSans();
    ctx.fillText(`${z.s.pts} sample points`, z.x + 10, z.y + 36);
  });

  // outer boundary
  ctx.strokeStyle = '#1f2a33';
  ctx.lineWidth = 3;
  ctx.strokeRect(PX, PY, PW, PH);
  ctx.fillStyle = '#1f2a33';
  ctx.font = 'bold 13px ' + varFontSans();
  ctx.fillText('50-acre pilot plot — <500 m from Dhon', PX + 10, PY - 14);
}

function varFontSans() { return getComputedStyle(document.documentElement).fontFamily || 'Inter, sans-serif'; }

// Draw points
function drawPoints(activePoints, highlightLayer) {
  activePoints.forEach(p => {
    const def = LAYER_DEFS[highlightLayer] || LAYER_DEFS.all;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = def.color;
    ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // label
    ctx.fillStyle = '#374151';
    ctx.font = '10px ' + varFontSans();
    ctx.textAlign = 'center';
    ctx.fillText(p.label, p.x, p.y - 8);
  });
  ctx.textAlign = 'start';
}

// Draw connectors for PLFA pairs (baseline -> repeat)
function drawPLFALines(points) {
  // pair first 8 with next 8
  for (let i = 0; i < 8; i++) {
    const a = points[i];
    const b = points[i + 8];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = '#7c3aed44';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
    // mid label
    ctx.fillStyle = '#7c3aed';
    ctx.font = '10px ' + varFontSans();
    ctx.textAlign = 'center';
    ctx.fillText('pair', (a.x + b.x) / 2, (a.y + b.y) / 2 - 6);
  }
  ctx.textAlign = 'start';
}

// Draw transect lines for vegetation
function drawTransects(points) {
  // 4 transects, one per stratum area
  const transects = [
    [POINTS[0], POINTS[1]],
    [POINTS[6], POINTS[7]],
    [POINTS[12], POINTS[13]],
    [POINTS[18], POINTS[19]]
  ];
  transects.forEach(([a, b]) => {
    if (!a || !b) return;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#166534';
    ctx.font = '10px ' + varFontSans();
    ctx.fillText('50 m transect', (a.x + b.x) / 2 + 8, (a.y + b.y) / 2);
  });
}

function drawClimateStation() {
  const cx = PX + PW * 0.5;
  const cy = PY + PH * 0.5;
  ctx.fillStyle = '#dc2626';
  ctx.beginPath(); ctx.arc(cx, cy, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#374151';
  ctx.font = '10px ' + varFontSans();
  ctx.fillText('Weather station', cx + 8, cy + 4);
}

function drawWells(points) {
  const wells = points.filter(p => p.stratum === 'pond' || p.stratum === 'reference').slice(0, 3);
  wells.forEach(p => {
    ctx.fillStyle = '#ca8a04';
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#374151';
    ctx.font = '10px ' + varFontSans();
    ctx.fillText('well', p.x + 7, p.y + 3);
  });
}

function drawMap() {
  if (!canvas) return;
  ctx.clearRect(0, 0, W, H);

  drawStrata();

  const active = pointsForLayer(STATE.testLayer);

  // optional overlays
  if (STATE.testLayer === 'plfa') drawPLFALines(POINTS);
  if (STATE.testLayer === 'vegetation') drawTransects(POINTS);
  if (STATE.testLayer === 'climate') drawClimateStation();
  if (STATE.testLayer === 'wells') drawWells(POINTS);

  drawPoints(active, STATE.testLayer);

  // update legend
  const def = LAYER_DEFS[STATE.testLayer] || LAYER_DEFS.all;
  const legend = $('#mapLegend');
  legend.innerHTML = `
    <div class="legend-item"><div class="legend-dot" style="background:${def.color}"></div><strong>${def.label}</strong></div>
    <div class="legend-item"><div class="legend-dot" style="background:#1f2a33"></div>Boundary &amp; strata</div>
  `;
}

function initGIS() {
  const select = $('#testLayer');
  select.addEventListener('change', (e) => {
    STATE.testLayer = e.target.value;
    drawMap();
  });
  drawMap();
}

// ----------------------------- Dashboard quick stats (optional animation) -----------------------------
function initDashboard() {
  // nothing dynamic needed; static HTML is sufficient
}

// ----------------------------- Boot -----------------------------
document.addEventListener('DOMContentLoaded', () => {
  initNav();
  initPLFA();
  initGIS();
  initDashboard();
});
