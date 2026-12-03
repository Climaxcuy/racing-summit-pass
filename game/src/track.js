// track.js — Summit Pass mountain loop: centreline, road ribbon, scenery.
// One job: build the world geometry from control points + a seeded RNG.
// No input, no HUD, no game loop.
(function (global) {
  'use strict';

  var CFG = global.SUMMIT_CONFIG;

  // Seeded RNG (mulberry32) — deterministic scenery for every seed.
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Mountain-pass loop: 15 control points, 6 hairpins, climbing then descending.
  // x/z = plan view (metres), y = altitude. Closed Catmull-Rom loop.
  var CONTROL_POINTS = [
    [0, 0, 0],
    [75, 6, -35],
    [125, 14, -5],
    [120, 24, 55],
    [65, 32, 75],
    [5, 40, 60],
    [-45, 48, 90],
    [-100, 56, 55],
    [-120, 64, -5],
    [-95, 72, -60],
    [-35, 80, -80],
    [30, 86, -70],
    [85, 80, -45],
    [95, 55, 5],
    [55, 25, 30]
  ];

  // Hairpin turn centres (curve parameter u, name, tightness 0..1).
  var HAIRPINS = [
    { u: 0.16, name: 'HAIRPIN 1', tight: 0.9 },
    { u: 0.30, name: 'HAIRPIN 2', tight: 0.85 },
    { u: 0.44, name: 'HAIRPIN 3', tight: 1.0 },
    { u: 0.58, name: 'HAIRPIN 4', tight: 0.9 },
    { u: 0.72, name: 'HAIRPIN 5', tight: 0.8 },
    { u: 0.86, name: 'HAIRPIN 6', tight: 0.95 }
  ];

  function makeCurve(THREE) {
    var pts = CONTROL_POINTS.map(function (p) {
      return new THREE.Vector3(p[0], p[1], p[2]);
    });
    return new THREE.CatmullRomCurve3(pts, true, 'centripetal', 0.5);
  }

  function canvasTexture(w, h, draw) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  function checkerTexture(THREE) {
    return canvasTexture(128, 32, function (g, w, h) {
      var s = 16;
      for (var y = 0; y < h / s; y++) {
        for (var x = 0; x < w / s; x++) {
          g.fillStyle = (x + y) % 2 ? '#111111' : '#f5f0e1';
          g.fillRect(x * s, y * s, s, s);
        }
      }
    });
  }

  function textTexture(THREE, text, sub, bg, fg) {
    return canvasTexture(512, 128, function (g, w, h) {
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 56px Arial, sans-serif';
      g.fillText(text, w / 2, sub ? 48 : 64);
      if (sub) {
        g.font = 'bold 28px Arial, sans-serif';
        g.fillText(sub, w / 2, 100);
      }
    });
  }

  // Sample the curve into a lookup table: point, tangent, curvature, distance.
  function sampleCurve(curve, count) {
    var pts = curve.getSpacedPoints(count);
    var samples = [];
    var dist = 0;
    for (var i = 0; i <= count; i++) {
      var p = pts[i % count];
      var pNext = pts[(i + 1) % count];
      var pPrev = pts[(i - 1 + count) % count];
      var tan = new THREE.Vector3().subVectors(pNext, pPrev).normalize();
      var tanNext = new THREE.Vector3().subVectors(pts[(i + 2) % count], p).normalize();
      var turn = tan.angleTo(tanNext);
      var segLen = p.distanceTo(pNext);
      if (i > 0) dist += p.distanceTo(pts[i - 1]);
      samples.push({ point: p.clone(), tangent: tan, turn: turn, dist: dist });
    }
    var total = dist + pts[count - 1].distanceTo(pts[0]);
    return { samples: samples, length: total };
  }

  function pointAt(table, u) {
    var n = table.samples.length - 1;
    var f = ((u % 1) + 1) % 1 * n;
    var i = Math.floor(f);
    var t = f - i;
    var a = table.samples[i];
    var b = table.samples[Math.min(i + 1, n)];
    return {
      point: a.point.clone().lerp(b.point, t),
      tangent: a.tangent.clone().lerp(b.tangent, t).normalize(),
      turn: a.turn + (b.turn - a.turn) * t,
      dist: a.dist + (b.dist - a.dist) * t
    };
  }

  function buildTrack(THREE, scene, seed) {
    var rng = mulberry32(seed || 7);
    var curve = makeCurve(THREE);
    var table = sampleCurve(curve, 600);
    var group = new THREE.Group();
    group.name = 'summit-track';

    // --- Road ribbon -------------------------------------------------------
    var hw = CFG.roadHalfWidth;
    var pos = [];
    var idx = [];
    var n = table.samples.length - 1;
    for (var i = 0; i <= n; i++) {
      var s = table.samples[i];
      var side = new THREE.Vector3(-s.tangent.z, 0, s.tangent.x).normalize();
      var l = s.point.clone().addScaledVector(side, -hw);
      var r = s.point.clone().addScaledVector(side, hw);
      l.y += 0.05; r.y += 0.05;
      pos.push(l.x, l.y, l.z, r.x, r.y, r.z);
      if (i < n) {
        var a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    var roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    roadGeo.setIndex(idx);
    roadGeo.computeVertexNormals();
    var road = new THREE.Mesh(roadGeo, new THREE.MeshLambertMaterial({ color: 0x46464e }));
    group.add(road);

    // --- Shoulder: wide rock shelf under the road so the pass never floats --
    var shPos = [];
    var shIdx = [];
    for (var si = 0; si <= n; si++) {
      var ss = table.samples[si];
      var sd = new THREE.Vector3(-ss.tangent.z, 0, ss.tangent.x).normalize();
      var sl = ss.point.clone().addScaledVector(sd, -(hw + 7));
      var sr = ss.point.clone().addScaledVector(sd, hw + 7);
      sl.y -= 0.55; sr.y -= 0.55;
      shPos.push(sl.x, sl.y, sl.z, sr.x, sr.y, sr.z);
      if (si < n) { var sa = si * 2; shIdx.push(sa, sa + 1, sa + 2, sa + 1, sa + 3, sa + 2); }
    }
    var shGeo = new THREE.BufferGeometry();
    shGeo.setAttribute('position', new THREE.Float32BufferAttribute(shPos, 3));
    shGeo.setIndex(shIdx);
    shGeo.computeVertexNormals();
    group.add(new THREE.Mesh(shGeo, new THREE.MeshLambertMaterial({ color: 0x6d6156 })) );

    // --- Centre dashes -----------------------------------------------------
    var dashGeo = new THREE.BoxGeometry(0.35, 0.06, 3.2);
    var dashMat = new THREE.MeshLambertMaterial({ color: 0xf5f0e1 });
    var dashes = new THREE.InstancedMesh(dashGeo, dashMat, 120);
    var m4 = new THREE.Matrix4();
    var q = new THREE.Quaternion();
    var up = new THREE.Vector3(0, 1, 0);
    for (var d = 0; d < 120; d++) {
      var at = pointAt(table, d / 120);
      var look = new THREE.Matrix4().lookAt(at.point, at.point.clone().add(at.tangent), up);
      q.setFromRotationMatrix(look);
      m4.compose(new THREE.Vector3(at.point.x, at.point.y + 0.08, at.point.z), q, new THREE.Vector3(1, 1, 1));
      dashes.setMatrixAt(d, m4);
    }
    group.add(dashes);

    // --- Edge lines (amber, both sides) ------------------------------------
    [-1, 1].forEach(function (sideSign) {
      var epos = [];
      var eidx = [];
      for (var j = 0; j <= n; j++) {
        var ss = table.samples[j];
        var sideV = new THREE.Vector3(-ss.tangent.z, 0, ss.tangent.x).normalize();
        var c = ss.point.clone().addScaledVector(sideV, sideSign * (hw - 0.25));
        var o = ss.point.clone().addScaledVector(sideV, sideSign * hw);
        c.y += 0.07; o.y += 0.07;
        epos.push(c.x, c.y, c.z, o.x, o.y, o.z);
        if (j < n) { var b = j * 2; eidx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
      }
      var eg = new THREE.BufferGeometry();
      eg.setAttribute('position', new THREE.Float32BufferAttribute(epos, 3));
      eg.setIndex(eidx);
      eg.computeVertexNormals();
      group.add(new THREE.Mesh(eg, new THREE.MeshLambertMaterial({ color: 0xffb02e })));
    });

    // --- Start / finish gantry ---------------------------------------------
    var start = pointAt(table, 0);
    var side0 = new THREE.Vector3(-start.tangent.z, 0, start.tangent.x).normalize();
    var gantry = new THREE.Group();
    var postGeo = new THREE.BoxGeometry(0.7, 7.5, 0.7);
    var postMat = new THREE.MeshLambertMaterial({ color: 0x22242e });
    [-1, 1].forEach(function (sgn) {
      var post = new THREE.Mesh(postGeo, postMat);
      post.position.copy(start.point).addScaledVector(side0, sgn * (hw + 0.8));
      post.position.y = start.point.y + 3.75;
      gantry.add(post);
    });
    var banner = new THREE.Mesh(
      new THREE.PlaneGeometry((hw + 1.6) * 2, 1.7),
      new THREE.MeshBasicMaterial({ map: checkerTexture(THREE), side: THREE.DoubleSide })
    );
    banner.position.set(start.point.x, start.point.y + 6.6, start.point.z);
    banner.lookAt(start.point.clone().add(start.tangent).add(new THREE.Vector3(0, 6.6, 0)));
    gantry.add(banner);
    var titleBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 2.75),
      new THREE.MeshBasicMaterial({ map: textTexture(THREE, 'SUMMIT PASS', 'FINISH  •  3 LAPS', '#14161f', '#ffb02e'), side: THREE.DoubleSide })
    );
    titleBoard.position.set(start.point.x, start.point.y + 9.2, start.point.z);
    // Face the oncoming cars (approach side), so the text reads correctly.
    titleBoard.lookAt(start.point.clone().sub(start.tangent).add(new THREE.Vector3(0, 9.2, 0)));
    gantry.add(titleBoard);
    group.add(gantry);

    // --- Hairpin chevron + brake boards ------------------------------------
    HAIRPINS.forEach(function (hp, hi) {
      var at = pointAt(table, hp.u);
      var sd = new THREE.Vector3(-at.tangent.z, 0, at.tangent.x).normalize();
      var chevron = new THREE.Mesh(
        new THREE.PlaneGeometry(4.4, 1.5),
        new THREE.MeshBasicMaterial({ map: textTexture(THREE, '« « «', hp.name, '#d21f2b', '#ffffff'), side: THREE.DoubleSide })
      );
      chevron.position.copy(at.point).addScaledVector(sd, hw + 2.2);
      chevron.position.y = at.point.y + 1.6;
      chevron.lookAt(at.point.clone().sub(at.tangent).add(new THREE.Vector3(0, 1.6, 0)));
      group.add(chevron);
      // Brake boards 3-2-1 on the approach, 40/25/12 m before the turn.
      [40, 25, 12].forEach(function (metres, bi) {
        var bu = hp.u - metres / table.length;
        var bat = pointAt(table, bu);
        var bsd = new THREE.Vector3(-bat.tangent.z, 0, bat.tangent.x).normalize();
        var board = new THREE.Mesh(
          new THREE.PlaneGeometry(1.5, 1.5),
          new THREE.MeshBasicMaterial({ map: textTexture(THREE, String(3 - bi), '', '#f5f0e1', '#14161f'), side: THREE.DoubleSide })
        );
        board.position.copy(bat.point).addScaledVector(bsd, -(hw + 1.6));
        board.position.y = bat.point.y + 1.4;
        board.lookAt(bat.point.clone().sub(bat.tangent).add(new THREE.Vector3(0, 1.4, 0)));
        group.add(board);
      });
    });

    // --- Valley floor (big low-poly ground disc) ---------------------------
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(420, 24),
      new THREE.MeshLambertMaterial({ color: 0x6d7a52 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -2;
    group.add(ground);

    // --- Mountain cones ringing the pass -----------------------------------
    var mountainMat = new THREE.MeshLambertMaterial({ color: 0x8a7f78, flatShading: true });
    var mountainMat2 = new THREE.MeshLambertMaterial({ color: 0x5d564f, flatShading: true });
    for (var mi = 0; mi < 14; mi++) {
      var ang = (mi / 14) * Math.PI * 2 + rng() * 0.3;
      var rad = 260 + rng() * 130;
      var hgt = 90 + rng() * 110;
      var baseR = 55 + rng() * 45;
      var cone = new THREE.Mesh(new THREE.ConeGeometry(baseR, hgt, 5), mi % 2 ? mountainMat : mountainMat2);
      cone.position.set(Math.cos(ang) * rad, hgt / 2 - 4, Math.sin(ang) * rad);
      cone.rotation.y = rng() * Math.PI;
      group.add(cone);
      // Snow cap: radius matched to the cone's radius at that height so it
      // sits ON the peak instead of floating above it.
      var cap = new THREE.Mesh(
        new THREE.ConeGeometry(baseR * 0.22, hgt * 0.2, 5),
        new THREE.MeshLambertMaterial({ color: 0xf2ede2, flatShading: true })
      );
      cap.position.set(cone.position.x, hgt - 4 - hgt * 0.1 + 0.5, cone.position.z);
      cap.rotation.y = cone.rotation.y;
      group.add(cap);
    }

    // --- Pine trees (instanced, seeded, kept off the road) -----------------
    var treeCount = 150;
    var trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 1.6, 5);
    var coneGeo = new THREE.ConeGeometry(1.7, 4.6, 6);
    var trunkMesh = new THREE.InstancedMesh(trunkGeo, new THREE.MeshLambertMaterial({ color: 0x5a3d24 }), treeCount);
    var pineMesh = new THREE.InstancedMesh(coneGeo, new THREE.MeshLambertMaterial({ color: 0x2e7d46, flatShading: true }), treeCount);
    var placed = 0;
    var guard = 0;
    var dummy = new THREE.Object3D();
    while (placed < treeCount && guard++ < 4000) {
      var tx = (rng() - 0.5) * 340;
      var tz = (rng() - 0.5) * 300;
      // Keep off the road: nearest sample must be > 13 m away.
      var near = false;
      for (var k = 0; k < table.samples.length; k += 12) {
        var sp = table.samples[k].point;
        var dx = sp.x - tx, dz = sp.z - tz;
        if (dx * dx + dz * dz < 169) { near = true; break; }
      }
      if (near) continue;
      var ty = -1 + rng() * 30;
      var sc = 0.8 + rng() * 1.1;
      dummy.position.set(tx, ty + 0.8 * sc, tz);
      dummy.scale.setScalar(sc);
      dummy.rotation.y = rng() * Math.PI * 2;
      dummy.updateMatrix();
      trunkMesh.setMatrixAt(placed, dummy.matrix);
      dummy.position.y = ty + (0.8 + 2.2) * sc;
      dummy.updateMatrix();
      pineMesh.setMatrixAt(placed, dummy.matrix);
      placed++;
    }
    trunkMesh.count = placed;
    pineMesh.count = placed;
    group.add(trunkMesh);
    group.add(pineMesh);

    // --- Valley fog is scene-level (render.js), this is the roadside rock --
    var rockMat = new THREE.MeshLambertMaterial({ color: 0x7d746c, flatShading: true });
    for (var ri = 0; ri < 18; ri++) {
      var rat = pointAt(table, rng());
      var rsd = new THREE.Vector3(-rat.tangent.z, 0, rat.tangent.x).normalize();
      var rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + rng() * 2.2, 0), rockMat);
      rock.position.copy(rat.point).addScaledVector(rsd, (rng() > 0.5 ? 1 : -1) * (hw + 2.5 + rng() * 3.5));
      rock.position.y = rat.point.y - 0.2;
      rock.rotation.set(rng() * 3, rng() * 3, rng() * 3);
      group.add(rock);
    }

    scene.add(group);
    return { curve: curve, table: table, length: table.length, group: group, hairpins: HAIRPINS };
  }

  global.SUMMIT_TRACK = {
    buildTrack: buildTrack,
    pointAt: pointAt,
    mulberry32: mulberry32,
    CONTROL_POINTS: CONTROL_POINTS,
    HAIRPINS: HAIRPINS
  };
})(typeof window !== 'undefined' ? window : globalThis);
