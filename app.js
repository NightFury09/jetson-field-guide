{
const J = window.JG;
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const M = Object.fromEntries(J.modules.map(m => [m.id, m]));
const img = k => `img/${k}.webp`;
const fmt = n => n.toLocaleString('en-IN');
const perfTxt = m => `${fmt(m.perf)} ${m.unit}`;
const short = n => n.replace('Jetson ', '').replace(' Industrial', ' Ind.');
const store = {get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch {} }};

/* ---------- mode routing ---------- */
const SUBS = {
  training: [['t-edge','Why edge'],['t-family','Portfolio'],['t-anatomy','Three parts'],['t-kits','Dev kits'],['t-uses','Use cases'],['t-compare','Compare'],['t-videos','Videos'],['t-fae','Loop in an FAE'],['t-faq','FAQ']],
  sales: [['s-show','Showcase'],['s-find','Find the fit'],['s-cap','Capture sheet']]
};
let mode = '';
function route() {
  const h = location.hash.slice(1);
  const m = (h === 'sales' || h.startsWith('s-')) ? 'sales' : 'training';
  if (m !== mode) {
    mode = m;
    $('#training').hidden = m !== 'training';
    $('#sales').hidden = m !== 'sales';
    $('#m-train').toggleAttribute('aria-current', m === 'training'); $('#m-train').setAttribute('aria-current', m === 'training' ? 'page' : 'false');
    $('#m-sales').setAttribute('aria-current', m === 'sales' ? 'page' : 'false');
    $('#subnav').innerHTML = SUBS[m].map(([id, t]) => `<a href="#${id}">${t}</a>`).join('');
    if (h === 'sales' || h === 'training' || !h) window.scrollTo(0, 0);
    if (m === 'training') simResize(); else sUpd();
  }
  if (h && h !== 'sales' && h !== 'training') document.getElementById(h)?.scrollIntoView();
}
window.addEventListener('hashchange', route);

