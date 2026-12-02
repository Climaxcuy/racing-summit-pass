// Summit Pass 2D-A — track: the mountain pass as a top-down map.
// Samples the same control-point spline into a polyline, measures curvature
// per segment (for corner speeds and braking zones), and draws the whole
// map: contour-shaded valley, pine forest, asphalt ribbon with edge lines
// and dashes, rock tunnel, and the chequered summit gate.

import { TRACK_POINTS, ROAD_HALF_WIDTH, SECTOR_COUNT, seededRandom } from './config.js';

// Catmull-Rom through the control points, sampled evenly.
function sampleSpline(points, samples) {
  const pts = points.map(([x, z]) => ({ x, z }));
  const out = [];
  const get = (i) => pts[Math.min(pts.length - 1, Math.max(0, i))];
  for (let s = 0; s <= samples; s += 1) {
    const u = (s / samples) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(u));
    const t = u - i;
    const p0 = get(i - 1);
    const p1 = get(i);
    const p2 = get(i + 1);
    const p3 = get(i + 2);
    const cr = (a, b, c, d) =>
      0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
    out.push({ x: cr(p0.x, p1.x, p2.x, p3.x), z: cr(p0.z, p1.z, p2.z, p3.z) });
  }
  return out;
}

export class PassMap {
  constructor() {
    this.samples = sampleSpline(TRACK_POINTS, 600);
    this.length = 0;
    this.dist = [0];
    for (let i = 1; i < this.samples.length; i += 1) {
      const a = this.samples[i - 1];
      const b = this.samples[i];
      this.length += Math.hypot(b.x - a.x, b.z - a.z);
      this.dist.push(this.length);
    }
    this.sectorBounds = [];
    for (let s = 0; s <= SECTOR_COUNT; s += 1) this.sectorBounds.push((this.length * s) / SECTOR_COUNT);
    // Trees: seeded dots kept off the road.
    const rnd = seededRandom(20261203);
    this.trees = [];
    for (let i = 0; i < 420; i += 1) {
      const x = -70 + rnd() * 280;
      const z = 70 - rnd() * 470;
      let nearest = 1e9;
      for (let j = 0; j < this.samples.length; j += 12) {
        nearest = Math.min(nearest, Math.hypot(x - this.samples[j].x, z - this.samples[j].z));
      }
      if (nearest < 12 || nearest > 120) continue;
      this.trees.push({ x, z, r: 2.2 + rnd() * 2.4 });
    }
  }

