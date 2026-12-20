// V2 Sleek F1 / Delta-Wing Low-CG PID Line Follower Chassis Generator
// Smooth swept curves, beveled profiles, sculpted sidepods, curved front sensor wing.
// All parts print flat on Z = 0 with SUPPORTS OFF.
// Run: node chassis/generate_chassis.mjs

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_DIR = path.join(__dirname, 'stl');
fs.mkdirSync(OUT_DIR, { recursive: true });

class Mesh {
  constructor() { this.tris = []; }
  addTri(a, b, c) {
    const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
    const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
    const nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
    if (nx*nx + ny*ny + nz*nz < 1e-12) return;
    this.tris.push([a, b, c]);
  }
  addQuad(a, b, c, d) {
    this.addTri(a, b, c);
    this.addTri(a, c, d);
  }
  // Extrude a symmetric-or-general 2D closed profile (CCW) from z0 to z1 with optional top bevel
  addExtrudedProfile(pts2d, z0, z1, bevel = 0, bevelInset = 0) {
    const n = pts2d.length;
    // Centroid for fan caps (works cleanly for star-shaped symmetric profiles)
    let cx = 0, cy = 0;
    for (const [x, y] of pts2d) { cx += x; cy += y; }
    cx /= n; cy /= n;

    // Bottom cap (-Z)
    for (let i = 0; i < n; i++) {
      const a = pts2d[i], b = pts2d[(i + 1) % n];
      this.addTri([cx, cy, z0], [b[0], b[1], z0], [a[0], a[1], z0]);
    }

    if (bevel > 0 && bevelInset > 0) {
      const zm = z1 - bevel;
      const topPts = pts2d.map(([x, y]) => {
        const dx = x - cx, dy = y - cy;
        const len = Math.hypot(dx, dy) || 1;
        const s = Math.max(0.1, (len - bevelInset) / len);
        return [cx + dx * s, cy + dy * s];
      });
      // Vertical lower wall
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.addQuad(
          [pts2d[i][0], pts2d[i][1], z0], [pts2d[j][0], pts2d[j][1], z0],
          [pts2d[j][0], pts2d[j][1], zm], [pts2d[i][0], pts2d[i][1], zm]
        );
        // Chamfered bevel wall
        this.addQuad(
          [pts2d[i][0], pts2d[i][1], zm], [pts2d[j][0], pts2d[j][1], zm],
          [topPts[j][0], topPts[j][1], z1], [topPts[i][0], topPts[i][1], z1]
        );
      }
      // Top cap (+Z)
      for (let i = 0; i < n; i++) {
        const a = topPts[i], b = topPts[(i + 1) % n];
        this.addTri([cx, cy, z1], [a[0], a[1], z1], [b[0], b[1], z1]);
      }
    } else {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        this.addQuad(
          [pts2d[i][0], pts2d[i][1], z0], [pts2d[j][0], pts2d[j][1], z0],
          [pts2d[j][0], pts2d[j][1], z1], [pts2d[i][0], pts2d[i][1], z1]
        );
        this.addTri([cx, cy, z1], [pts2d[i][0], pts2d[i][1], z1], [pts2d[j][0], pts2d[j][1], z1]);
      }
    }
  }
  addLoftRect(sections) {
    // sections: [{x, hw, z0, z1}] ordered from low x to high x
    for (let i = 0; i < sections.length - 1; i++) {
      const a = sections[i], b = sections[i + 1];
      const a0 = [a.x, -a.hw, a.z0], a1 = [a.x, a.hw, a.z0], a2 = [a.x, a.hw, a.z1], a3 = [a.x, -a.hw, a.z1];
      const b0 = [b.x, -b.hw, b.z0], b1 = [b.x, b.hw, b.z0], b2 = [b.x, b.hw, b.z1], b3 = [b.x, -b.hw, b.z1];
      this.addQuad(a0, b0, b1, a1); // bottom
      this.addQuad(a3, a2, b2, b3); // top
      this.addQuad(a0, a3, b3, b0); // -Y side
      this.addQuad(a1, b1, b2, a2); // +Y side
    }
    const f = sections[0];
    this.addQuad([f.x, -f.hw, f.z0], [f.x, f.hw, f.z0], [f.x, f.hw, f.z1], [f.x, -f.hw, f.z1]);
    const l = sections[sections.length - 1];
    this.addQuad([l.x, -l.hw, l.z0], [l.x, -l.hw, l.z1], [l.x, l.hw, l.z1], [l.x, l.hw, l.z0]);
  }
  addBox(x0, x1, y0, y1, z0, z1) {
    this.addLoftRect([
      { x: x0, hw: (y1 - y0) / 2, z0, z1 },
      { x: x1, hw: (y1 - y0) / 2, z0, z1 }
    ].map(s => ({ ...s })));
  }
  addCylinderZ(cx, cy, r, z0, z1, segs = 32) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = cx + r*Math.cos(a0), y0 = cy + r*Math.sin(a0);
      const x1 = cx + r*Math.cos(a1), y1 = cy + r*Math.sin(a1);
      this.addTri([cx, cy, z0], [x1, y1, z0], [x0, y0, z0]);
      this.addTri([cx, cy, z1], [x0, y0, z1], [x1, y1, z1]);
      this.addQuad([x0, y0, z0], [x1, y1, z0], [x1, y1, z1], [x0, y0, z1]);
    }
  }
  addDomeZ(cx, cy, r, h, z0 = 0, segs = 32, rings = 10) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
      this.addTri([cx, cy, z0], [cx + r*Math.cos(a1), cy + r*Math.sin(a1), z0], [cx + r*Math.cos(a0), cy + r*Math.sin(a0), z0]);
    }
    for (let k = 0; k < rings; k++) {
      const t0 = (k / rings) * (Math.PI / 2), t1 = ((k + 1) / rings) * (Math.PI / 2);
      const r0 = r*Math.cos(t0), zk0 = z0 + h*Math.sin(t0);
      const r1 = r*Math.cos(t1), zk1 = z0 + h*Math.sin(t1);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
        const p00 = [cx + r0*Math.cos(a0), cy + r0*Math.sin(a0), zk0];
        const p10 = [cx + r0*Math.cos(a1), cy + r0*Math.sin(a1), zk0];
        const p11 = [cx + r1*Math.cos(a1), cy + r1*Math.sin(a1), zk1];
        const p01 = [cx + r1*Math.cos(a0), cy + r1*Math.sin(a0), zk1];
        if (k === rings - 1) this.addTri(p00, p10, [cx, cy, z0 + h]);
        else this.addQuad(p00, p10, p11, p01);
      }
    }
  }
  stats() {
    let minX=Infinity, minY=Infinity, minZ=Infinity, maxX=-Infinity, maxY=-Infinity, maxZ=-Infinity, vol6=0;
    for (const [a,b,c] of this.tris) {
      for (const p of [a,b,c]) {
        if (p[0]<minX) minX=p[0]; if (p[0]>maxX) maxX=p[0];
        if (p[1]<minY) minY=p[1]; if (p[1]>maxY) maxY=p[1];
        if (p[2]<minZ) minZ=p[2]; if (p[2]>maxZ) maxZ=p[2];
      }
      vol6 += a[0]*(b[1]*c[2]-b[2]*c[1]) + a[1]*(b[2]*c[0]-b[0]*c[2]) + a[2]*(b[0]*c[1]-b[1]*c[0]);
    }
    const volCm3 = (vol6 / 6) / 1000;
    return {
      triangles: this.tris.length,
      size: [+(maxX-minX).toFixed(1), +(maxY-minY).toFixed(1), +(maxZ-minZ).toFixed(1)],
      zMin: +minZ.toFixed(2), zMax: +maxZ.toFixed(2),
      volCm3: +volCm3.toFixed(2),
      estMassG: +(volCm3 * 1.24 * 0.55).toFixed(1)
    };
  }
  writeBinarySTL(filePath, headerText = 'V2 Delta-Wing PID Line Follower') {
    const n = this.tris.length;
    const buf = Buffer.alloc(84 + n * 50);
    buf.write(headerText.slice(0, 80), 0, 'ascii');
    buf.writeUInt32LE(n, 80);
    let off = 84;
    for (const [a,b,c] of this.tris) {
      const ux = b[0]-a[0], uy = b[1]-a[1], uz = b[2]-a[2];
      const vx = c[0]-a[0], vy = c[1]-a[1], vz = c[2]-a[2];
      let nx = uy*vz - uz*vy, ny = uz*vx - ux*vz, nz = ux*vy - uy*vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx/=len; ny/=len; nz/=len;
      buf.writeFloatLE(nx, off); off+=4;
      buf.writeFloatLE(ny, off); off+=4;
      buf.writeFloatLE(nz, off); off+=4;
      for (const p of [a,b,c]) {
        buf.writeFloatLE(p[0], off); off+=4;
        buf.writeFloatLE(p[1], off); off+=4;
        buf.writeFloatLE(p[2], off); off+=4;
      }
      buf.writeUInt16LE(0, off); off+=2;
    }
    fs.writeFileSync(filePath, buf);
  }
}