/* ---------- edge vs cloud simulation ---------- */
const cv = $('#sim'), cx = cv.getContext('2d');
const P = {speed: 2, cams: 12, cut: false};
const SLOW = 6, GATE_M = 0.6, SPACING_M = 0.32, DEFECT = 0.24, UPLINK = 100, STREAM = 4;
let W = 0, H = 0, simT = 0, lastSpawn = -9, parcels = [], seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const lanes = ['cloud', 'edge'].map(k => ({k, n: 0, caught: 0, missed: 0, lat: []}));
function resetSim() { parcels = []; lastSpawn = simT - 9; lanes.forEach(l => { l.n = l.caught = l.missed = 0; l.lat = [] }); }
function simResize() {
  const r = cv.getBoundingClientRect(), d = devicePixelRatio || 1;
  if (!r.width) return;
  W = r.width; H = r.height; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
}
const ro = new ResizeObserver(simResize); ro.observe(cv);
function cloudLatency() {
  if (P.cut) return Infinity;
  const load = P.cams * STREAM / UPLINK;
  const upload = 2 / (UPLINK / Math.max(1, P.cams));             // one 2 Mbit frame on a shared uplink
  const queue = load < 0.95 ? 0.02 * load / (1 - load) : 0.4 + (load - 0.95) * 1.2;
  return Math.min(3, 0.09 + 0.03 + upload + queue + rnd() * 0.06);
}
function geo(i) {
  const lh = H / 2, top = i * lh, by = top + lh * 0.64;
  const xc = W * 0.2, xg = W * 0.62, ppm = (xg - xc) / GATE_M;
  return {top, lh, by, xc, xg, ppm, x0: W * 0.03, x1: W * 0.97};
}
function step(dt) {
  simT += dt / SLOW;
  const g = geo(0);
  if (simT - lastSpawn > SPACING_M / P.speed) {
    lastSpawn = simT;
    parcels.push({t0: simT, def: rnd() < DEFECT, s: [{}, {}]});
  }
  for (const p of parcels) {
    p.x = g.x0 + (simT - p.t0) * P.speed * g.ppm;
    lanes.forEach((L, i) => {
      const s = p.s[i];
      if (s.seenAt == null && p.x >= g.xc) {
        s.seenAt = simT; s.lat = i ? 0.015 + rnd() * 0.015 : cloudLatency();
        s.dec = simT + s.lat;
        if (isFinite(s.lat)) { L.lat.push(s.lat); if (L.lat.length > 36) L.lat.shift(); }
      }
      if (s.dec != null && !s.res && simT >= s.dec) s.res = p.x < g.xg ? (p.def ? 'reject' : 'ok') : 'late';
      if (!s.done && p.x >= g.xg) {
        s.done = true; L.n++;
        if (p.def) { if (s.res === 'reject') { L.caught++; s.out = simT } else { L.missed++; s.miss = true } }
      }
    });
  }
  parcels = parcels.filter(p => p.x < g.x1 + 60);
}
function rr(x, y, w, h, r) { cx.beginPath(); cx.roundRect(x, y, w, h, r) }
function drawLane(i) {
  const g = geo(i), L = lanes[i], edge = i === 1;
  // lane ground
  cx.fillStyle = i ? '#111417' : '#0d0f12'; cx.fillRect(0, g.top, W, g.lh);
  cx.fillStyle = edge ? '#76b900' : '#8b949e'; cx.font = '600 15px "Saira Semi Condensed",sans-serif';
  cx.fillText(edge ? 'Jetson at the edge' : 'Cloud inference', 14, g.top + 24);
  // belt
  const bh = 34;
  rr(g.x0, g.by - bh / 2, g.x1 - g.x0, bh, 6); cx.fillStyle = '#23272c'; cx.fill();
  cx.strokeStyle = '#30363c'; cx.lineWidth = 1;
  const off = (simT * P.speed * g.ppm) % 24;
  for (let x = g.x0 + off; x < g.x1; x += 24) { cx.beginPath(); cx.moveTo(x, g.by - bh / 2 + 3); cx.lineTo(x, g.by + bh / 2 - 3); cx.stroke() }
  // camera
  cx.fillStyle = '#c9d1d9'; rr(g.xc - 12, g.by - 58, 24, 16, 3); cx.fill();
  cx.fillStyle = '#0d0f12'; cx.beginPath(); cx.arc(g.xc, g.by - 50, 4, 0, 7); cx.fill();
  cx.strokeStyle = 'rgba(201,209,217,.25)'; cx.beginPath(); cx.moveTo(g.xc - 6, g.by - 42); cx.lineTo(g.xc - 20, g.by - bh / 2); cx.lineTo(g.xc + 20, g.by - bh / 2); cx.lineTo(g.xc + 6, g.by - 42); cx.stroke();
  // decision path
  const busy = parcels.find(p => p.s[i].seenAt != null && !p.s[i].res && isFinite(p.s[i].lat) || (p.s[i].seenAt != null && !p.s[i].res && !isFinite(p.s[i].lat) && simT - p.s[i].seenAt < 0.4));
  if (!edge) {
    const cxl = (g.xc + g.xg) / 2, cyl = g.top + 34;
    cloud(cxl, cyl);
    cx.setLineDash([4, 5]); cx.strokeStyle = P.cut ? '#d9412b' : '#4b525a';
    cx.beginPath(); cx.moveTo(g.xc, g.by - 60); cx.lineTo(cxl - 26, cyl + 8); cx.moveTo(cxl + 26, cyl + 8); cx.lineTo(g.xg, g.by - 64); cx.stroke(); cx.setLineDash([]);
    if (P.cut) { const mx = (g.xc + cxl - 26) / 2, my = (g.by - 60 + cyl + 8) / 2; cx.strokeStyle = '#d9412b'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(mx - 7, my - 7); cx.lineTo(mx + 7, my + 7); cx.moveTo(mx + 7, my - 7); cx.lineTo(mx - 7, my + 7); cx.stroke(); cx.lineWidth = 1 }
    for (const p of parcels) {
      const s = p.s[i]; if (s.seenAt == null || s.res) continue;
      let f = (simT - s.seenAt) / (isFinite(s.lat) ? s.lat : 0.5); if (f > 1) continue;
      let x, y;
      if (f < .5 || P.cut) { const k = Math.min(1, f * 2); x = g.xc + (cxl - 26 - g.xc) * k; y = g.by - 60 + (cyl + 8 - g.by + 60) * k; if (P.cut && k > .5) continue }
      else { const k = (f - .5) * 2; x = cxl + 26 + (g.xg - cxl - 26) * k; y = cyl + 8 + (g.by - 64 - cyl - 8) * k }
      cx.fillStyle = '#e9ecef'; cx.beginPath(); cx.arc(x, y, 3.5, 0, 7); cx.fill();
    }
  } else {
    // jetson box beside the camera
    const jx = g.xc + 24, jy = g.by - 66;
    rr(jx, jy, 46, 26, 4); cx.fillStyle = '#1b1f23'; cx.fill(); cx.strokeStyle = '#76b900'; cx.stroke();
    cx.fillStyle = '#76b900'; cx.font = '600 11px "IBM Plex Mono",monospace'; cx.fillText('JETSON', jx + 3, jy + 17);
    cx.setLineDash([4, 5]); cx.strokeStyle = '#3f5a1a'; cx.beginPath(); cx.moveTo(jx + 46, jy + 13); cx.lineTo(g.xg, g.by - 64); cx.stroke(); cx.setLineDash([]);
  }
  // gate and reject bin
  const pushing = parcels.some(p => p.s[i].out && simT - p.s[i].out < 0.06);
  cx.fillStyle = '#5b636b'; cx.fillRect(g.xg - 3, g.by - 70, 6, 24);
  cx.fillStyle = pushing ? '#76b900' : '#8b949e'; cx.fillRect(g.xg - 14, g.by - 48 + (pushing ? 10 : 0), 28, 6);
  rr(g.xg - 26, g.by + bh / 2 + 10, 52, 22, 4); cx.strokeStyle = '#4b525a'; cx.stroke();
  cx.fillStyle = '#8b949e'; cx.font = '12px "IBM Plex Sans",sans-serif'; cx.textAlign = 'center';
  cx.fillText('reject', g.xg, g.by + bh / 2 + 25); cx.fillText('gate', g.xg, g.by - 76);
  cx.fillText('camera', g.xc, g.by - 66 - (edge ? 0 : 0)); cx.textAlign = 'left';
  // parcels
  for (const p of parcels) {
    const s = p.s[i]; let x = p.x, y = g.by;
    if (s.out) { const k = Math.min(1, (simT - s.out) / 0.12); y += k * 40; if (k >= 1) continue }
    const w = 30, h = 22;
    cx.fillStyle = '#b48a5a'; rr(x - w / 2, y - h / 2, w, h, 3); cx.fill();
    cx.fillStyle = '#d8b88c'; cx.fillRect(x - 2, y - h / 2, 4, h);
    if (p.def) { cx.fillStyle = '#3b2414'; cx.beginPath(); cx.moveTo(x + w / 2, y - h / 2); cx.lineTo(x + w / 2 - 12, y - h / 2); cx.lineTo(x + w / 2, y - h / 2 + 10); cx.fill(); cx.strokeStyle = '#3b2414'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x - 11, y + 2); cx.lineTo(x - 6, y - 3); cx.lineTo(x - 8, y + 6); cx.stroke(); cx.lineWidth = 1 }
    if (s.res === 'reject') { cx.strokeStyle = '#76b900'; cx.lineWidth = 2; rr(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 5); cx.stroke(); cx.lineWidth = 1 }
    if (s.miss) { cx.strokeStyle = '#d9412b'; cx.lineWidth = 2; rr(x - w / 2 - 3, y - h / 2 - 3, w + 6, h + 6, 5); cx.stroke(); cx.lineWidth = 1; cx.fillStyle = '#ff7a66'; cx.font = '600 11px "IBM Plex Sans",sans-serif'; cx.fillText('missed', x - 18, y - 18) }
  }
  // latency strip
  const sw = Math.min(220, W * (W < 560 ? 0.2 : 0.24)), sx = W - sw - 10, sy = g.top + 12, sh = 44, budget = GATE_M / P.speed;
  cx.fillStyle = '#8b949e'; cx.font = '11px "IBM Plex Sans",sans-serif'; cx.fillText(W < 560 ? 'decision time' : 'decision time, last 36 parcels', sx, sy + sh + 13);
  const mx = Math.max(budget * 1.6, 0.05), bw = sw / 36;
  L.lat.forEach((v, j) => { const hh = Math.min(sh, v / mx * sh); cx.fillStyle = v <= budget ? '#76b900' : '#d9412b'; cx.fillRect(sx + j * bw, sy + sh - hh, Math.max(1, bw - 1.5), hh) });
  const ly = sy + sh - budget / mx * sh; cx.strokeStyle = '#e9ecef'; cx.setLineDash([3, 3]); cx.beginPath(); cx.moveTo(sx, ly); cx.lineTo(sx + sw, ly); cx.stroke(); cx.setLineDash([]);
  if (!edge && P.cut) { cx.fillStyle = '#ff7a66'; cx.font = '600 13px "IBM Plex Sans",sans-serif'; cx.fillText('no reply: link down', sx, sy + 26) }
  if (W < 520) return;
}
function cloud(x, y) {
  cx.fillStyle = P.cut ? '#3a2522' : '#2a3036';
  cx.beginPath(); cx.arc(x - 14, y + 4, 12, 0, 7); cx.arc(x + 2, y - 4, 16, 0, 7); cx.arc(x + 18, y + 4, 11, 0, 7); cx.fill();
  cx.fillRect(x - 26, y + 4, 54, 12);
  cx.fillStyle = '#c9d1d9'; cx.font = '600 11px "IBM Plex Sans",sans-serif'; cx.textAlign = 'center'; cx.fillText('cloud GPU', x + 1, y + 12); cx.textAlign = 'left';
}
function stats() {
  const up = P.cams * STREAM * 60 / 8, meta = P.cams * 0.02;
  lanes.forEach((L, i) => {
    const avg = L.lat.length ? L.lat.slice(-20).reduce((a, b) => a + b, 0) / Math.min(20, L.lat.length) : 0;
    $(i ? '#e-lat' : '#c-lat').textContent = (!i && P.cut) ? 'no reply' : `${Math.round(avg * 1000)} ms avg`;
    const data = i ? `${meta.toFixed(2)} MB` : (P.cut ? '0 MB' : `${fmt(Math.round(up))} MB`);
    $(i ? '#e-stats' : '#c-stats').innerHTML = [[L.n, 'parcels checked'], [L.caught, 'defects caught'], [L.missed, 'defects missed'], [data, i ? 'per min, results only' : 'video per min, upstream']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  });
  $('#o-budget').textContent = `Decision budget: ${Math.round(GATE_M / P.speed * 1000)} ms`;
}
let last = 0, vis = true, stT = 0;
new IntersectionObserver(e => { vis = e[0].isIntersecting }).observe(cv);
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
  if (vis && mode === 'training' && W) {
    step(dt);
    cx.clearRect(0, 0, W, H); drawLane(0); drawLane(1);
    cx.fillStyle = '#2a2f35'; cx.fillRect(0, H / 2 - 0.5, W, 1);
    if (t - stT > 250) { stT = t; stats() }
  }
  requestAnimationFrame(loop);
}
const bind = (id, key, out, f) => { const el = $(id), o = $(out); const u = () => { P[key] = +el.value; o.textContent = f(el.value); resetSim() }; el.addEventListener('input', u); P[key] = +el.value; o.textContent = f(el.value) };
bind('#s-speed', 'speed', '#o-speed', v => `${(+v).toFixed(2)} m/s`);
bind('#s-cams', 'cams', '#o-cams', v => v);
$('#s-cut').addEventListener('click', e => { P.cut = !P.cut; e.currentTarget.setAttribute('aria-pressed', P.cut); e.currentTarget.textContent = P.cut ? 'Restore the internet' : 'Cut the internet'; resetSim() });

