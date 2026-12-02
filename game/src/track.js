// Summit Pass — track: the mountain pass itself.
// Builds the spline, the asphalt ribbon, the valley terrain, pine trees, the
// rock tunnel and the summit finish gate. Also samples curvature along the
// road so the car (and the autopilot) know where the braking zones are.

import { TRACK_POINTS, ROAD_HALF_WIDTH, SHOULDER, SECTOR_COUNT, SCENERY_SEED, seededRandom } from './config.js';

const SAMPLES = 600; // points sampled along the spline

export class SummitTrack {
  constructor(THREE) {
    this.THREE = THREE;
    const pts = TRACK_POINTS.map(([x, z, y]) => new THREE.Vector3(x, y, z));
    this.curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    this.length = this.curve.getLength();
    this.samples = this.curve.getSpacedPoints(SAMPLES);
    this.tangents = [];
    this.curvatures = [];
    for (let i = 0; i <= SAMPLES; i += 1) {
      const t = i / SAMPLES;
      this.tangents.push(this.curve.getTangent(t));
      this.curvatures.push(this.curvatureAt(t));
    }
    this.sectorBounds = [];
    for (let s = 0; s <= SECTOR_COUNT; s += 1) this.sectorBounds.push((this.length * s) / SECTOR_COUNT);
  }

  // Curvature from three nearby spline points (Menger curvature, XZ plane).
  curvatureAt(t) {
    const p0 = this.curve.getPoint(Math.max(0, t - 0.004));
    const p1 = this.curve.getPoint(t);
    const p2 = this.curve.getPoint(Math.min(1, t + 0.004));
    const a = Math.hypot(p0.x - p1.x, p0.z - p1.z);
    const b = Math.hypot(p1.x - p2.x, p1.z - p2.z);
    const c = Math.hypot(p2.x - p0.x, p2.z - p0.z);
    const area = Math.abs((p1.x - p0.x) * (p2.z - p0.z) - (p2.x - p0.x) * (p1.z - p0.z)) / 2;
    if (a * b * c < 1e-6) return 0;
    return (4 * area) / (a * b * c);
  }

  pointAt(distance) {
    const t = Math.min(1, Math.max(0, distance / this.length));
    return this.curve.getPoint(t);
  }

  tangentAt(distance) {
    const i = Math.min(SAMPLES, Math.max(0, Math.round((distance / this.length) * SAMPLES)));
    return this.tangents[i];
  }

  curvatureAtDistance(distance) {
    const i = Math.min(SAMPLES, Math.max(0, Math.round((distance / this.length) * SAMPLES)));
    return this.curvatures[i];
  }

  sectorOf(distance) {
    for (let s = 0; s < SECTOR_COUNT; s += 1) {
      if (distance < this.sectorBounds[s + 1]) return s;
    }
    return SECTOR_COUNT - 1;
  }

  // Left/right unit vector on the ground plane at a distance along the road.
  sideAt(distance) {
    const tan = this.tangentAt(distance);
    return { x: -tan.z, z: tan.x };
  }

  // Ground height at (x, z). Near the road the ground hugs the road's own
  // elevation (a shelf for the asphalt); far away it is free mountain.
  // Shared by the terrain mesh and the trees so nothing floats or is buried.
  terrainHeightAt(x, z) {
    let nearest = 1e9;
    let roadY = 0;
    for (let j = 0; j <= 60; j += 1) {
      const p = this.samples[Math.floor((j / 60) * SAMPLES)];
      const dd = Math.hypot(x - p.x, z - p.z);
      if (dd < nearest) {
        nearest = dd;
        roadY = p.y;
      }
    }
    const base = 40 + 55 * Math.sin(x * 0.011 + 1.7) * Math.cos(z * 0.009 - 0.6);
    const ridge = Math.max(0, nearest - 26) * 1.15;
    const rough = (Math.sin(x * 12.9898 + z * 78.233) * 43758.5453 % 1 + 1) % 1;
    const free = Math.max(-6, base * 0.35 + ridge + (rough - 0.5) * 7 - 30);
    const shelf = roadY - 1.5;
    const w = Math.min(1, Math.max(0, (nearest - 8) / 90));
    return shelf + (free - shelf) * w;
  }

