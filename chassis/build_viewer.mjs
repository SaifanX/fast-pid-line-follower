import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const stlDir = path.join(__dirname, 'stl');

function readTris(file) {
  const buf = fs.readFileSync(path.join(stlDir, file));
  const n = buf.readUInt32LE(80);
  const out = [];
  for (let i = 0; i < n; i++) {
    const o = 84 + i * 50 + 12;
    const t = [];
    for (let k = 0; k < 9; k++) t.push(+buf.readFloatLE(o + k * 4).toFixed(2));
    out.push(t);
  }
  return out;
}

const parts = [
  { name: 'chassis_main_plate', color: '#38bdf8', offset: [0, 0, 8], explode: [0, 0, 0], tris: readTris('chassis_main_plate.stl') },
  { name: 'f1_rear_wing',       color: '#f59e0b', offset: [-26, 0, 11.2], explode: [-18, 0, 26], tris: readTris('f1_rear_wing.stl') },
  { name: 'sensor_shroud_bar',  color: '#475569', offset: [88, 0, 3.2], explode: [26, 0, -14], tris: readTris('sensor_shroud_bar.stl') },
  { name: 'front_ptfe_skid',    color: '#e2e8f0', offset: [48, 0, 0], explode: [8, 0, -20], tris: readTris('front_ptfe_skid.stl') }
];

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1.0"/>
<title>V2 F1 Delta-Wing Chassis — Interactive 3D Viewer</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#0a0e14;color:#e6ecf5;font-family:system-ui,sans-serif;overflow:hidden;height:100vh;display:grid;grid-template-rows:auto 1fr}
  header{padding:10px 16px;background:#131924;border-bottom:1px solid #243044;display:flex;align-items:center;justify-content:space-between;gap:12px}
  h1{margin:0;font-size:15px}
  .bar{display:flex;gap:8px;align-items:center}
  button{background:#1c2536;color:#e6ecf5;border:1px solid #2b3850;border-radius:7px;padding:6px 12px;font-size:12px;cursor:pointer}
  button:hover,button.active{border-color:#38bdf8;color:#38bdf8}
  canvas{width:100%;height:100%;display:block;cursor:grab}
  canvas:active{cursor:grabbing}
  .hint{position:fixed;bottom:14px;left:16px;font-size:12px;color:#8b98ae;background:rgba(12,16,24,.78);padding:6px 10px;border-radius:8px;border:1px solid #243044}
</style>
</head>
<body>
<header>
  <h1>V2 F1 Delta-Wing Chassis &mdash; 3D Preview (~13.4 g PLA)</h1>
  <div class="bar">
    <button id="expBtn">Exploded View</button>
    <button id="resetBtn">Reset Camera</button>
  </div>
</header>
<canvas id="c"></canvas>
<div class="hint">Drag to orbit &bull; Scroll to zoom &bull; Cyan: Delta Chassis &bull; Amber: F1 Rear Wing &bull; Slate: IR Shroud &bull; White: Front Skid</div>
<script>
const PARTS = ${JSON.stringify(parts)};
const c = document.getElementById('c'), ctx = c.getContext('2d');
let yaw = -0.68, pitch = 0.52, zoom = 4.2, exploded = false, tExp = 0;
let drag = false, lx = 0, ly = 0;
function resize(){ const d=devicePixelRatio||1; c.width=c.clientWidth*d; c.height=c.clientHeight*d; ctx.setTransform(d,0,0,d,0,0); }
addEventListener('resize', resize); resize();
c.addEventListener('pointerdown', e => { drag=true; lx=e.clientX; ly=e.clientY; c.setPointerCapture(e.pointerId); });
c.addEventListener('pointerup', () => drag=false);
c.addEventListener('pointermove', e => { if(!drag)return; yaw+=(e.clientX-lx)*0.008; pitch=Math.max(-1.4,Math.min(1.4,pitch+(e.clientY-ly)*0.008)); lx=e.clientX; ly=e.clientY; });
c.addEventListener('wheel', e => { e.preventDefault(); zoom=Math.max(1.5,Math.min(11,zoom*(e.deltaY>0?0.9:1.1))); }, {passive:false});
document.getElementById('expBtn').onclick = e => { exploded=!exploded; e.target.classList.toggle('active', exploded); };
document.getElementById('resetBtn').onclick = () => { yaw=-0.68; pitch=0.52; zoom=4.2; };
function hex2rgb(h){ return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)]; }
function rot(p){
  const cy=Math.cos(yaw), sy=Math.sin(yaw), cp=Math.cos(pitch), sp=Math.sin(pitch);
  const x = p[0]-30, y = p[1], z = p[2]-8;
  const x1 = x*cy - y*sy, y1 = x*sy + y*cy;
  const z2 = z*cp - y1*sp, y2 = z*sp + y1*cp;
  return [x1, y2, z2];
}
function render(){
  tExp += ((exploded?1:0) - tExp) * 0.14;
  const w = c.clientWidth, h = c.clientHeight;
  ctx.fillStyle = '#0a0e14'; ctx.fillRect(0,0,w,h);
  ctx.strokeStyle = 'rgba(56,189,248,0.08)'; ctx.lineWidth = 1;
  for(let g=-80; g<=120; g+=20){
    const a=rot([g,-70,0]), b=rot([g,70,0]);
    ctx.beginPath(); ctx.moveTo(w/2+a[0]*zoom, h/2-a[2]*zoom); ctx.lineTo(w/2+b[0]*zoom, h/2-b[2]*zoom); ctx.stroke();
  }
  for(let g=-60; g<=60; g+=20){
    const a=rot([-80,g,0]), b=rot([120,g,0]);
    ctx.beginPath(); ctx.moveTo(w/2+a[0]*zoom, h/2-a[2]*zoom); ctx.lineTo(w/2+b[0]*zoom, h/2-b[2]*zoom); ctx.stroke();
  }
  const faces = [];
  const light = [0.45, -0.35, 0.82];
  for(const part of PARTS){
    const rgb = hex2rgb(part.color);
    const ox = part.offset[0] + part.explode[0]*tExp;
    const oy = part.offset[1] + part.explode[1]*tExp;
    const oz = part.offset[2] + part.explode[2]*tExp;
    for(const t of part.tris){
      const a = rot([t[0]+ox, t[1]+oy, t[2]+oz]);
      const b = rot([t[3]+ox, t[4]+oy, t[5]+oz]);
      const d = rot([t[6]+ox, t[7]+oy, t[8]+oz]);
      const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
      const vx=d[0]-a[0], vy=d[1]-a[1], vz=d[2]-a[2];
      let nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
      const len = Math.hypot(nx,ny,nz)||1; nx/=len; ny/=len; nz/=len;
      const shade = 0.28 + 0.72 * Math.max(0, Math.abs(nx*light[0]+ny*light[1]+nz*light[2]));
      const depth = (a[1]+b[1]+d[1])/3;
      faces.push({ a, b, d, depth, color: 'rgb(' + Math.round(rgb[0]*shade) + ',' + Math.round(rgb[1]*shade) + ',' + Math.round(rgb[2]*shade) + ')' });
    }
  }
  faces.sort((p,q) => q.depth - p.depth);
  for(const f of faces){
    ctx.beginPath();
    ctx.moveTo(w/2+f.a[0]*zoom, h/2-f.a[2]*zoom);
    ctx.lineTo(w/2+f.b[0]*zoom, h/2-f.b[2]*zoom);
    ctx.lineTo(w/2+f.d[0]*zoom, h/2-f.d[2]*zoom);
    ctx.closePath();
    ctx.fillStyle = f.color;
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.12)';
    ctx.lineWidth = 0.5;
    ctx.stroke();
  }
  requestAnimationFrame(render);
}
render();
</script>
</body>
</html>`;

const out = path.join(__dirname, 'viewer.html');
fs.writeFileSync(out, html, 'utf8');
console.log('VIEWER_WRITTEN:', out, 'bytes=' + html.length);
