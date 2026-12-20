import { createHash } from 'node:crypto';
import { filesFor, handoffFor } from './profile.mjs';

const labels = {
  beauty: 'Beauty', clay: 'Clay', mask: 'Mask', part: 'Part IDs', material: 'Material IDs',
  'depth-preview': 'Depth preview', normals: 'Normals', authored: 'Authored light', alpha: 'Transparent',
};
const titles = {
  front: 'Front', left: 'Left', back: 'Back', right: 'Right', top: 'Top', bottom: 'Bottom',
  hero: 'High three-quarter', player: 'Player camera',
};
const text = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const policy = source => "'sha256-" + createHash('sha256').update(source.replace(/\r\n?/g, '\n')).digest('base64') + "'";
const scale = value => Number(value.toPrecision(6));
const link = 'target="_blank" rel="noopener"';

function sheetItem({id, width, height}, files, slot) {
  const paths = Object.fromEntries(files.filter(f => f.view === id).map(f => [f.role, f.path]));
  const name = titles[id];
  return `<article data-view="${id}" data-files="${text(JSON.stringify(paths))}"${slot ? ' data-slot' : ''}>
    <a class="full" href="${paths.beauty}" ${link}>
      <div class="caption"><strong>${name} ↗</strong><span class="tag">${slot ? 'Tripo input' : 'Inspection only'}</span></div>
      <div class="image"><img src="${paths.beauty}" alt="${name} · Beauty" width="${text(width)}" height="${text(height)}">
      <span class="missing" role="alert" hidden></span></div>
    </a>
    ${paths.depth ? `<a class="raw" hidden href="${paths.depth}" download>${name} · Raw depth (.f32) ↓</a>` : ''}
  </article>`;
}

function inputs(m, files) {
  const planned = handoffFor(m);
  const { handoff: h } = m;
  if (!planned && !h) return '';
  if (!planned || h?.target !== planned.target || h.inputPass !== planned.inputPass ||
      h.projection !== planned.projection || (h.ready && h.oversized.length) ||
      h.order.length !== planned.order.length ||
      Object.keys(h.inputs).length !== planned.order.length ||
      !planned.order.every((v,i) => h.order[i] === v && h.inputs[v] === planned.inputs[v]))
    throw Error('Inconsistent review input mapping.');
  const paths = planned.order.map(id => planned.inputs[id]);
  const list = h.ready === true
    ? `<label for="inputs">Beauty PNGs in slot order</label>
       <textarea id="inputs" readonly spellcheck="false" rows="${paths.length}">${paths.join('\n')}</textarea>
       <button type="button" id="copy" disabled>Copy ${paths.length} paths</button>
       <div id="status" role="status" aria-live="polite">Checking files…</div>`
    : `<p class="alert">${h.oversized.length
      ? 'Reduce the image size and export again. Each input must be under 20 MiB. Affected views include ' +
        text(h.oversized.join(', ')) + '.'
      : 'Input files have not been verified.'}</p>`;
  return `<section id="handoff"><h2>Tripo H3.5</h2>${list}
    <a href="${files.find(f => f.role === 'handoff').path}" ${link}>Input mapping ↗</a></section>`;
}

function notice(m) {
  const {status, feature} = m.coverage;
  const hidden = status === 'missing';
  const message = hidden ? 'This feature is hidden in the selected side views. Inspect it from above.'
    : status === 'visible' ? 'Visible in at least one selected side view.'
    : 'Visibility is unknown. Inspect the upper surface before relying on the side views.';
  return (m.renderer.missingFinish ? '<p class="alert">Base render only. The Three.js finishing layer is unavailable.</p>' : '') +
    (status === 'unrequested' ? '' : `<p id="coverage" class="${status === 'visible' ? 'note' : 'alert'}">
      <b>${hidden ? 'Coverage gap' : 'Top detail'} · ${text(feature || 'unmarked')}</b><br>${message}</p>`);
}