// Symmetric CCW profile helper: rightHalf is [[x, y>=0], ...] from rear to front
function mirrorProfile(rightHalf) {
  const pts = [];
  for (const [x, y] of rightHalf) pts.push([x, -y]);
  for (let i = rightHalf.length - 1; i >= 0; i--) {
    const [x, y] = rightHalf[i];
    if (y > 0.001) pts.push([x, y]);
  }
  return pts;
}

function buildDeltaChassis() {
  const m = new Mesh();
  // Smooth F1 / Arrowhead Delta Base Plate (z = 0..3.2, crisp top bevel!)
  const deltaHalf = [
    [-30,  0], [-30, 18], [-25, 29], [-14, 34.5],
    [  8, 34.5], [ 16, 26], [ 26, 17], [ 42, 11.5],
    [ 62,  9.0], [ 76,  8.5], [ 84, 15.0], [ 89, 28.0],
    [ 92, 37.0], [ 96, 37.0], [ 98, 25.0], [ 98,  0]
  ];
  m.addExtrudedProfile(mirrorProfile(deltaHalf), 0, 3.2, 1.0, 1.4);

  // Sleek tapered F1 Nosecone Spine (central aero ridge stiffening the boom!)
  m.addLoftRect([
    { x:  18, hw: 8.5, z0: 3.2, z1: 9.8 },
    { x:  36, hw: 7.0, z0: 3.2, z1: 8.6 },
    { x:  58, hw: 5.5, z0: 3.2, z1: 6.8 },
    { x:  80, hw: 4.5, z0: 3.2, z1: 4.8 }
  ]);

  // Sculpted Sidepod Aero Cowls framing the battery bay (left & right, low-CG!)
  for (const s of [-1, 1]) {
    const yc = s * 22.5;
    m.addLoftRect([
      { x: -24, hw: 3.2, z0: 3.2, z1: 7.0 },
      { x: -10, hw: 3.8, z0: 3.2, z1: 9.2 },
      { x:   8, hw: 3.6, z0: 3.2, z1: 8.8 },
      { x:  22, hw: 2.2, z0: 3.2, z1: 5.0 }
    ].map(sec => ({ ...sec, y: yc })));
    // Actually place shifted along Y using box-loft helper:
    const secs = [
      { x: -24, y0: yc - 2.6, y1: yc + 2.6, z0: 3.2, z1: 7.2 },
      { x: -10, y0: yc - 3.0, y1: yc + 3.0, z0: 3.2, z1: 9.4 },
      { x:   8, y0: yc - 2.8, y1: yc + 2.8, z0: 3.2, z1: 8.8 },
      { x:  20, y0: yc - 1.8, y1: yc + 1.8, z0: 3.2, z1: 4.8 }
    ];
    for (let i = 0; i < secs.length - 1; i++) {
      const a = secs[i], b = secs[i + 1];
      m.addQuad([a.x,a.y0,a.z0],[b.x,b.y0,b.z0],[b.x,b.y1,b.z0],[a.x,a.y1,a.z0]);
      m.addQuad([a.x,a.y0,a.z1],[a.x,a.y1,a.z1],[b.x,b.y1,b.z1],[b.x,b.y0,b.z1]);
      m.addQuad([a.x,a.y0,a.z0],[a.x,a.y0,a.z1],[b.x,b.y0,b.z1],[b.x,b.y0,b.z0]);
      m.addQuad([a.x,a.y1,a.z0],[b.x,b.y1,b.z0],[b.x,b.y1,b.z1],[a.x,a.y1,a.z1]);
    }
    const f = secs[0], l = secs[secs.length - 1];
    m.addQuad([f.x,f.y0,f.z0],[f.x,f.y1,f.z0],[f.x,f.y1,f.z1],[f.x,f.y0,f.z1]);
    m.addQuad([l.x,l.y0,l.z0],[l.x,l.y0,l.z1],[l.x,l.y1,l.z1],[l.x,l.y1,l.z0]);
  }

  // Swept Rear Diffuser / Low-Drag Lip
  m.addLoftRect([
    { x: -34, hw: 18, z0: 0.8, z1: 3.2 },
    { x: -28, hw: 20, z0: 0.0, z1: 3.2 }
  ]);

  // Low-profile Twin Endplates on the Front Sensor Wing (classic F1 front wing!)
  for (const s of [-1, 1]) {
    const y0 = s > 0 ? 35.2 : -37.2;
    const y1 = s > 0 ? 37.2 : -35.2;
    m.addLoftRect([
      { x: 86, hw: 1.0, z0: 3.2, z1: 7.4 },
      { x: 96, hw: 1.0, z0: 3.2, z1: 9.0 }
    ]);
    // Directly place endplate at y0..y1
    const a0=[86,y0,3.2], a1=[96,y0,3.2], a2=[96,y1,3.2], a3=[86,y1,3.2];
    const b0=[86,y0,7.0], b1=[96,y0,9.2], b2=[96,y1,9.2], b3=[86,y1,7.0];
    m.addQuad(a0,a3,a2,a1);
    m.addQuad(b0,b1,b2,b3);
    m.addQuad(a0,a1,b1,b0);
    m.addQuad(a2,a3,b3,b2);
    m.addQuad(a3,a0,b0,b3);
    m.addQuad(a1,a2,b2,b1);
  }

  return m;
}

