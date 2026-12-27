// Self-contained comparison of four measured samples. No viewer, fetches or
// scene code in the page. Labels and paths belong to this fixed example.
export function review(poses) {
  const images = [];
  for (const [name, label] of [['fixed','Elevation'], ['oblique','Perspective']]) {
    for (const { time, angle, views } of poses) {
      const id = name + '-' + time;
      const alt = label + ' of the arm at ' + angle + ' degrees with the gold tip and striped reflector';
      images.push(`<figure class="pose${time}">
  <figcaption><strong>${label}</strong><span>${time} s &nbsp; / &nbsp; ${angle}°</span></figcaption>
  <a href="#${id}" id="${id}" aria-label="Enlarge ${alt}">
    <img width="960" height="640" src="data:image/png;base64,${views[name].toString('base64')}" alt="${alt}">
  </a>
  <a class="close" href="#comparison">Close view</a>
</figure>`);
    }
  }
  const { nodes, instances, meshes, materials } = poses[0].report.counts;
  const error = Math.max(...poses.map(p => p.report.errors.pixels));
  return Buffer.from(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'">
<title>Desktop semaphore · Scene comparison</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#faf9f5;color:#192e35;font:16px/1.5 system-ui,sans-serif}
main{max-width:1180px;margin:auto;padding:36px 4%}
header,figcaption,footer,nav{display:flex;align-items:center;justify-content:space-between;gap:12px}
header,figcaption,footer{font:600 13px/1.5 ui-monospace,monospace}
header{border-bottom:2px solid;padding-bottom:16px;text-transform:uppercase;letter-spacing:.09em}
header strong:before{content:"";display:inline-block;width:27px;height:9px;background:#d44a23;
transform:rotate(-16deg);margin-right:10px}
h1{letter-spacing:-.045em;line-height:1.12;font-size:clamp(32px,5vw,62px);margin:28px 0 12px}
p{max-width:70ch;margin:0 0 20px}
nav{justify-content:start;gap:0;margin:24px 0 14px}
nav label{display:block;padding:10px 20px;border:1px solid #286361;cursor:pointer}
nav label+label{border-left:0}
input{position:absolute;opacity:0;pointer-events:none}
#both:checked~nav [for=both],#early:checked~nav [for=early],#late:checked~nav [for=late]{
background:#155451;color:white}
input:focus-visible~nav,a:focus-visible{outline:3px solid #d44a23;outline-offset:4px}
section{display:grid;grid-template-columns:1fr 1fr;gap:24px 18px}
figure{margin:0;background:#e8ebe9}
figcaption{padding:12px 16px;background:#e0e6e3}
img{display:block;width:100%;height:auto}
figure a{display:block;cursor:zoom-in}
#early:checked~section .pose1,#late:checked~section .pose0,.close{display:none}
a:target{position:fixed;inset:0;z-index:1;background:#14242bee;display:grid;place-items:center}
a:target img{max-height:90vh;object-fit:contain;cursor:default}
a:target+.close{display:block;position:fixed;z-index:2;right:12px;top:12px;color:white;
background:#155451;padding:12px 18px;cursor:pointer}
footer{border-top:1px solid #92a8a7;padding:18px 0;margin-top:26px;flex-wrap:wrap}
summary{cursor:pointer;color:#155451;font-weight:650}
details p{margin-top:10px}
@media(max-width:720px){section{grid-template-columns:1fr}main{padding:18px 4%}
header,footer{font-size:11px}nav label{padding:10px 15px}}
</style></head><body>
<main id="comparison">
<header><strong>Measured HTML 3D</strong><span>Scene comparison</span></header>
<h1>Desktop semaphore</h1>
<p>Follow the pointer from 16° to 44°. The gold fitting and ribbed reflector turn with the blade.
The seven marks stay fixed on the dial. Select a view to enlarge it.</p>
<input type="radio" name="pose" id="both" checked><input type="radio" name="pose" id="early">
<input type="radio" name="pose" id="late">
<nav aria-label="Time samples"><label for="both">Compare</label><label for="early">0 s</label><label for="late">1 s</label></nav>
<section aria-label="Rendered samples">${images.join('\n')}</section>
<footer><span>${nodes} nodes · ${instances} draws · ${meshes} meshes · ${materials} materials</span>
<span>Max. projection error ${error.toExponential(2)} px</span></footer>
<details><summary>What was measured?</summary>
<p>The default scene has nine visible draws. Each sample adds the dial marks and one fitting
under the hinge. The two bearings share geometry. Independent GLB readback checks hierarchy,
materials, dimensions and four mechanical landmarks in both cameras at 960 × 640 pixels.</p>
<p>The design uses centimetres. Each GLB holds a single pose in metres. These images use
approximate studio lighting, with no shadows, live controls or custom surface shaders.</p></details>
</main></body></html>\n`);
}