/* ---------- portfolio ---------- */
let fam = 'All';
function renderMods() {
  $('#famtabs').innerHTML = ['All', 'Orin', 'Thor'].map(f => `<button class="chip" data-f="${f}" aria-pressed="${f === fam}">${f === 'All' ? 'All nine modules' : f === 'Orin' ? 'Jetson Orin · Ampere' : 'Jetson Thor · Blackwell'}</button>`).join('');
  $('#mods').innerHTML = J.modules.filter(m => fam === 'All' || m.fam === fam).map(m => `<article class="mod">
    <div class="ph"><img src="${img(m.img)}" alt="${esc(m.name)} module"><span class="tag">${m.fam} · ${m.arch}</span></div>
    <div class="bd"><h3>${esc(m.name)}</h3><div class="big">${fmt(m.perf)}<small>${m.unit}</small></div>
    <dl class="kv"><dt>Memory</dt><dd>${m.mem} GB ${esc(m.memt)}</dd><dt>Bandwidth</dt><dd>${m.bw} GB/s</dd><dt>GPU</dt><dd>${fmt(m.gpu)} cores</dd><dt>CPU</dt><dd>${m.cores}-core</dd><dt>Power</dt><dd>${m.pmin}–${m.pmax} W</dd></dl>
    ${m.note ? `<p class="mute" style="font-size:13.5px;margin:4px 0 0">${esc(m.note)}</p>` : ''}</div></article>`).join('');
}
$('#famtabs').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) { fam = b.dataset.f; renderMods() } });
$('#soon').innerHTML = J.announced.map(a => `<div><b>${esc(a.name)}</b><span class="num">${esc(a.perf)} · ${esc(a.when)}</span><p class="mute" style="margin:6px 0 0">${esc(a.text)}</p></div>`).join('');

/* ---------- anatomy ---------- */
const JPL = [['Jetson Linux', 'Ubuntu, kernel, drivers, board support'], ['CUDA-X', 'CUDA · cuDNN · TensorRT · VPI'], ['SDKs', 'DeepStream · Isaac · Holoscan · Metropolis'], ['Your application', 'models, containers, user interface']];
function jpSvg(on, mini) {
  const lay = JPL.map(([t, s], i) => {
    const y = 196 - i * 52, c = on ? ['#2c3a1a', '#36501a', '#43681a', '#76b900'][i] : '#2a2f35', top = on ? ['#4a6420', '#5b8020', '#6c9c1c', '#a6e33a'][i] : '#3a4047';
    return `<g class="ly"><path d="M40 ${y} L420 ${y} L470 ${y - 22} L90 ${y - 22} Z" fill="${top}"/><rect x="40" y="${y}" width="380" height="34" fill="${c}"/><path d="M420 ${y} L470 ${y - 22} L470 ${y + 12} L420 ${y + 34} Z" fill="${on ? '#1c2410' : '#1e2125'}"/>
      ${mini ? '' : `<text x="56" y="${y + 22}" fill="${i === 3 && on ? '#0b1500' : '#fff'}" font-family="Saira Semi Condensed, Arial Narrow, sans-serif" font-weight="600" font-size="17">${t}</text><text x="${i === 3 ? 214 : 176}" y="${y + 22}" fill="${i === 3 && on ? '#16260a' : '#aab3bc'}" font-family="IBM Plex Sans, sans-serif" font-size="13">${s}</text>`}</g>`;
  }).join('');
  return `<svg viewBox="0 ${mini ? 20 : 0} 500 ${mini ? 230 : 250}" role="img" aria-label="JetPack software stack: Jetson Linux, CUDA-X, SDKs, your application">${mini ? '' : `<text x="40" y="16" fill="#9aa3ad" font-family="IBM Plex Sans, sans-serif" font-size="13">JetPack 7.2, one release for Orin and Thor</text>`}${lay}</svg>`;
}
const PARTS = [
  {k: 'mod', b: '1 · Module', s: 'GPU, CPU, memory and storage on one board. NVIDIA sells it; it sets the performance. Here, the T5000.', th: `<img src="img/thor-module.webp" alt="">`, spot: [52, 52]},
  {k: 'car', b: '2 · Carrier board', s: 'Connectors, power, camera and network inputs. The dev kit carrier is for prototyping; partners or the customer supply one for production.', th: `<img src="img/kit-orin-nano.webp" alt="">`, spot: [64, 71]},
  {k: 'jp', b: '3 · JetPack software', s: 'Free from NVIDIA: Linux, drivers, CUDA, TensorRT and the SDKs customers build on. The same stack runs from the smallest Orin Nano to Thor.', th: jpSvg(true, true), spot: null},
  {k: 'enc', b: '+ Enclosure and heatsink', s: 'Part of the dev kit, not one of the three: the case, heatsink and fan that keep the module cool on a desk. In production the partner or customer designs the thermal solution and enclosure for their product.', th: `<img src="img/kit-thor.webp" alt="">`, spot: [46, 23], extra: true},
];
let part = 'mod';
function renderParts() {
  $('#parts').innerHTML = PARTS.map(p => `<button class="part${p.extra ? ' extra' : ''}" data-k="${p.k}" aria-pressed="${p.k === part}"><span class="th">${p.th}</span><span><b>${p.b}</b><span>${p.s}</span></span></button>`).join('');
  const p = PARTS.find(x => x.k === part);
  $('#dim').style.background = p.spot ? `radial-gradient(circle at ${p.spot[0]}% ${p.spot[1]}%, transparent 0 ${part === 'enc' ? 26 : 13}%, rgba(0,0,0,.66) ${part === 'enc' ? 40 : 24}%)` : 'rgba(0,0,0,.66)';
  $('#jp').innerHTML = jpSvg(part === 'jp');
  document.querySelectorAll('.hot').forEach(h => h.setAttribute('aria-pressed', h.dataset.k === part));
}
$('#t-anatomy').addEventListener('click', e => { const b = e.target.closest('.part,.hot'); if (b) { part = b.dataset.k; renderParts() } });

