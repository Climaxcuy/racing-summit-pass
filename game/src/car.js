// car.js — Summit Pass cars: player coupe + translucent ghost.
// One job: build a low-poly car mesh and hold its track state (u, lateral,
// speed). No input, no rendering setup, no HUD.
(function (global) {
  'use strict';

  var CFG = global.SUMMIT_CONFIG;

  function buildCarMesh(THREE, opts) {
    var color = opts.color;
    var ghost = !!opts.ghost;
    var group = new THREE.Group();
    group.name = opts.name || 'car';

    function mat(c, extra) {
      var m = new THREE.MeshLambertMaterial({ color: c });
      if (ghost) { m.transparent = true; m.opacity = 0.45; }
      if (extra) { for (var k in extra) m[k] = extra[k]; }
      return m;
    }

    // Body: low wedge + cabin + spoiler, all boxes (low-poly, readable).
    var body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 4.3), mat(color));
    body.position.y = 0.55;
    group.add(body);
    var nose = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.34, 0.9), mat(color));
    nose.position.set(0, 0.42, 2.4);
    group.add(nose);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.5, 2.0), mat(0x1c2733));
    cabin.position.set(0, 1.05, -0.25);
    group.add(cabin);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 1.9), mat(color));
    roof.position.set(0, 1.32, -0.25);
    group.add(roof);
    var spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.09, 0.45), mat(0x14161f));
    spoiler.position.set(0, 1.12, -2.05);
    group.add(spoiler);
    [-0.6, 0.6].forEach(function (x) {
      var strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.35, 0.09), mat(0x14161f));
      strut.position.set(x, 0.92, -2.05);
      group.add(strut);
    });
    // Headlights + taillights (emissive-look bright boxes).
    [-0.62, 0.62].forEach(function (x) {
      var hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), mat(0xfff2b0, { emissive: 0xffe9a0 }));
      hl.position.set(x, 0.55, 2.86);
      group.add(hl);
      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), mat(0xff2a2a, { emissive: 0xaa0000 }));
      tl.position.set(x, 0.62, -2.16);
      group.add(tl);
    });
    // Wheels: dark cylinders, spun by speed in main.js.
    var wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 10);
    var wheelMat = mat(0x14161f);
    var wheels = [];
    [[-0.85, 1.45], [0.85, 1.45], [-0.85, -1.45], [0.85, -1.45]].forEach(function (p) {
      var w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(p[0], 0.38, p[1]);
      group.add(w);
      wheels.push(w);
    });
    // Number plate / name tag on the roof for silhouette distinction.
    if (!ghost) {
      var plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.02, 0.5), mat(0xf5f0e1));
      plate.position.set(0, 1.39, -0.25);
      group.add(plate);
    }
    group.userData.wheels = wheels;
    return group;
  }

  // Car state on the track: u along the loop, lateral offset, speed (m/s).
  function makeCarState(u, lateral, speedMs) {
    return { u: u, lateral: lateral || 0, speedMs: speedMs || 0, lap: 1, sector: 1, finished: false };
  }

  // Place a car mesh on the track at state.u / state.lateral, facing tangent.
  function placeCarOnTrack(track, mesh, state, extraYaw) {
    var at = global.SUMMIT_TRACK.pointAt(track.table, state.u);
    var side = new globalThis.THREE.Vector3(-at.tangent.z, 0, at.tangent.x).normalize();
    var pos = at.point.clone().addScaledVector(side, state.lateral);
    pos.y = at.point.y + 0.1;
    mesh.position.copy(pos);
    var yaw = Math.atan2(at.tangent.x, at.tangent.z) + (extraYaw || 0);
    mesh.rotation.set(0, yaw, 0);
    return at;
  }

  // Target speed (m/s) from road curvature ahead: slow for hairpins, fast on
  // straights. This is the autopilot / ghost pace model AND the brake cue.
  function targetSpeedMs(track, u, topMs) {
    var ahead = global.SUMMIT_TRACK.pointAt(track.table, u + 0.012);
    var turn = ahead.turn;
    // turn ~ angle between consecutive samples; sharp hairpin ~0.06+.
    var cap = topMs;
    if (turn > 0.045) cap = Math.min(cap, 26);      // ~94 km/h hairpin
    else if (turn > 0.03) cap = Math.min(cap, 38);  // ~137 km/h medium
    else if (turn > 0.018) cap = Math.min(cap, 48); // ~173 km/h sweeper
    return cap;
  }

  // Distance (metres) to the next hairpin, and whether braking is due now.
  function nextHairpin(track, u) {
    var best = null;
    global.SUMMIT_TRACK.HAIRPINS.forEach(function (hp) {
      var du = hp.u - u;
      if (du < 0) du += 1;
      var metres = du * track.length;
      if (!best || metres < best.metres) best = { name: hp.name, metres: metres, u: hp.u };
    });
    return best;
  }

  global.SUMMIT_CAR = {
    buildCarMesh: buildCarMesh,
    makeCarState: makeCarState,
    placeCarOnTrack: placeCarOnTrack,
    targetSpeedMs: targetSpeedMs,
    nextHairpin: nextHairpin
  };
})(typeof window !== 'undefined' ? window : globalThis);