  buildScene(scene) {
    const T = this.THREE;
    this.buildRoad(scene);
    this.buildTerrain(scene);
    this.buildTrees(scene);
    this.buildTunnel(scene);
    this.buildFinishGate(scene);
    this.buildStartGrid(scene);
  }

  buildRoad(scene) {
    const T = this.THREE;
    const half = ROAD_HALF_WIDTH + SHOULDER;
    const positions = [];
    const colours = [];
    const asphalt = [0.11, 0.11, 0.13];
    const gravel = [0.42, 0.36, 0.3];
    const indices = [];
    for (let i = 0; i <= SAMPLES; i += 1) {
      const d = (i / SAMPLES) * this.length;
      const p = this.pointAt(d);
      const side = this.sideAt(d);
      // Left edge, centre-left, centre, centre-right, right edge: 5 strips.
      const offsets = [-half, -ROAD_HALF_WIDTH, 0, ROAD_HALF_WIDTH, half];
      for (const off of offsets) {
        positions.push(p.x + side.x * off, p.y + 0.08, p.z + side.z * off);
        const c = Math.abs(off) > ROAD_HALF_WIDTH ? gravel : asphalt;
        colours.push(...c);
      }
      if (i < SAMPLES) {
        const base = i * 5;
        for (let k = 0; k < 4; k += 1) {
          indices.push(base + k, base + k + 5, base + k + 1, base + k + 1, base + k + 5, base + k + 6);
        }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const road = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }));
    scene.add(road);
    // White edge lines so the asphalt reads against the mountain at a glance.
    const edgePositions = [];
    const edgeIndices = [];
    const edgeOffsets = [-ROAD_HALF_WIDTH + 0.35, ROAD_HALF_WIDTH - 0.35];
    for (let i = 0; i <= SAMPLES; i += 1) {
      const d = (i / SAMPLES) * this.length;
      const p = this.pointAt(d);
      const side = this.sideAt(d);
      for (const off of edgeOffsets) {
        edgePositions.push(p.x + side.x * (off - 0.28), p.y + 0.1, p.z + side.z * (off - 0.28));
        edgePositions.push(p.x + side.x * (off + 0.28), p.y + 0.1, p.z + side.z * (off + 0.28));
      }
      if (i < SAMPLES) {
        const base = i * 4;
        for (let k = 0; k < 2; k += 1) {
          const b = base + k * 2;
          edgeIndices.push(b, b + 4, b + 1, b + 1, b + 4, b + 5);
        }
      }
    }
    const edgeGeo = new T.BufferGeometry();
    edgeGeo.setAttribute('position', new T.Float32BufferAttribute(edgePositions, 3));
    edgeGeo.setIndex(edgeIndices);
    edgeGeo.computeVertexNormals();
    scene.add(new T.Mesh(edgeGeo, new T.MeshBasicMaterial({ color: 0xf5f0dc })));
    // Centre dashes: small white quads every 12 metres.
    const dashGeo = new T.PlaneGeometry(0.35, 3);
    const dashMat = new T.MeshBasicMaterial({ color: 0xf5f0dc });
    const dashes = new T.InstancedMesh(dashGeo, dashMat, Math.floor(this.length / 12));
    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const up = new T.Vector3(0, 1, 0);
    let di = 0;
    for (let d = 6; d < this.length; d += 12) {
      const p = this.pointAt(d);
      const tan = this.tangentAt(d);
      const angle = Math.atan2(tan.x, tan.z);
      q.setFromAxisAngle(up, angle);
      m.compose(new T.Vector3(p.x, p.y + 0.12, p.z), q, new T.Vector3(1, 1, 1));
      // Lay flat: rotate the plane -90 deg about X, then yaw by the road angle.
      const flat = new T.Matrix4().makeRotationX(-Math.PI / 2);
      const yaw = new T.Matrix4().makeRotationY(angle);
      const pos = new T.Matrix4().makeTranslation(p.x, p.y + 0.12, p.z);
      m.copy(pos).multiply(yaw).multiply(flat);
      dashes.setMatrixAt(di, m);
      di += 1;
    }
    dashes.count = di;
    scene.add(dashes);
  }

  buildTerrain(scene) {
    const T = this.THREE;
    const rnd = seededRandom(SCENERY_SEED);
    const size = 700;
    const seg = 70;
    const geo = new T.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colours = [];
    const centre = new T.Vector3(60, 0, -160);
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i) + centre.x;
      const z = pos.getZ(i) + centre.z;
      const y = this.terrainHeightAt(x, z);
      pos.setXYZ(i, x, y, z);
      const h = Math.min(1, Math.max(0, (y + 6) / 90));
      // Low scrub green down low, warm grey rock up high, snow dust on the peaks.
      const r = 0.24 + 0.38 * h;
      const g = 0.36 - 0.04 * h;
      const b = 0.2 + 0.16 * h;
      colours.push(r, g, b);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    geo.computeVertexNormals();
    const terrain = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    scene.add(terrain);
    // Distant peaks ringing the valley.
    const peakMat = new T.MeshLambertMaterial({ color: 0x8a93a6, flatShading: true });
    const snowMat = new T.MeshLambertMaterial({ color: 0xeef2f7, flatShading: true });
    for (let i = 0; i < 9; i += 1) {
      const angle = (i / 9) * Math.PI * 2 + 0.35;
      const px = centre.x + Math.cos(angle) * 330;
      const pz = centre.z + Math.sin(angle) * 330;
      const height = 120 + rnd() * 90;
      const cone = new T.Mesh(new T.ConeGeometry(95 + rnd() * 40, height, 6), peakMat);
      cone.position.set(px, height / 2 - 10, pz);
      scene.add(cone);
      const cap = new T.Mesh(new T.ConeGeometry(38 + rnd() * 12, height * 0.28, 6), snowMat);
      cap.position.set(px, height - 10 - height * 0.14, pz);
      scene.add(cap);
    }
  }

  buildTrees(scene) {
    const T = this.THREE;
    const rnd = seededRandom(SCENERY_SEED + 7);
    const trunkGeo = new T.CylinderGeometry(0.35, 0.5, 2.4, 5);
    const pineGeo = new T.ConeGeometry(2.2, 7, 6);
    const trunkMat = new T.MeshLambertMaterial({ color: 0x5a4128 });
    const pineMat = new T.MeshLambertMaterial({ color: 0x1e4d2a, flatShading: true });
    const count = 260;
    const trunks = new T.InstancedMesh(trunkGeo, trunkMat, count);
    const pines = new T.InstancedMesh(pineGeo, pineMat, count);
    const m = new T.Matrix4();
    let placed = 0;
    let tries = 0;
    while (placed < count && tries < 3000) {
      tries += 1;
      const x = -60 + rnd() * 260;
      const z = 60 - rnd() * 460;
      let nearest = 1e9;
      let roadY = 0;
      for (let j = 0; j <= 60; j += 1) {
        const p = this.samples[Math.floor((j / 60) * SAMPLES)];
        const dd = Math.hypot(x - p.x, z - p.z);
        if (dd < nearest) {
          nearest = dd;
          roadY = p.y;
        }
      }
      if (nearest < 11 || nearest > 130) continue;
      const groundY = this.terrainHeightAt(x, z);
      const s = 0.8 + rnd() * 0.9;
      m.makeScale(s, s, s);
      m.setPosition(x, groundY + 1.2 * s, z);
      trunks.setMatrixAt(placed, m);
      m.setPosition(x, groundY + (2.4 + 3.5) * s, z);
      pines.setMatrixAt(placed, m);
      placed += 1;
    }
    trunks.count = placed;
    pines.count = placed;
    scene.add(trunks);
    scene.add(pines);
  }

  buildTunnel(scene) {
    const T = this.THREE;
    // A rock arch over the road near the third hairpin (distance ~55% along).
    const d = this.length * 0.55;
    const p = this.pointAt(d);
    const tan = this.tangentAt(d);
    const angle = Math.atan2(tan.x, tan.z);
    const rock = new T.MeshLambertMaterial({ color: 0x6e6258, flatShading: true });
    const group = new T.Group();
    const left = new T.Mesh(new T.BoxGeometry(3, 9, 6), rock);
    left.position.set(-7.5, 4.5, 0);
    const right = left.clone();
    right.position.x = 7.5;
    const top = new T.Mesh(new T.BoxGeometry(18, 3, 6), rock);
    top.position.set(0, 10.5, 0);
    group.add(left, right, top);
    group.position.set(p.x, p.y, p.z);
    group.rotation.y = angle;
    scene.add(group);
  }

  buildFinishGate(scene) {
    const T = this.THREE;
    const p = this.pointAt(this.length - 2);
    const tan = this.tangentAt(this.length - 2);
    const angle = Math.atan2(tan.x, tan.z);
    const group = new T.Group();
    const poleMat = new T.MeshLambertMaterial({ color: 0xd8d8d8 });
    for (const side of [-1, 1]) {
      const pole = new T.Mesh(new T.CylinderGeometry(0.25, 0.25, 7, 8), poleMat);
      pole.position.set(side * ROAD_HALF_WIDTH, 3.5, 0);
      group.add(pole);
    }
    // Chequered banner across the road.
    const squares = [];
    const cols = 12;
    const rows = 2;
    const geo = new T.PlaneGeometry(ROAD_HALF_WIDTH * 2, 1.6, cols, rows);
    const pos = geo.attributes.position;
    const colours = [];
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const cx = Math.floor(((x + ROAD_HALF_WIDTH) / (ROAD_HALF_WIDTH * 2)) * cols);
      const cy = Math.floor(((y + 0.8) / 1.6) * rows);
      const white = (cx + cy) % 2 === 0;
      colours.push(white ? 1 : 0.05, white ? 1 : 0.05, white ? 1 : 0.05);
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colours, 3));
    const banner = new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
    banner.position.set(0, 6, 0);
    group.add(banner);
    // Finish flags on the poles.
    const flagMat = new T.MeshLambertMaterial({ color: 0xe23b3b, side: T.DoubleSide });
    for (const side of [-1, 1]) {
      const flag = new T.Mesh(new T.PlaneGeometry(1.6, 1), flagMat);
      flag.position.set(side * ROAD_HALF_WIDTH + side * 0.8, 6.6, 0);
      group.add(flag);
    }
    group.position.set(p.x, p.y, p.z);
    group.rotation.y = angle;
    scene.add(group);
    // Chequered paint on the asphalt at the line, laid flat in a group
    // yawed with the road so the squares stay square.
    const lineGroup = new T.Group();
    const lineGeo = new T.PlaneGeometry(ROAD_HALF_WIDTH * 2, 2.4, 8, 2);
    const lpos = lineGeo.attributes.position;
    const lcol = [];
    for (let i = 0; i < lpos.count; i += 1) {
      const x = lpos.getX(i);
      const y = lpos.getY(i);
      const cx = Math.floor(((x + ROAD_HALF_WIDTH) / (ROAD_HALF_WIDTH * 2)) * 8);
      const cy = Math.floor(((y + 1.2) / 2.4) * 2);
      const white = (cx + cy) % 2 === 0;
      lcol.push(white ? 1 : 0.05, white ? 1 : 0.05, white ? 1 : 0.05);
    }
    lineGeo.setAttribute('color', new T.Float32BufferAttribute(lcol, 3));
    const line = new T.Mesh(lineGeo, new T.MeshLambertMaterial({ vertexColors: true }));
    line.rotation.x = -Math.PI / 2;
    line.position.y = 0.14;
    lineGroup.add(line);
    lineGroup.position.set(p.x, p.y, p.z);
    lineGroup.rotation.y = angle;
    scene.add(lineGroup);
  }

  buildStartGrid(scene) {
    const T = this.THREE;
    const p = this.pointAt(1);
    const tan = this.tangentAt(1);
    const angle = Math.atan2(tan.x, tan.z);
    const mat = new T.MeshBasicMaterial({ color: 0xffffff });
    const gridGroup = new T.Group();
    const grid = new T.Mesh(new T.PlaneGeometry(ROAD_HALF_WIDTH * 2, 2), mat);
    grid.rotation.x = -Math.PI / 2;
    grid.position.y = 0.11;
    gridGroup.add(grid);
    gridGroup.position.set(p.x, p.y, p.z);
    gridGroup.rotation.y = angle;
    scene.add(gridGroup);
    // "SUMMIT PASS" start banner posts.
    const postMat = new T.MeshLambertMaterial({ color: 0x2b3a55 });
    for (const side of [-1, 1]) {
      const post = new T.Mesh(new T.CylinderGeometry(0.3, 0.3, 5, 8), postMat);
      const s = this.sideAt(1);
      post.position.set(p.x + s.x * side * (ROAD_HALF_WIDTH + 1), p.y + 2.5, p.z + s.z * side * (ROAD_HALF_WIDTH + 1));
      scene.add(post);
    }
  }
}