/* ---------- kits ---------- */
$('#kits').innerHTML = J.kits.map(k => `<article class="kit"><img src="${img(k.img)}" alt="${esc(k.name)}"><div class="bd"><h3>${esc(k.name)}</h3>
  <div class="row"><span class="num">${esc(k.perf)}</span><span class="mute">${esc(k.price)}</span></div>
  <ul>${k.pts.map(p => `<li>${esc(p)}</li>`).join('')}</ul><div class="best"><span class="mute">Best for</span> ${esc(k.best)}</div></div></article>`).join('');

/* ---------- use cases ---------- */
const IC = {
  cam: '<path d="M3 7h12v10H3zM15 10l6-3v10l-6-3"/>',
  robot: '<rect x="5" y="8" width="14" height="10" rx="2"/><path d="M12 8V4M9 13h.01M15 13h.01M7 21h10"/>',
  drone: '<circle cx="5" cy="5" r="2.5"/><circle cx="19" cy="5" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="M7 7l3 3M17 7l-3 3M7 17l3-3M17 17l-3-3"/><rect x="10" y="10" width="4" height="4"/>',
  factory: '<path d="M3 21V10l6 4V10l6 4V5h6v16z"/>',
  traffic: '<rect x="8" y="2" width="8" height="18" rx="3"/><circle cx="12" cy="7" r="1.5"/><circle cx="12" cy="11" r="1.5"/><circle cx="12" cy="15" r="1.5"/><path d="M12 20v2"/>',
  med: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
  cart: '<path d="M3 4h2l3 11h11l2-8H7"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  walk: '<circle cx="12" cy="4" r="2"/><path d="M12 7v7l-3 7M12 14l3 7M7 10l5-3 5 3"/>',
};
const UCIMG = {amr: 'uc-amr', humanoid: 'uc-humanoid', medical: 'uc-medical', inspect: 'yt-HCh3nOLuUCA', city: 'yt-TISROlsLYQg'};
let uc = J.usecases[0].id;
const kitFor = id => id.startsWith('t') ? J.kits[2] : id.startsWith('agx') ? J.kits[1] : J.kits[0];
function renderUC() {
  $('#ucl').innerHTML = J.usecases.map(u => `<button data-u="${u.id}" aria-pressed="${u.id === uc}"><svg viewBox="0 0 24 24">${IC[u.icon] || IC.cam}</svg>${esc(u.name)}</button>`).join('');
  const u = J.usecases.find(x => x.id === uc), p = M[u.pick];
  const alt = ([id, why], lbl) => `<div class="alt"><small>${lbl}</small><b>${esc(M[id].name)} <span class="num mute" style="font-weight:400">· ${perfTxt(M[id])}</span></b>${esc(why)}</div>`;
  $('#flow').innerHTML = `
    <div class="st"><h4>The customer says</h4><p class="say">${esc(u.says)}</p>${UCIMG[u.id] ? `<img class="ucimg" src="${img(UCIMG[u.id])}" alt="">` : ''}</div>
    <div class="st"><h4>What they are really building</h4><p style="margin:0">${esc(u.setup)}</p></div>
    <div class="st key"><h4>Recommend</h4><div class="pick"><img src="${img(p.img)}" alt="${esc(p.name)}"><div><b>${esc(p.name)}</b><div class="num mute">${perfTxt(p)} · ${p.mem} GB · ${p.pmin}–${p.pmax} W</div><p style="margin:8px 0 0">${esc(u.pickWhy)}</p></div></div></div>
    <div class="st"><h4>If the budget or the workload is different</h4><div class="alts">${alt(u.down, 'Step down')}${alt(u.up, 'Step up')}</div></div>
    <div class="st"><h4>Software to mention</h4><div class="sw">${u.sw.map(s => `<span>${esc(s)}</span>`).join('')}</div></div>
    <div class="st"><h4>Start them on</h4><p style="margin:0">${esc(u.kit)}</p></div>
    <div class="st"><h4>Ask next</h4><ul class="ask">${u.ask.map(a => `<li>${esc(a)}</li>`).join('')}</ul></div>`;
}
$('#ucl').addEventListener('click', e => { const b = e.target.closest('[data-u]'); if (b) { uc = b.dataset.u; renderUC() } });
const RC = {'Best fit': 'r-best', 'Good fit': 'r-good', 'Entry': 'r-entry', 'Overkill': 'r-over', 'Not suited': 'r-no'};
$('#mx').innerHTML = `<thead><tr><th>Use case</th>${J.modules.map(m => `<th>${esc(short(m.name))}</th>`).join('')}</tr></thead><tbody>${J.usecases.map((u, ui) => `<tr><td>${esc(u.name)}</td>${u.ratings.map(([r], mi) => `<td><button class="${RC[r] || 'r-entry'}" data-c="${ui},${mi}">${esc(r)}</button></td>`).join('')}</tr>`).join('')}</tbody>`;
$('#mx').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; const [ui, mi] = b.dataset.c.split(',').map(Number), u = J.usecases[ui], [r, why] = u.ratings[mi]; $('#mxwhy').innerHTML = `<b>${esc(u.name)} on ${esc(J.modules[mi].name)}: ${esc(r)}.</b> ${esc(why)}` });