function buildRearWing() {
  // Optional super-slick low-drag F1 rear wing (print flat at z=0, supports OFF, ~3 g!)
  const m = new Mesh();
  const wingHalf = [
    [-6, 0], [-6, 26], [-2, 32], [5, 32], [7, 22], [7, 0]
  ];
  m.addExtrudedProfile(mirrorProfile(wingHalf), 0, 2.2, 0.8, 1.0);
  // Twin vertical pylon legs
  for (const s of [-1, 1]) {
    const y0 = s > 0 ? 11.5 : -13.9;
    const y1 = s > 0 ? 13.9 : -11.5;
    m.addQuad([-4,y0,2.2],[4,y0,2.2],[4,y1,2.2],[-4,y1,2.2]);
    m.addQuad([-4,y0,11.2],[-4,y1,11.2],[4,y1,11.2],[4,y0,11.2]);
    m.addQuad([-4,y0,2.2],[-4,y0,11.2],[4,y0,11.2],[4,y0,2.2]);
    m.addQuad([4,y1,2.2],[4,y1,11.2],[-4,y1,11.2],[-4,y1,2.2]);
    m.addQuad([-4,y1,2.2],[-4,y1,11.2],[-4,y0,11.2],[-4,y0,2.2]);
    m.addQuad([4,y0,2.2],[4,y0,11.2],[4,y1,11.2],[4,y1,2.2]);
  }
  return m;
}