// IDs are little-endian RGB24. The first 255 can look nearly black at
// display size. Color their low byte in the thumbnail only. No canvas read or
// extra file is needed and the linked numeric PNG remains unmodified.
function idPalette() {
  const channel = (name, factor) => {
    const lut = Array.from({length:256}, (_,i) =>
      i ? ((52 + (i*factor)%199)/255).toFixed(3) : '0');
    return '<feFunc' + name + ' type="discrete" tableValues="' + lut.join(' ') + '"/>';
  };
  return `<svg width="0" height="0" aria-hidden="true" class="palette"><defs>
    <filter id="id-colors" color-interpolation-filters="sRGB">
      <feColorMatrix values="1 0 0 0 0  1 0 0 0 0  1 0 0 0 0  0 0 0 1 0"/>
      <feComponentTransfer>${channel('R',103)}${channel('G',61)}${channel('B',157)}</feComponentTransfer>
    </filter></defs></svg>`;
}

// No file reads from the page script. Image paths come from the package plan.
export function renderReview(m) {
  const files = filesFor(m), { views, companions, settings, lighting, pose, handoff } = m;
  const sheet = views.map(v => sheetItem(v, files, handoff?.ready === true && handoff.order.includes(v.id)));
  const extra = companions.map(v => sheetItem(v, files, false));
  const buttons = settings.passes.filter(p => p !== 'depth').map(p =>
    `<button type="button" data-pass="${p}" aria-pressed="${p === 'beauty'}">${labels[p]}</button>`);
  const hasIds = settings.passes.some(p => p === 'part' || p === 'material');
  const notes = [...new Set([...m.warnings, ...m.losses])];
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src 'self' file:; script-src ${policy(script)}; style-src ${policy(css)}; base-uri 'none'; form-action 'none'">
<title>Object turnaround · ${text(pose.part || 'Full selection')}</title>
<style>${css}</style></head>
<body><header>
  <div><svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 2 29 9v14L16 30 3 23V9Z M3 9l13 7 13-7M16 16v14" stroke="currentColor" stroke-width="2" fill="none"/>
    <path d="M8 9l8-4 8 4-8 4z" fill="currentColor"/></svg>
    <h1>Object turnaround</h1></div>
  <div>${views.length} orthographic ${views.length === 1 ? 'view' : 'views'} · ${text(settings.width)} × ${text(settings.height)} px</div>
  <a class="jump" href="#details">${handoff ? 'Input list' : 'Capture details'} ↓</a>
</header>
<main><div>
  <div id="passes" role="group" aria-label="Registered image pass">${buttons.join('')}</div>
  ${hasIds ? idPalette() + '<p id="id-note" hidden>Preview colors use the low byte and may repeat. Open a view for its original RGB data. Small IDs look nearly black.</p>' : ''}
  <section aria-label="Orthographic views" id="views" class="grid">${sheet.join('')}</section>
</div>
<aside id="details">
  ${notice(m)}
  ${inputs(m, files)}
  <section id="record"><h2>Capture</h2><dl>
    <dt>Selection</dt><dd>${text(pose.part || 'Whole object')}</dd>
    <dt>Pose</dt><dd>${text(pose.time)} s</dd>
    <dt>Scale</dt><dd>${scale(views[0].ppu)} px / unit</dd>
    <dt>One unit</dt><dd>${text(m.metresPerUnit)} m</dd>
    <dt>Padding</dt><dd>${text(m.frame.margin)} px minimum</dd>
    <dt>Studio</dt><dd>${text(lighting.studio.background)} · ${text(lighting.studio.color)}</dd>
  </dl><details><summary>Source and snapshot</summary>
    <p>Source <code>${text(m.sourceId)}</code></p><p>Snapshot <code>${text(m.snapshotId)}</code></p>
  </details>
  ${notes.length ? `<details id="notes"><summary>${m.warnings.length ? 'Warnings and notes' : 'Capture notes'} (${notes.length})</summary>
    <ul>${notes.map(n => '<li>' + text(n) + '</li>').join('')}</ul></details>` : ''}
  <a href="manifest.json" ${link}>Package manifest ↗</a></section>
</aside>
  ${extra.length ? `<section id="companions"><h2>Perspective views</h2>
    <p>These use their own cameras and scale.${companions.some(c => c.id === 'hero') ?
      ' Consider the high three-quarter view as a single-image alternative for showing the top.' : ''}</p>
    <div class="grid">${extra.join('')}</div></section>` : ''}
</main>
<script>${script}</script></body></html>\n`;
}

const script = `'use strict';
const cards = document.querySelectorAll('article');
const passes = document.querySelectorAll('[data-pass]');
const copy = document.getElementById('copy');
const statusLine = document.getElementById('status');
const waiting = new Set(document.querySelectorAll('[data-slot]'));
const missing = new Set();
function show(card, pass) {
  const image = card.querySelector('img'), link = card.querySelector('.full');
  const message = card.querySelector('.missing'), tag = card.querySelector('.tag');
  const path = JSON.parse(card.dataset.files)[pass];
  const input = card.hasAttribute('data-slot') && pass === 'beauty';
  function refresh() {
    const failed = image.complete && !image.naturalWidth;
    message.textContent = failed ? 'Unavailable · ' + path : '';
    message.hidden = !failed;
    image.hidden = failed;
    if (failed) link.removeAttribute('href');
    else link.href = path;
    tag.textContent = failed ? 'Missing file' : input ? 'Tripo input' : 'Inspection only';
    tag.classList.toggle('eligible', input && !failed);
    if (input && copy) {
      if (image.complete) waiting.delete(card);
      else waiting.add(card);
      if (failed) missing.add(path);
      else missing.delete(path);
      copy.disabled = Boolean(missing.size || waiting.size);
      statusLine.textContent = missing.size ? 'Restore ' + [...missing].join(', ') + ' before copying.'
        : waiting.size ? 'Checking files…' : 'Local paths only. Nothing uploaded.';
    }
  }
  const raw = card.querySelector('.raw');
  if (raw) raw.hidden = pass !== 'depth-preview';
  image.alt = card.querySelector('strong').textContent.split(' ↗')[0] + ' · ' +
    [...passes].find(button => button.dataset.pass === pass).textContent;
  image.parentElement.classList.toggle('alpha', pass === 'alpha');
  image.onload = image.onerror = refresh;
  if (image.getAttribute('src') !== path) image.src = path;
  refresh();
}
cards.forEach(card => show(card, 'beauty'));
for (const button of passes) button.onclick = () => {
  const hint = document.getElementById('id-note');
  const ids = ['part','material'].includes(button.dataset.pass);
  if (hint) hint.hidden = !ids;
  document.getElementById('views').classList.toggle('ids',ids);
  passes.forEach(item => item.setAttribute('aria-pressed', item === button));
  document.querySelectorAll('#views article').forEach(card => show(card, button.dataset.pass));
  if (statusLine && waiting.size && button.dataset.pass !== 'beauty')
    statusLine.textContent = 'Select Beauty to finish checking inputs.';
};
if (copy) copy.onclick = async () => {
  const list = document.getElementById('inputs');
  try {
    await navigator.clipboard.writeText(list.value);
    statusLine.textContent = 'Copied the ordered paths.';
  } catch {
    list.focus();
    list.select();
    statusLine.textContent = 'Paths selected. Use the Copy command.';
  }
};`;

const css = `
*{box-sizing:border-box}
:root{--ink:#182928;--teal:#006754;--line:#d1d9d3;--sheet:clamp(240px,calc(50svh - 133px),400px);--side:292px}
body{margin:auto;padding:0 20px 40px;max-width:calc(3 * var(--sheet) + 100px + var(--side));background:#f6f7f3;color:var(--ink);font:14px/1.45 system-ui,sans-serif;font-variant-numeric:tabular-nums}
a{color:var(--teal);text-underline-offset:3px;font-weight:600}
header,header div,.caption,#passes{display:flex;align-items:center;gap:12px}
header{justify-content:space-between;padding:21px 0 17px;border-bottom:2px solid var(--ink);color:#475855}
header svg{color:var(--teal)}
.jump{display:none}
.palette{position:absolute;pointer-events:none}
.ids img{image-rendering:pixelated;filter:url(#id-colors)}
#id-note{font-size:13px;margin:0 0 10px;color:#31534e}
h1,h2{margin:0;letter-spacing:-.035em;line-height:1.15;color:var(--ink)}
h1{font-size:clamp(22px,2vw,29px)}
h2{font-size:20px;margin-bottom:12px}
main{display:grid;grid-template-columns:minmax(0,1fr) var(--side);gap:26px}
#passes{flex-wrap:wrap;gap:6px;padding:20px 0 14px}
button{color:var(--ink);background:#fff;padding:9px 13px;border:1px solid var(--line);border-radius:6px;font:600 13px/1.2 system-ui,sans-serif;cursor:pointer}
button:hover{border-color:var(--teal)}
button[aria-pressed=true]{background:var(--ink);border-color:var(--ink);color:#fff}
:focus-visible{outline:3px solid #e06d1f;outline-offset:3px}
.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px 14px}
.grid:has(>article:nth-child(4):last-child){grid-template-columns:repeat(2,minmax(0,1fr))}
body:has(#views>article:nth-child(4):last-child){max-width:calc(2 * var(--sheet) + 85px + var(--side))}
.full{display:block;color:inherit;text-decoration:none;border-radius:5px}
.caption{justify-content:space-between;gap:4px;padding:0 0 7px;flex-wrap:wrap}
strong{font-size:16px}
.full:hover strong{text-decoration:underline;text-underline-offset:3px}
.tag{font-size:11px;letter-spacing:.015em;background:#e3e7e4;color:#43514b;padding:3px 7px;border-radius:4px}
.tag.eligible{color:#005441;background:#caebdf}
.image{display:grid;place-items:center;background:#ecede9;border-radius:5px;overflow:hidden;aspect-ratio:1}
.alpha{background:repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/20px 20px}
img{width:100%;height:100%;object-fit:contain}
.missing{color:#7d3900;font-weight:500;overflow-wrap:anywhere;padding:10px}
.raw{display:inline-block;margin-top:7px;font-size:13px}
[hidden]{display:none!important}
#companions{border-top:1px solid var(--line);padding-top:20px}
#companions p{margin:-5px 0 15px;color:#43514b}
#companions .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
aside{grid-column:2;grid-row:1 / span 2;padding-top:20px;overflow-wrap:anywhere}
#notes{color:#70431a}
aside section{padding:18px;border-radius:8px;background:white;border:1px solid var(--line);margin-bottom:14px}
aside p{margin:0 0 12px}
#record{font-size:13px}
dl{display:grid;grid-template-columns:max-content minmax(0,1fr);gap:7px 12px;margin:12px 0}
dt,label{color:#475855}
dd{text-align:right;margin:0;font-weight:600}
details{padding:10px 0;border-top:1px solid var(--line)}
summary{font-weight:600;cursor:pointer}
details p,ul{margin:9px 0 0}
ul{padding-left:17px}
li+li{margin-top:7px}
code{display:block;font:12px/1.5 Consolas,monospace}
#record>a{display:inline-block;margin-top:6px}
textarea{width:100%;display:block;margin:7px 0 12px;background:#f5f7f3;border:1px solid #dee4df;color:var(--ink);border-radius:5px;padding:11px;resize:vertical;font:14px/1.65 Consolas,monospace}
#copy{width:100%;border:0;background:var(--teal);color:white;padding:13px;font-size:14px}
#copy:hover{background:#005445}
#copy:disabled{background:#5b6b67;cursor:default}
#status{font-size:13px;color:#43514b;margin:8px 0 13px}
.alert,.note{padding:12px 14px;border-left:4px solid #bd761e;background:#fff0d5;color:#733a10;border-radius:4px}
.note{background:#e1ede8;color:#16473c;border-color:var(--teal)}
@media(max-width:1080px){
  :root{--side:248px}
  main{gap:16px}
  .grid{gap:16px 10px}
  aside section{padding:14px}
  .tag{font-size:10px}
}
@media(max-width:900px){
  main{display:block}
  .jump{display:block;padding:2px 0}
  #companions{margin-top:15px}
  aside{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,275px),1fr));gap:14px;align-items:start}
  aside>p{grid-column:1/-1}
  aside p,aside section{margin:0}
  aside section p{margin-bottom:12px}
}
@media(max-width:660px){
  body{padding:0 12px 22px}
  header{display:block;padding:15px 0 11px}
  header .jump{margin-top:6px;font-size:13px}
  header div+div{margin-top:6px;font-size:13px}
  header svg{width:26px;height:26px}
  #passes{padding:13px 0}
  button{padding:10px}
  .grid{grid-template-columns:repeat(2,minmax(0,1fr))}
  .caption{flex-direction:column;align-items:start}
  strong{font-size:15px}
  #companions .grid{grid-template-columns:1fr}
}
`;