/* ---------- compare ---------- */
let A = 'nx16', B = 'agx32';
const ROWS = [
  ['Compute'], ['AI performance', m => perfTxt(m), m => m.perf, 'unit'], ['GPU architecture', m => m.arch], ['CUDA cores', m => fmt(m.gpu), m => m.gpu], ['Tensor cores', m => m.tc, m => m.tc], ['Accelerators', m => m.dla],
  ['CPU'], ['CPU', m => `${m.cores}-core ${m.cpu}`, m => m.cores],
  ['Memory'], ['Capacity', m => `${m.mem} GB`, m => m.mem], ['Type', m => m.memt], ['Bandwidth', m => `${m.bw} GB/s`, m => m.bw],
  ['Video and power'], ['Video encode', m => m.enc], ['Power range', m => `${m.pmin}–${m.pmax} W`],
  ['Physical and supply'], ['Form factor', m => m.ff], ['Lifecycle', m => m.life], ['Notes', m => m.note || '—'],
];
function renderCmp() {
  if (A === B) B = J.modules.find(m => m.id !== A).id;
  const a = M[A], b = M[B];
  $('#pairs').innerHTML = J.pairs.map(([x, y]) => `<button class="chip" data-p="${x},${y}" aria-pressed="${(x === A && y === B) || (x === B && y === A)}">${esc(short(M[x].name))} vs ${esc(short(M[y].name))}</button>`).join('');
  const opt = (sel, other) => J.modules.map(m => `<option value="${m.id}" ${m.id === sel ? 'selected' : ''} ${m.id === other ? 'disabled' : ''}>${esc(m.name)}</option>`).join('');
  const hc = (m, id, o) => `<div class="hc"><img src="${img(m.img)}" alt=""><div class="bd"><select id="${id}" aria-label="Module">${opt(m.id, o)}</select><div class="p">${perfTxt(m)} · ${m.mem} GB · ${m.pmin}–${m.pmax} W</div></div></div>`;
  $('#heads').innerHTML = hc(a, 'ca', B) + '<button class="swap" id="swap" aria-label="Swap modules">⇄</button>' + hc(b, 'cb', A);
  $('#ct').innerHTML = ROWS.map(r => {
    if (r.length === 1) return `<tr><th colspan="3">${r[0]}</th></tr>`;
    const [l, f, n, flag] = r;
    let wa = false, wb = false, bars = ['', ''];
    if (n && !(flag === 'unit' && a.unit !== b.unit)) {
      const va = n(a), vb = n(b), mx = Math.max(va, vb) || 1;
      wa = va > vb; wb = vb > va;
      bars = [va, vb].map(v => `<div class="bar2"><i style="width:${v / mx * 100}%"></i></div>`);
    }
    const note = flag === 'unit' && a.unit !== b.unit ? '<div class="mute" style="font-size:12.5px;margin-top:4px">Different precisions: compare measured FPS or tokens/s, not the headline.</div>' : '';
    return `<tr><td class="l">${l}</td><td class="v ${wa ? 'win' : ''}"><span class="t${n ? '' : ' s'}">${esc(f(a))}</span>${bars[0]}${note}</td><td class="v ${wb ? 'win' : ''}"><span class="t${n ? '' : ' s'}">${esc(f(b))}</span>${bars[1]}</td></tr>`;
  }).join('');
  const pr = J.pairs.find(([x, y]) => (x === A && y === B) || (x === B && y === A));
  $('#when').innerHTML = pr ? [[pr[0], pr[2]], [pr[1], pr[3]]].map(([id, t]) => `<div><b>Choose ${esc(M[id].name)} when</b>${esc(t)}</div>`).join('') : '';
}
$('#t-compare').addEventListener('click', e => {
  const p = e.target.closest('[data-p]'); if (p) { [A, B] = p.dataset.p.split(','); renderCmp() }
  if (e.target.closest('#swap')) { [A, B] = [B, A]; renderCmp() }
});
$('#t-compare').addEventListener('change', e => { if (e.target.id === 'ca') A = e.target.value; if (e.target.id === 'cb') B = e.target.value; renderCmp() });

/* ---------- videos, escalation, faq ---------- */
$('#vids').innerHTML = J.videos.map(([id, t, s, th, ch]) => `<a class="vid" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><div class="th"><img src="${img(th)}" alt=""><span class="pl"></span></div><b>${esc(t)}</b><span>${esc(s)} · ${esc(ch)}</span></a>`).join('');
const WARN = '<svg viewBox="0 0 24 24"><path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/></svg>';
$('#esc').innerHTML = J.escalate.map(([k, t, w, a]) => `<article class="ec"><div class="hd">${WARN}${esc(k)}</div><div class="q">You hear: ${esc(t)}</div><div class="w">${esc(w)}</div><div class="do"><b>Do this →</b><span>${esc(a)}</span></div></article>`).join('');
let fcat = 'All';
function renderFaq() {
  const q = $('#faqq').value.trim().toLowerCase();
  $('#faqcats').innerHTML = ['All', 'Basics', 'Choosing', 'Buying', 'Software'].map(c => `<button class="chip" data-c="${c}" aria-pressed="${c === fcat}">${c === 'Basics' ? 'New to Jetson' : c}</button>`).join('');
  const list = J.faq.filter(([c, a, b]) => (fcat === 'All' || c === fcat) && (!q || (a + ' ' + b).toLowerCase().includes(q)));
  $('#faq').innerHTML = list.length ? list.map(([c, a, b]) => `<details><summary><small>${c === 'Basics' ? 'New' : c}</small><span>${esc(a)}</span></summary><p>${esc(b)}</p></details>`).join('') : '<p class="mute">No question matches. Try a shorter word.</p>';
}
$('#faqcats').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) { fcat = b.dataset.c; renderFaq() } });
$('#faqq').addEventListener('input', renderFaq);