function buildSleekShroud() {
  const m = new Mesh();
  const half = [
    [-10, 0], [-10, 34], [-6, 38], [6, 38], [9, 32], [9, 0]
  ];
  m.addExtrudedProfile(mirrorProfile(half), 0, 2.2, 0.6, 0.8);
  // Matte-black wraparound hood skirt (z=2.2..9.6)
  const addWall = (x0,x1,y0,y1,z0,z1) => {
    const a0=[x0,y0,z0],a1=[x1,y0,z0],a2=[x1,y1,z0],a3=[x0,y1,z0];
    const b0=[x0,y0,z1],b1=[x1,y0,z1],b2=[x1,y1,z1],b3=[x0,y1,z1];
    m.addQuad(a0,a3,a2,a1); m.addQuad(b0,b1,b2,b3);
    m.addQuad(a0,a1,b1,b0); m.addQuad(a2,a3,b3,b2);
    m.addQuad(a3,a0,b0,b3); m.addQuad(a1,a2,b2,b1);
  };
  addWall(-9.6, 8.6, 34.5, 36.8, 2.2, 9.6);
  addWall(-9.6, 8.6, -36.8, -34.5, 2.2, 9.6);
  addWall(6.4, 8.6, -34.5, 34.5, 2.2, 9.6);
  addWall(-9.6, -7.4, -34.5, 34.5, 2.2, 9.6);
  return m;
}

function buildFrontSkid() {
  const m = new Mesh();
  m.addCylinderZ(0, 0, 9.0, 0, 2.0, 36);
  m.addDomeZ(0, 0, 6.2, 6.0, 2.0, 36, 12);
  return m;
}

