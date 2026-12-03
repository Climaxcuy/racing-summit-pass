// track.js — Summit Pass mountain loop. One job: build the road ribbon,
// the valley scenery (peaks, pines, rocks, fog, tunnel, finish gantry)
// and answer "where is progress s?" for cars, camera and minimap.
(function () {
  'use strict';
  var Summit = window.Summit;
  var CFG = Summit.CONFIG;

  Summit.Track = function (scene) {
    var curve = new THREE.CatmullRomCurve3(
      CFG.controlPoints.map(function (p) {
        return new THREE.Vector3(p[0], p[2], p[1]);
      }),
      true, 'catmullrom', 0.35
    );
    var length = curve.getLength();
    var SAMPLES = 720;
    this.curve = curve;
    this.length = length;
    this.samples = SAMPLES;
    var pts = curve.getSpacedPoints(SAMPLES);
    var tangents = [];
    for (var i = 0; i <= SAMPLES; i++) {
      tangents.push(curve.getTangentAt(i / SAMPLES));
    }
    // Curvature per sample (angle change between neighbours) — drives the
    // autopilot speed profile and the brake boards.
    var curvature = [];
    for (var j = 0; j <= SAMPLES; j++) {
      var a = tangents[Math.max(0, j - 3)], b = tangents[Math.min(SAMPLES, j + 3)];
      curvature.push(a.angleTo(b));
    }

    function sideAt(i) {
      var t = tangents[i];
      var s = new THREE.Vector3(-t.z, 0, t.x);
      if (s.lengthSq() < 1e-6) s.set(1, 0, 0);
      return s.normalize();
    }

    // --- road ribbon -------------------------------------------------
    var hw = CFG.roadHalfWidth;
    var pos = [], idx = [], uv = [];
    for (var k = 0; k <= SAMPLES; k++) {
      var p = pts[k], sd = sideAt(k);
      pos.push(p.x - sd.x * hw, p.y + 0.05, p.z - sd.z * hw);
      pos.push(p.x + sd.x * hw, p.y + 0.05, p.z + sd.z * hw);
      uv.push(0, k / 24, 1, k / 24);
      if (k < SAMPLES) {
        var a0 = k * 2;
        idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2);
      }
    }
    var roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    roadGeo.setIndex(idx);
    roadGeo.computeVertexNormals();
    var road = new THREE.Mesh(roadGeo, new THREE.MeshLambertMaterial({ color: 0x35353f }));
    scene.add(road);

    // Edge lines: thin ribbons just above the asphalt.
    function edgeLine(sign, color) {
      var ep = [], ei = [];
      for (var n = 0; n <= SAMPLES; n++) {
        var q = pts[n], s2 = sideAt(n);
        var w0 = hw - 0.55, w1 = hw - 0.15;
        ep.push(q.x + s2.x * sign * w0, q.y + 0.09, q.z + s2.z * sign * w0);
        ep.push(q.x + s2.x * sign * w1, q.y + 0.09, q.z + s2.z * sign * w1);
        if (n < SAMPLES) { var b0 = n * 2; ei.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
      }
      var g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
      g.setIndex(ei); g.computeVertexNormals();
      scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: color })));
    }
    edgeLine(-1, 0xf5c542); // left: amber
    edgeLine(1, 0xe8e8e8);  // right: white

    // Centre dashes.
    var dashGeo = new THREE.BoxGeometry(0.35, 0.04, 4.5);
    var dashMat = new THREE.MeshBasicMaterial({ color: 0xf2f2e8 });
    var dashCount = Math.floor(SAMPLES / 12);
    var dashes = new THREE.InstancedMesh(dashGeo, dashMat, dashCount);
    var m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    var di = 0;
    for (var d = 0; d < SAMPLES; d += 12) {
      var dp = pts[d], dt = tangents[d];
      var yaw = Math.atan2(dt.x, dt.z);
      q4.setFromAxisAngle(up, yaw);
      m4.compose(new THREE.Vector3(dp.x, dp.y + 0.08, dp.z), q4, new THREE.Vector3(1, 1, 1));
      dashes.setMatrixAt(di++, m4);
    }
    dashes.count = di;
    scene.add(dashes);

    // Guard posts on the outside of sharp corners.
    var postGeo = new THREE.BoxGeometry(0.22, 1.1, 0.22);
    var postMat = new THREE.MeshLambertMaterial({ color: 0xd8d8d8 });
    var posts = [];
    for (var pi = 0; pi <= SAMPLES; pi += 6) {
      if (curvature[pi] > 0.055) {
        var pp = pts[pi], ps = sideAt(pi);
        var turn = tangents[Math.min(SAMPLES, pi + 4)].clone()
          .cross(tangents[Math.max(0, pi - 4)]).y;
        var sign = turn > 0 ? 1 : -1;
        posts.push([pp.x + ps.x * sign * (hw + 0.7), pp.y + 0.55, pp.z + ps.z * sign * (hw + 0.7)]);
      }
    }
    var postMesh = new THREE.InstancedMesh(postGeo, postMat, Math.max(1, posts.length));
    posts.forEach(function (pp, n) {
      m4.compose(new THREE.Vector3(pp[0], pp[1], pp[2]), q4.identity(), new THREE.Vector3(1, 1, 1));
      postMesh.setMatrixAt(n, m4);
    });
    postMesh.count = posts.length;
    scene.add(postMesh);

    // --- valley floor, sky dome, sun --------------------------------
    var floor = new THREE.Mesh(
      new THREE.CircleGeometry(950, 48),
      new THREE.MeshLambertMaterial({ color: 0x3d4a2e })
    );
    floor.rotation.x = -Math.PI / 2; floor.position.y = 18;
    scene.add(floor);

    var skyGeo = new THREE.SphereGeometry(1400, 24, 14);
    var skyCols = [];
    var top = new THREE.Color(0x241a4d), mid = new THREE.Color(0x6b3a6e), hor = new THREE.Color(0xff9a5c);
    var sp = skyGeo.attributes.position;
    for (var si = 0; si < sp.count; si++) {
      var yy = sp.getY(si) / 1400;
      var c = yy > 0.45 ? top.clone().lerp(mid, 1 - (yy - 0.45) / 0.55)
        : (yy > 0.02 ? mid.clone().lerp(hor, 1 - (yy - 0.02) / 0.43) : hor.clone());
      skyCols.push(c.r, c.g, c.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyCols, 3));
    var sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({
      vertexColors: true, side: THREE.BackSide, fog: false
    }));
    scene.add(sky);

    var sun = new THREE.Mesh(
      new THREE.CircleGeometry(46, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, fog: false })
    );
    sun.position.set(-620, 150, -980); sun.lookAt(0, 60, 0);
    scene.add(sun);

    // --- peaks, pines, rocks (seeded, deterministic) -----------------
    var rand = Summit.rng(CFG.seed);
    var peakMat = new THREE.MeshLambertMaterial({ color: 0x8a5a3c, flatShading: true });
    var peakMat2 = new THREE.MeshLambertMaterial({ color: 0x6e4a5e, flatShading: true });
    var snowMat = new THREE.MeshLambertMaterial({ color: 0xf2ead8, flatShading: true });
    var peakSpots = [
      [-420, -520, 300, 260], [520, -420, 340, 300], [640, 260, 300, 250],
      [-560, 420, 360, 300], [120, 640, 320, 280], [-160, -640, 380, 320],
      [760, -60, 260, 220], [-720, -140, 280, 240]
    ];
    peakSpots.forEach(function (pk, n) {
      var h = pk[2];
      var cone = new THREE.Mesh(new THREE.ConeGeometry(pk[3] * 0.62, h, 7),
        n % 2 ? peakMat2 : peakMat);
      cone.position.set(pk[0], 18 + h / 2 - 30, pk[1]);
      scene.add(cone);
      var cap = new THREE.Mesh(new THREE.ConeGeometry(pk[3] * 0.62 * 0.34, h * 0.30, 7), snowMat);
      cap.position.set(pk[0], 18 + h - 30 - h * 0.15, pk[1]);
      scene.add(cap);
    });

    function farFromRoad(x, z) {
      for (var f = 0; f <= SAMPLES; f += 8) {
        var dx = pts[f].x - x, dz = pts[f].z - z;
        if (dx * dx + dz * dz < 26 * 26) return false;
      }
      return true;
    }
    var trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 2.4, 5);
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x4a3220 });
    var pineGeo = new THREE.ConeGeometry(2.4, 7.5, 6);
    var pineMat = new THREE.MeshLambertMaterial({ color: 0x1e4d2a, flatShading: true });
    var trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, 150);
    var pines = new THREE.InstancedMesh(pineGeo, pineMat, 150);
    var placed = 0, guard = 0;
    while (placed < 150 && guard++ < 3000) {
      var tx = (rand() - 0.5) * 1100, tz = (rand() - 0.5) * 1100;
      if (!farFromRoad(tx, tz)) continue;
      var ty = 19 + rand() * 8, sc = 0.8 + rand() * 1.1;
      q4.identity();
      m4.compose(new THREE.Vector3(tx, ty + 1.2 * sc, tz), q4, new THREE.Vector3(sc, sc, sc));
      trunks.setMatrixAt(placed, m4);
      m4.compose(new THREE.Vector3(tx, ty + (2.4 + 3.4) * sc, tz), q4, new THREE.Vector3(sc, sc, sc));
      pines.setMatrixAt(placed, m4);
      placed++;
    }
    trunks.count = placed; pines.count = placed;
    scene.add(trunks); scene.add(pines);

    var rockGeo = new THREE.DodecahedronGeometry(2.2, 0);
    var rockMat = new THREE.MeshLambertMaterial({ color: 0x6b5a52, flatShading: true });
    var rocks = new THREE.InstancedMesh(rockGeo, rockMat, 70);
    var rp = 0; guard = 0;
    while (rp < 70 && guard++ < 2000) {
      var rx = (rand() - 0.5) * 900, rz = (rand() - 0.5) * 900;
      if (!farFromRoad(rx, rz)) continue;
      var rs = 0.7 + rand() * 2.0;
      q4.setFromEuler(new THREE.Euler(rand() * 3, rand() * 3, rand() * 3));
      m4.compose(new THREE.Vector3(rx, 20 + rand() * 6, rz), q4, new THREE.Vector3(rs, rs * 0.7, rs));
      rocks.setMatrixAt(rp++, m4);
    }
    rocks.count = rp;
    scene.add(rocks);

    // --- tunnel arch (rock cut) near s = 0.52 ------------------------
    var tunnelAt = this.pointAt(0.52);
    var tunTan = this.tangentAt(0.52);
    var tunSide = new THREE.Vector3(-tunTan.z, 0, tunTan.x).normalize();
    var rockCut = new THREE.MeshLambertMaterial({ color: 0x5a4a44, flatShading: true });
    function tunBlock(w, h, d, off) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rockCut);
      var yaw = Math.atan2(tunTan.x, tunTan.z);
      b.position.set(
        tunnelAt.x + tunSide.x * off, tunnelAt.y + h / 2, tunnelAt.z + tunSide.z * off);
      b.rotation.y = yaw;
      scene.add(b);
    }
    tunBlock(2.2, 9, 7, -(hw + 1.1));
    tunBlock(2.2, 9, 7, hw + 1.1);
    var topSlab = new THREE.Mesh(new THREE.BoxGeometry((hw + 1.1) * 2 + 2.2, 2.4, 7), rockCut);
    topSlab.position.set(tunnelAt.x, tunnelAt.y + 9.6, tunnelAt.z);
    topSlab.rotation.y = Math.atan2(tunTan.x, tunTan.z);
    scene.add(topSlab);

    // --- finish gantry at s = 0 (checkered + FINISH) -----------------
    function textTexture(lines, w, h, bg, fg, font) {
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
      var cx = cv.getContext('2d');
      cx.fillStyle = bg; cx.fillRect(0, 0, w, h);
      cx.fillStyle = fg; cx.font = font; cx.textAlign = 'center'; cx.textBaseline = 'middle';
      lines.forEach(function (ln, i) {
        cx.fillText(ln, w / 2, h * (i + 0.5) / lines.length);
      });
      var tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    function checkerTexture() {
      var cv = document.createElement('canvas'); cv.width = 256; cv.height = 32;
      var cx = cv.getContext('2d');
      for (var y = 0; y < 4; y++) for (var x = 0; x < 32; x++) {
        cx.fillStyle = (x + y) % 2 ? '#111' : '#fff';
        cx.fillRect(x * 8, y * 8, 8, 8);
      }
      var tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }
    var g0 = this.pointAt(0);
    var gTan = this.tangentAt(0);
    var gSide = new THREE.Vector3(-gTan.z, 0, gTan.x).normalize();
    var gYaw = Math.atan2(gTan.x, gTan.z);
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x222226 });
    [-1, 1].forEach(function (sgn) {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 8.5, 8), poleMat);
      pole.position.set(g0.x + gSide.x * sgn * (hw + 1.2), g0.y + 4.25, g0.z + gSide.z * sgn * (hw + 1.2));
      scene.add(pole);
    });
    var beam = new THREE.Mesh(new THREE.BoxGeometry((hw + 1.2) * 2 + 0.7, 1.7, 0.5),
      new THREE.MeshBasicMaterial({ map: checkerTexture() }));
    beam.position.set(g0.x, g0.y + 7.6, g0.z); beam.rotation.y = gYaw;
    scene.add(beam);
    var board = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.4),
      new THREE.MeshBasicMaterial({
        map: textTexture(['FINISH'], 512, 128, '#c8102e', '#ffffff', '900 84px Arial'),
        side: THREE.DoubleSide
      }));
    board.position.set(g0.x, g0.y + 10.4, g0.z); board.rotation.y = gYaw + Math.PI;
    scene.add(board);
    // Chequered start line painted on the asphalt.
    var lineGeo = new THREE.PlaneGeometry(hw * 2, 2.2);
    var line = new THREE.Mesh(lineGeo, new THREE.MeshBasicMaterial({ map: checkerTexture() }));
    line.rotation.x = -Math.PI / 2; line.rotation.z = gYaw;
    line.position.set(g0.x, g0.y + 0.12, g0.z);
    scene.add(line);

    // Brake boards 3-2-1 before the sharpest hairpin (s = 0.74).
    [0.70, 0.715, 0.73].forEach(function (s, i) {
      var bp = this.pointAt(s), bt = this.tangentAt(s);
      var bs = new THREE.Vector3(-bt.z, 0, bt.x).normalize();
      var brd = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6),
        new THREE.MeshBasicMaterial({
          map: textTexture([String(3 - i)], 128, 128, '#ffb02e', '#111111', '900 84px Arial'),
          side: THREE.DoubleSide
        }));
      brd.position.set(bp.x + bs.x * (hw + 2.2), bp.y + 2.2, bp.z + bs.z * (hw + 2.2));
      brd.rotation.y = Math.atan2(bt.x, bt.z);
      scene.add(brd);
    }, this);

    this.points = pts;
    this.tangents = tangents;
    this.curvature = curvature;
  };

  Summit.Track.prototype.pointAt = function (s) {
    return this.curve.getPointAt(Summit.wrap01(s));
  };
  Summit.Track.prototype.tangentAt = function (s) {
    return this.curve.getTangentAt(Summit.wrap01(s));
  };
  Summit.Track.prototype.curvatureAt = function (s) {
    var i = Math.round(Summit.wrap01(s) * this.samples);
    return this.curvature[Math.min(this.samples, i)];
  };
  // Target speed (m/s) from road curvature ahead — slow for hairpins.
  Summit.Track.prototype.targetSpeedAt = function (s) {
    var c = 0;
    for (var k = 0; k < 5; k++) c = Math.max(c, this.curvatureAt(s + k * 0.004));
    var t = Summit.clamp(1 - c / 0.16, 0, 1);
    return Summit.lerp(CFG.cornerSpeed, CFG.playerTopSpeed, t * t);
  };
  // Next hairpin ahead of progress s: {name, distM}.
  Summit.Track.prototype.nextHairpin = function (s) {
    var best = null;
    CFG.hairpins.forEach(function (hp) {
      var ds = Summit.wrap01(hp.s - s);
      if (ds < 0.004) ds += 1;
      var d = ds * this.length;
      if (!best || d < best.distM) best = { name: hp.name, distM: d };
    }, this);
    return best;
  };
  Summit.Track.prototype.sectorOf = function (s) {
    for (var i = 0; i < CFG.sectors.length; i++) {
      if (s >= CFG.sectors[i].from && s < CFG.sectors[i].to) return i;
    }
    return 2;
  };
})();