/* ---------- sales: showcase ---------- */
const SL = [
  ['family', 'AI computers built into machines.', 'NVIDIA Jetson runs AI inside robots, cameras and industrial equipment. Decisions happen on the device, in milliseconds, even without a network.', [['9 modules', 'one software stack'], ['7–130 W', 'power to suit the product'], ['Ubuntu + JetPack', 'free NVIDIA software']]],
  ['kit-orin-nano', 'Jetson Orin Nano Super Developer Kit', 'Vision AI and generative AI on a palm-sized kit. The quickest, lowest-cost way to prove the idea.', [['67 TOPS', 'AI performance'], ['7–25 W', 'power'], ['US$249', 'NVIDIA list price']]],
  ['kit-agx-orin', 'Jetson AGX Orin Developer Kit', 'The prototyping workhorse for multi-camera vision and robotics. It can emulate every Orin module, so you size the product before you commit.', [['275 TOPS', 'AI performance'], ['64 GB', 'memory'], ['15–60 W', 'power']]],
  ['kit-thor', 'Jetson AGX Thor Developer Kit', 'Blackwell-class AI for robots and humanoids. Runs large vision-language and action models on the machine itself.', [['2,070', 'FP4 TFLOPS'], ['128 GB', 'memory'], ['40–130 W', 'power']]],
  ['thor-uses', 'One platform, from factory arms to humanoids.', 'Thor brings generative and physical AI to robots, autonomous machines and medical devices, with the same tools as Orin.', [['Isaac', 'robotics'], ['Holoscan', 'sensors and medical'], ['Metropolis', 'vision AI']]],
  ['uc-amr', 'Robots that see, navigate and respond.', 'Service and warehouse robots use on-board AI to move through busy spaces safely, without waiting on the cloud.', [['On device', 'perception and planning'], ['Battery', 'friendly power modes'], ['Offline', 'keeps working']]],
];
$('#slides').innerHTML = SL.map(([im, h, p, pf], i) => `<div class="slide"><img src="${img(im)}" alt=""><div class="tx"><h2>${esc(h)}</h2><p>${esc(p)}</p><div class="pf">${pf.map(([b, s]) => `<div><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</div></div></div>`).join('');
const sl = $('#slides');
const sIdx = () => sl.clientWidth ? Math.round(sl.scrollLeft / sl.clientWidth) : 0;
const sGo = i => { i = (i + SL.length) % SL.length; sl.scrollTo({left: i * sl.clientWidth, behavior: 'smooth'}) };
const sUpd = () => { $('#sidx').textContent = `${sIdx() + 1} / ${SL.length}` };
sl.addEventListener('scroll', sUpd, {passive: true}); sUpd();
$('#sprev').onclick = () => sGo(sIdx() - 1); $('#snext').onclick = () => sGo(sIdx() + 1);
sl.addEventListener('keydown', e => { if (e.key === 'ArrowRight') { e.preventDefault(); sGo(sIdx() + 1) } if (e.key === 'ArrowLeft') { e.preventDefault(); sGo(sIdx() - 1) } });

/* ---------- sales: needs finder ---------- */
const FQ = [
  ['app', 'What are they building?', [...J.usecases.map(u => [u.id, u.name]), ['other', 'Something else']]],
  ['cams', 'How many cameras per device?', [['1', '1–2'], ['2', '3–8'], ['3', '9–16'], ['4', '17–32'], ['5', '33 or more']]],
  ['gen', 'Generative AI on the device?', [['0', 'No'], ['1', 'Small LLM or VLM'], ['2', 'Large models or VLA']]],
  ['pwr', 'Power budget', [['15', 'Battery, up to 15 W'], ['40', 'Up to 40 W'], ['75', 'Up to 75 W'], ['999', 'Mains, no limit']]],
  ['env', 'Where will it run?', [['in', 'Indoor, commercial'], ['harsh', 'Harsh or outdoor'], ['veh', 'In a vehicle']]],
  ['size', 'Size constraint', [['small', 'Compact'], ['std', 'Standard']]],
];
const F = Object.assign({app: 'video', cams: '2', gen: '0', pwr: '40', env: 'in', size: 'std'}, store.get('jg-finder-v1', {}));
const LAD = ['nano4', 'nano8', 'nx8', 'nx16', 'agx32', 'agx64', 't4000', 't5000'];
const CAP = {15: 3, 40: 5, 75: 6, 999: 7};
function recommend() {
  const u = J.usecases.find(x => x.id === F.app);
  let base = u ? u.pick : 'nano8'; if (base === 'agxi') base = 'agx64';
  let i = LAD.indexOf(base); const why = [], flags = [], fae = new Set();
  const need = [0, 0, 1, 3, 4, 5][+F.cams] || 0;
  if (need > i) { i = need; why.push(`${FQ[1][2][+F.cams - 1][1]} cameras need the extra decode and compute.`) }
  if (F.gen === '1' && i < 3) { i = 3; why.push('Small LLMs or VLMs need 16 GB of memory.') }
  if (F.gen === '2' && i < 6) { i = F.app === 'humanoid' ? 7 : 6; why.push('Large generative or VLA models need Thor-class memory and compute.') }
  if (F.gen !== '0') fae.add('Generative AI');
  const cap = CAP[F.pwr];
  if (i > cap) { flags.push(`The workload wants ${M[LAD[i]].name}, which is above a ${F.pwr} W budget. Confirm the power budget or reduce the workload.`); i = cap }
  let id = LAD[i];
  if (F.env !== 'in') { fae.add('Harsh site'); if (id.startsWith('agx')) { id = 'agxi'; why.push('AGX Orin Industrial adds ECC memory and an extended temperature range.') } else flags.push('Commercial modules are not rated for harsh sites: plan a rugged partner system.') }
  if (F.size === 'small' && /^(agx|t)/.test(id)) flags.push('The workload needs a 100 × 87 mm module; check the enclosure.');
  if (F.app === 'medical') fae.add('Safety or medical');
  if (u && id === u.pick) why.unshift(u.pickWhy);
  if (!why.length) why.push(`${M[id].name} covers this workload with room to spare.`);
  const k = LAD.indexOf(id === 'agxi' ? 'agx64' : id);
  return {id, why, flags, fae: [...fae], down: LAD[k - 1], up: LAD[k + 1], kit: kitFor(id)};
}
function renderFinder() {
  $('#fq').innerHTML = FQ.map(([k, q, o]) => `<div class="fld"><span>${q}</span><div class="seg" data-k="${k}">${o.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${F[k] === v}">${esc(t)}</button>`).join('')}</div></div>`).join('');
  const r = recommend(), m = M[r.id];
  $('#rec').innerHTML = `<img src="${img(m.img)}" alt="${esc(m.name)}"><div class="bd"><div class="mute" style="font-size:13px">Recommended module</div><div class="nm">${esc(m.name)}</div><div class="pf">${perfTxt(m)} · ${m.mem} GB · ${m.pmin}–${m.pmax} W</div>
    <ul>${r.why.map(w => `<li>${esc(w)}</li>`).join('')}<li>Start on the ${esc(r.kit.name)}.</li></ul>
    ${r.flags.length || r.fae.length ? `<div class="flags">${r.fae.map(f => `<span>FAE: ${esc(f)}</span>`).join('')}</div>${r.flags.map(f => `<p style="margin:8px 0 0;font-size:14px;color:#ffd36a">${esc(f)}</p>`).join('')}` : ''}
    <div class="alt2">${r.down ? `<div><b>${esc(M[r.down].name)}</b>Step down · ${perfTxt(M[r.down])}</div>` : '<div><b>Smallest option</b>Nothing below this</div>'}${r.up ? `<div><b>${esc(M[r.up].name)}</b>Step up · ${perfTxt(M[r.up])}</div>` : '<div><b>Top of the range</b>Nothing above this</div>'}</div></div>`;
  store.set('jg-finder-v1', F);
}
$('#fq').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; F[b.closest('[data-k]').dataset.k] = b.dataset.v; renderFinder(); });