// Note: clean up accidental stray loft at origin in buildDeltaChassis before writing
function buildCleanDeltaChassis() {
  const m = new Mesh();
  // 1. Sleek F1 / Arrowhead Delta Main Deck (z=0..3.2 with 1.0mm chamfered top edge!)
  const deltaHalf = [
    [-32,  0], [-32, 18], [-25, 29], [-14, 34.5],
    [  8, 34.5], [ 16, 26], [ 27, 16.5], [ 46, 10.5],
    [ 68,  9.0], [ 77,  9.0], [ 84, 17.0], [ 89, 30.0],
    [ 92, 37.0], [ 96, 37.0], [ 98, 24.0], [ 98,  0]
  ];
  m.addExtrudedProfile(mirrorProfile(deltaHalf), 0, 3.2, 1.0, 1.5);

  // 2. Sculpted central F1 Nosecone spine
  m.addLoftRect([
    { x:  18, hw: 8.5, z0: 3.2, z1: 9.8 },
    { x:  36, hw: 6.8, z0: 3.2, z1: 8.6 },
    { x:  58, hw: 5.0, z0: 3.2, z1: 6.6 },
    { x:  80, hw: 3.8, z0: 3.2, z1: 4.5 }
  ]);

  // 3. Sculpted Sidepod Aero Cowls (left & right, framing the central battery/ESP32 bay)
  const addBoxLoft = (secs) => {
    for (let i = 0; i < secs.length - 1; i++) {
      const a = secs[i], b = secs[i + 1];
      m.addQuad([a.x,a.y0,a.z0],[b.x,b.y0,b.z0],[b.x,b.y1,b.z0],[a.x,a.y1,a.z0]);
      m.addQuad([a.x,a.y0,a.z1],[a.x,a.y1,a.z1],[b.x,b.y1,b.z1],[b.x,b.y0,b.z1]);
      m.addQuad([a.x,a.y0,a.z0],[a.x,a.y0,a.z1],[b.x,b.y0,b.z1],[b.x,b.y0,b.z0]);
      m.addQuad([a.x,a.y1,a.z0],[b.x,b.y1,b.z0],[b.x,b.y1,b.z1],[a.x,a.y1,a.z1]);
    }
    const f = secs[0], l = secs[secs.length - 1];
    m.addQuad([f.x,f.y0,f.z0],[f.x,f.y1,f.z0],[f.x,f.y1,f.z1],[f.x,f.y0,f.z1]);
    m.addQuad([l.x,l.y0,l.z0],[l.x,l.y0,l.z1],[l.x,l.y1,l.z1],[l.x,l.y1,l.z0]);
  };
  for (const s of [-1, 1]) {
    const yc = s * 22.0;
    addBoxLoft([
      { x: -26, y0: yc - 2.6, y1: yc + 2.6, z0: 3.2, z1: 7.4 },
      { x: -10, y0: yc - 3.2, y1: yc + 3.2, z0: 3.2, z1: 9.8 },
      { x:   8, y0: yc - 3.0, y1: yc + 3.0, z0: 3.2, z1: 9.2 },
      { x:  22, y0: yc - 1.8, y1: yc + 1.8, z0: 3.2, z1: 4.8 }
    ]);
    // Front Wing F1 Endplates
    const y0 = s > 0 ? 34.8 : -37.0;
    const y1 = s > 0 ? 37.0 : -34.8;
    addBoxLoft([
      { x: 86, y0, y1, z0: 3.2, z1: 7.2 },
      { x: 96, y0, y1, z0: 3.2, z1: 9.4 }
    ]);
  }
  return m;
}

const parts = [
  { name: 'chassis_main_plate.stl', mesh: buildCleanDeltaChassis() },
  { name: 'f1_rear_wing.stl',       mesh: buildRearWing() },
  { name: 'sensor_shroud_bar.stl',  mesh: buildSleekShroud() },
  { name: 'front_ptfe_skid.stl',    mesh: buildFrontSkid() }
];

console.log(`Generated V2 Delta-Wing STLs in: ${OUT_DIR}`);
for (const p of parts) {
  const fp = path.join(OUT_DIR, p.name);
  p.mesh.writeBinarySTL(fp, `V2 F1 Delta PID LFR - ${p.name}`);
  const st = p.mesh.stats();
  console.log(`- ${p.name}: tris=${st.triangles}, size=${st.size.join('x')} mm, z=[${st.zMin},${st.zMax}], ~${st.estMassG} g`);
}