  pointAt(distance) {
    const d = Math.min(this.length, Math.max(0, distance));
    let lo = 0;
    let hi = this.dist.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.dist[mid] < d) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(1, lo);
    const a = this.samples[i - 1];
    const b = this.samples[i];
    const seg = this.dist[i] - this.dist[i - 1] || 1;
    const t = (d - this.dist[i - 1]) / seg;
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
  }

  tangentAt(distance) {
    const a = this.pointAt(Math.max(0, distance - 2));
    const b = this.pointAt(Math.min(this.length, distance + 2));
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { x: (b.x - a.x) / len, z: (b.z - a.z) / len };
  }

  curvatureAt(distance) {
    const a = this.tangentAt(Math.max(0, distance - 4));
    const b = this.tangentAt(Math.min(this.length, distance + 4));
    const h1 = Math.atan2(a.x, a.z);
    const h2 = Math.atan2(b.x, b.z);
    let dh = h2 - h1;
    while (dh > Math.PI) dh -= Math.PI * 2;
    while (dh < -Math.PI) dh += Math.PI * 2;
    return Math.abs(dh) / 8;
  }

  sectorOf(distance) {
    for (let s = 0; s < SECTOR_COUNT; s += 1) {
      if (distance < this.sectorBounds[s + 1]) return s;
    }
    return SECTOR_COUNT - 1;
  }

  // Draw the map centred on (cx, cz) at `scale` px per metre.
  draw(ctx, viewW, viewH, cx, cz, scale) {
    const X = (x) => viewW / 2 + (x - cx) * scale;
    const Z = (z) => viewH / 2 + (z - cz) * scale;
    // Valley floor: green with soft contour rings for altitude.
    const g = ctx.createLinearGradient(0, 0, 0, viewH);
    g.addColorStop(0, '#7fae62');
    g.addColorStop(1, '#5d8a48');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    for (let r = 40; r < 420; r += 40) {
      ctx.beginPath();
      ctx.arc(X(65), Z(-160), r * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Pine forest.
    for (const t of this.trees) {
      const x = X(t.x);
      const z = Z(t.z);
      if (x < -20 || x > viewW + 20 || z < -20 || z > viewH + 20) continue;
      ctx.fillStyle = '#1e4d2a';
      ctx.beginPath();
      ctx.arc(x, z, t.r * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2a6b38';
      ctx.beginPath();
      ctx.arc(x - t.r * scale * 0.25, z - t.r * scale * 0.25, t.r * scale * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    // Road: gravel shoulder, asphalt, white edges, centre dashes.
    const path = new Path2D();
    this.samples.forEach((p, i) => {
      if (i === 0) path.moveTo(X(p.x), Z(p.z));
      else path.lineTo(X(p.x), Z(p.z));
    });
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6b5a44';
    ctx.lineWidth = (ROAD_HALF_WIDTH + 2.5) * 2 * scale;
    ctx.stroke(path);
    ctx.strokeStyle = '#232326';
    ctx.lineWidth = ROAD_HALF_WIDTH * 2 * scale;
    ctx.stroke(path);
    ctx.strokeStyle = '#f5f0dc';
    ctx.lineWidth = 0.45 * scale;
    ctx.setLineDash([3 * scale, 5 * scale]);
    ctx.stroke(path);
    ctx.setLineDash([]);
    // Rock tunnel: brown band across the road at 55%.
    const tp = this.pointAt(this.length * 0.55);
    const tt = this.tangentAt(this.length * 0.55);
    ctx.save();
    ctx.translate(X(tp.x), Z(tp.z));
    ctx.rotate(Math.atan2(tt.x, -tt.z));
    ctx.fillStyle = '#6e6258';
    ctx.fillRect(-(ROAD_HALF_WIDTH + 3) * scale, -3 * scale, (ROAD_HALF_WIDTH + 3) * 2 * scale, 6 * scale);
    ctx.restore();
    // Summit gate: chequered line + red flags at the finish.
    const fp = this.pointAt(this.length - 2);
    const ft = this.tangentAt(this.length - 2);
    ctx.save();
    ctx.translate(X(fp.x), Z(fp.z));
    ctx.rotate(Math.atan2(ft.x, -ft.z));
    const sq = (ROAD_HALF_WIDTH * 2 * scale) / 8;
    for (let i = 0; i < 8; i += 1) {
      for (let j = 0; j < 2; j += 1) {
        ctx.fillStyle = (i + j) % 2 === 0 ? '#ffffff' : '#111111';
        ctx.fillRect(-ROAD_HALF_WIDTH * scale + i * sq, -1.2 * scale + j * 1.2 * scale, sq, 1.2 * scale);
      }
    }
    ctx.fillStyle = '#e23b3b';
    ctx.fillRect(-ROAD_HALF_WIDTH * scale - 1.4 * scale, -2.6 * scale, 1.4 * scale, 1.4 * scale);
    ctx.fillRect(ROAD_HALF_WIDTH * scale, -2.6 * scale, 1.4 * scale, 1.4 * scale);
    ctx.restore();
    // Start line.
    const sp = this.pointAt(1);
    const st = this.tangentAt(1);
    ctx.save();
    ctx.translate(X(sp.x), Z(sp.z));
    ctx.rotate(Math.atan2(st.x, -st.z));
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-ROAD_HALF_WIDTH * scale, -1 * scale, ROAD_HALF_WIDTH * 2 * scale, 2 * scale);
    ctx.restore();
  }

  // Draw one car (top-down): body, cabin, spoiler, wheels, headlights.
  drawCar(ctx, viewW, viewH, cx, cz, scale, distance, lateral, colour, ghost) {
    const p = this.pointAt(distance);
    const t = this.tangentAt(distance);
    const side = { x: -t.z, z: t.x };
    const x = viewW / 2 + (p.x + side.x * lateral - cx) * scale;
    const z = viewH / 2 + (p.z + side.z * lateral - cz) * scale;
    ctx.save();
    ctx.translate(x, z);
    ctx.rotate(Math.atan2(t.x, -t.z));
    ctx.globalAlpha = ghost ? 0.55 : 1;
    ctx.fillStyle = colour;
    ctx.fillRect(-1.05 * scale, -2.3 * scale, 2.1 * scale, 4.6 * scale);
    ctx.fillStyle = ghost ? '#9fc4e8' : '#20262e';
    ctx.fillRect(-0.8 * scale, -1.2 * scale, 1.6 * scale, 1.9 * scale);
    ctx.fillStyle = '#14181f';
    ctx.fillRect(-1.0 * scale, 1.9 * scale, 2.0 * scale, 0.28 * scale);
    ctx.fillStyle = '#fff2b0';
    ctx.fillRect(-0.85 * scale, -2.45 * scale, 0.4 * scale, 0.18 * scale);
    ctx.fillRect(0.45 * scale, -2.45 * scale, 0.4 * scale, 0.18 * scale);
    ctx.fillStyle = '#ff2a2a';
    ctx.fillRect(-0.85 * scale, 2.3 * scale, 0.4 * scale, 0.18 * scale);
    ctx.fillRect(0.45 * scale, 2.3 * scale, 0.4 * scale, 0.18 * scale);
    ctx.restore();
    ctx.globalAlpha = 1;
    return { x, z };
  }
}