/* ---------- sales: capture sheet ---------- */
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` };
const SECT = [
  ['Customer', [['company', 'Company', 1, 'Acme Logistics Pvt Ltd'], ['contact', 'Contact name'], ['role', 'Role'], ['email', 'Email'], ['phone', 'Phone'], ['city', 'City'], ['partner', 'System integrator or partner'], ['rep', 'RP Tech contact'], ['date', 'Meeting date', 1, '', 'date']]],
  ['Project', [['proj', 'Project name'], ['app', 'Application', 1, '', 'app'], ['stage', 'Stage', 1, '', ['', 'Exploring', 'Proof of concept', 'Pilot', 'Production']], ['desc', 'What they want to do', 3, 'In the customer\'s words', 'area'], ['timeline', 'Target deployment'], ['vol1', 'Year-one volume (units)'], ['volL', 'Lifetime volume (units)']]],
  ['Technical requirements', [['cams', 'Cameras per device'], ['res', 'Resolution and frame rate'], ['sensors', 'Other sensors (LiDAR, radar, IMU, CAN)'], ['models', 'AI models and workload', 2], ['genai', 'Generative AI models and sizes'], ['power', 'Power budget'], ['envr', 'Operating environment and temperature'], ['ff', 'Size and enclosure limits'], ['io', 'Connectivity and I/O'], ['swst', 'Software and OS today'], ['current', 'Current hardware']]],
  ['Commercial', [['kits', 'Dev kits needed (qty)'], ['budget', 'Target unit price or budget'], ['decision', 'Decision makers'], ['comp', 'Competition considered', 3]]],
  ['Recommendation', [['recmod', 'Recommended module', 1, '', 'mod'], ['reckit', 'Starter kit'], ['recalt', 'Alternative'], ['recwhy', 'Rationale', 3, '', 'area']]],
  ['Next steps', [['next', 'Agreed next steps', 3, '', 'area'], ['owner', 'Action owner'], ['due', 'Follow-up date', 1, '', 'date'], ['notes', 'Other notes', 3, '', 'area']]],
];
const ALL = SECT.flatMap(s => s[1]);
let C = store.get('jg-capture-v1', null) || {date: today(), app: ''};
function field([id, l, w = 1, ph = '', t]) {
  const cls = w === 3 ? 'w3' : w === 2 ? 'w2' : '', v = C[id] ?? '';
  let ctl;
  if (t === 'area') ctl = `<textarea id="f-${id}" placeholder="${esc(ph)}">${esc(v)}</textarea>`;
  else if (t === 'app') ctl = `<select id="f-${id}"><option value=""></option>${J.usecases.map(u => `<option ${v === u.name ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}<option ${v === 'Other' ? 'selected' : ''}>Other</option></select>`;
  else if (t === 'mod') ctl = `<select id="f-${id}"><option value=""></option>${J.modules.map(m => `<option ${v === m.name ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select>`;
  else if (Array.isArray(t)) ctl = `<select id="f-${id}">${t.map(o => `<option ${v === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  else ctl = `<input id="f-${id}" type="${t === 'date' ? 'date' : id === 'email' ? 'email' : 'text'}" value="${esc(v)}" placeholder="${esc(ph)}">`;
  return `<label class="fld ${cls}">${l}${ctl}</label>`;
}
function renderCap() {
  $('#capf').innerHTML = SECT.map(([t, fs]) => `<fieldset class="cs"><legend>${t}</legend><div class="grid">${fs.map(field).join('')}</div></fieldset>`).join('') +
    `<fieldset class="cs"><legend>Signals for the FAE</legend><div class="ck">${J.escalate.map(([k, t]) => `<label><input type="checkbox" id="x-${k.replace(/\W/g, '')}" ${(C.flags || []).includes(k) ? 'checked' : ''}><span><b>${esc(k)}</b><br><span class="mute">${esc(t)}</span></span></label>`).join('')}</div></fieldset>`;
}
function readCap() {
  ALL.forEach(([id]) => { const el = $('#f-' + id); if (el) C[id] = el.value });
  C.flags = J.escalate.map(e => e[0]).filter(k => $('#x-' + k.replace(/\W/g, ''))?.checked);
  store.set('jg-capture-v1', C); $('#capst').textContent = 'Saved in this browser';
}
$('#capf').addEventListener('input', readCap); $('#capf').addEventListener('change', readCap);
$('#userec').onclick = () => {
  readCap(); const r = recommend(), u = J.usecases.find(x => x.id === F.app);
  Object.assign(C, {recmod: M[r.id].name, reckit: r.kit.name, recalt: [r.down && `${M[r.down].name} (down)`, r.up && `${M[r.up].name} (up)`].filter(Boolean).join(', '), recwhy: [...r.why, ...r.flags].join(' ')});
  if (u && !C.app) C.app = u.name;
  if (!C.cams) C.cams = FQ[1][2][+F.cams - 1][1];
  if (!C.power) C.power = FQ[3][2].find(o => o[0] === F.pwr)[1];
  if (!C.envr) C.envr = FQ[4][2].find(o => o[0] === F.env)[1];
  C.flags = [...new Set([...(C.flags || []), ...r.fae])];
  store.set('jg-capture-v1', C); renderCap(); $('#capst').textContent = 'Recommendation added';
};
function confirmBox(msg, ok) {
  const d = document.createElement('div'); d.className = 'dlg';
  d.innerHTML = `<div role="dialog" aria-modal="true"><p>${esc(msg)}</p><button class="btn" data-a="1">Start a new sheet</button> <button class="btn ghost" data-a="0">Cancel</button></div>`;
  d.onclick = e => { const a = e.target.dataset?.a; if (a != null || e.target === d) { d.remove(); if (a === '1') ok() } };
  document.body.append(d); d.querySelector('[data-a="0"]').focus();
}
$('#clear').onclick = () => confirmBox('Clear every field and start a new capture sheet? The current one is not kept.', () => { C = {date: today(), app: ''}; store.set('jg-capture-v1', C); renderCap(); $('#capst').textContent = 'New sheet' });

/* ---------- PDF export ---------- */
let DL = null;
if (window.claude?.use) window.claude.use('downloads').then(d => { DL = d }).catch(() => {});
const loadJs = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s) });
const logoData = () => new Promise(ok => { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0); ok({d: c.toDataURL('image/png'), r: im.naturalWidth / im.naturalHeight}) }; im.onerror = () => ok(null); im.src = 'img/rptech-dark.png' });
async function exportPdf() {
  readCap();
  const st = $('#capst'); st.textContent = 'Preparing PDF…';
  try {
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
    await loadJs('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
  } catch { st.textContent = 'Could not load the PDF library. Check the connection and try again.'; return }
  const {jsPDF} = window.jspdf, doc = new jsPDF({unit: 'mm', format: 'a4'}), PW = 210, L = 14, R = PW - 14;
  const logo = await logoData();
  const d = new Date(), ref = `JCS-${today().replace(/-/g, '')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`;
  const head = () => {
    if (logo) doc.addImage(logo.d, 'PNG', L, 10, 11 * logo.r, 11);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(15); doc.setTextColor(21, 23, 26); doc.text('Jetson Opportunity Capture Sheet', R, 15, {align: 'right'});
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(90, 98, 107); doc.text(`Ref ${ref}   ·   Meeting date ${C.date || '—'}   ·   RP Tech India, NVIDIA Jetson`, R, 20.5, {align: 'right'});
    doc.setDrawColor(118, 185, 0); doc.setLineWidth(0.8); doc.line(L, 25, R, 25);
  };
  head();
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(21, 23, 26);
  doc.text(`${C.company || 'Customer not named'}${C.proj ? '  —  ' + C.proj : ''}`, L, 33);
  let y = 37;
  const val = v => (v == null || v === '') ? '—' : String(v);
  const sec = (title, rows, opt = {}) => {
    if (y > 297 - 70) { doc.addPage(); head(); y = 32 }
    const body = [];
    let pair = [];
    rows.forEach(([id, l, w]) => {
      if (w === 3 || w === 2) { if (pair.length) { body.push([...pair, '', '']); pair = [] } body.push([{content: l, styles: {textColor: [90, 98, 107]}}, {content: val(C[id]), colSpan: 3}]); return }
      pair.push({content: l, styles: {textColor: [90, 98, 107]}}, val(C[id]));
      if (pair.length === 4) { body.push(pair); pair = [] }
    });
    if (pair.length) body.push([...pair, '', '']);
    doc.autoTable({startY: y, margin: {left: L, right: 14, top: 30, bottom: 18}, theme: 'grid',
      head: [[{content: title, colSpan: 4}]], body,
      headStyles: {fillColor: opt.fill || [21, 23, 26], textColor: opt.ink || 255, fontStyle: 'bold', fontSize: 10, cellPadding: {top: 2.2, bottom: 2.2, left: 3, right: 3}},
      styles: {font: 'helvetica', fontSize: 9, cellPadding: 2.4, lineColor: [223, 227, 231], lineWidth: 0.2, textColor: [18, 20, 22], valign: 'top', overflow: 'linebreak'},
      columnStyles: {0: {cellWidth: 34, fontSize: 8.5}, 1: {cellWidth: 57}, 2: {cellWidth: 34, fontSize: 8.5}, 3: {cellWidth: 57}},
      bodyStyles: opt.body || {}, didDrawPage: () => head()});
    y = doc.lastAutoTable.finalY + 5;
  };
  SECT.forEach(([t, fs]) => { if (t !== 'Recommendation' && t !== 'Next steps') sec(t, fs) });
  sec('Recommendation (indicative, subject to FAE review)', SECT[4][1], {fill: [118, 185, 0], ink: [11, 21, 0], body: {fillColor: [244, 249, 236]}});
  const fl = J.escalate.filter(e => (C.flags || []).includes(e[0]));
  if (y > 297 - 60) { doc.addPage(); head(); y = 32 }
  doc.autoTable({startY: y, margin: {left: L, right: 14, top: 30, bottom: 18}, theme: 'grid',
    head: [[{content: 'Signals for the FAE', colSpan: 3}], ...(fl.length ? [['Signal', 'Why it matters', 'Action']] : [])],
    body: fl.length ? fl.map(([k, t, w, a]) => [`${k}\n${t}`, w, a]) : [[{content: 'No escalation signals recorded.', colSpan: 3}]],
    headStyles: {fillColor: [21, 23, 26], textColor: 255, fontSize: 9.5}, styles: {fontSize: 8.8, cellPadding: 2.4, lineColor: [223, 227, 231], lineWidth: 0.2, textColor: [18, 20, 22], valign: 'top'},
    columnStyles: {0: {cellWidth: 52, fontStyle: 'bold'}, 1: {cellWidth: 65}, 2: {cellWidth: 65}},
    didParseCell: h => { if (h.section === 'head' && h.row.index === 1) { h.cell.styles.fillColor = [243, 245, 246]; h.cell.styles.textColor = [90, 98, 107]; h.cell.styles.fontSize = 8.5 } }, didDrawPage: () => head()});
  y = doc.lastAutoTable.finalY + 5;
  sec('Next steps', SECT[5][1]);
  if (y > 297 - 18 - 42) { doc.addPage(); head(); y = 34 }
  y += 6; doc.setFontSize(8.5); doc.setTextColor(90, 98, 107); doc.setFont('helvetica', 'normal');
  [['Captured by (RP Tech)', C.rep], ['Customer acknowledgement', C.contact]].forEach(([l, n], i) => {
    const x = L + i * 95; doc.setDrawColor(150); doc.setLineWidth(0.3); doc.line(x, y + 14, x + 80, y + 14);
    doc.text(l, x, y + 19); doc.text(`Name: ${n || ''}`, x, y + 24); doc.text('Date:', x + 55, y + 24);
  });
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p); doc.setDrawColor(223, 227, 231); doc.setLineWidth(0.2); doc.line(L, 284, R, 284);
    doc.setFontSize(7.5); doc.setTextColor(120, 128, 136);
    doc.text('Specifications are indicative; confirm with the current NVIDIA datasheet before quoting. Prepared for internal qualification.', L, 288.5);
    doc.text(`RP Tech India  ·  ${ref}`, L, 292.5); doc.text(`Page ${p} of ${n}`, R, 292.5, {align: 'right'});
  }
  const name = `Jetson capture ${(C.company || 'customer').replace(/[^\w\- ]+/g, '').trim().slice(0, 40)} ${C.date || today()}.pdf`;
  const blob = doc.output('blob');
  if (DL) {
    try { await DL.save({filename: name, data: blob}); st.textContent = 'PDF saved' } catch { st.textContent = 'Download was cancelled or refused' }
  } else if (!window.claude) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); st.textContent = 'PDF saved';
  } else st.textContent = 'Downloads are not available in this view. Open the guide on its own page in Claude and try again.';
}
$('#pdf').onclick = exportPdf;

/* ---------- start ---------- */
renderMods(); renderParts(); renderUC(); renderCmp(); renderFaq(); renderFinder(); renderCap();
route(); simResize(); stats(); requestAnimationFrame(loop);
window.__exportPdf = exportPdf;
}
