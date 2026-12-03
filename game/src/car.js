// car.js — Low-poly mountain coupe. One job: build a readable race car
// (body, cabin, spoiler, wheels, lights) and pose it on the track.
(function () {
  'use strict';
  var Summit = window.Summit;

  function buildCarMesh(color, ghost) {
    var g = new THREE.Group();
    var paint = new THREE.MeshLambertMaterial({
      color: color, transparent: !!ghost, opacity: ghost ? 0.62 : 1
    });
    var dark = new THREE.MeshLambertMaterial({
      color: 0x14141a, transparent: !!ghost, opacity: ghost ? 0.62 : 1
    });
    var body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.55, 4.4), paint);
    body.position.y = 0.55; g.add(body);
    var nose = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.4, 0.9), paint);
    nose.position.set(0, 0.45, 2.4); g.add(nose);
    var cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.5, 2.0), dark);
    cabin.position.set(0, 1.05, -0.3); g.add(cabin);
    var roof = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 1.9), paint);
    roof.position.set(0, 1.32, -0.3); g.add(roof);
    var spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.1, 0.45), dark);
    spoiler.position.set(0, 1.05, -2.25); g.add(spoiler);
    [-0.75, 0.75].forEach(function (x) {
      var strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), dark);
      strut.position.set(x, 0.85, -2.25); g.add(strut);
    });
    var stripe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 4.42),
      new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: !!ghost, opacity: ghost ? 0.5 : 0.9 }));
    stripe.position.y = 0.84; g.add(stripe);
    var wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 12);
    var wheelMat = new THREE.MeshLambertMaterial({ color: 0x0c0c10 });
    var wheels = [];
    [[-0.95, 1.45], [0.95, 1.45], [-0.95, -1.45], [0.95, -1.45]].forEach(function (p) {
      var w = new THREE.Mesh(wheelGeo, wheelMat);
      w.rotation.z = Math.PI / 2;
      w.position.set(p[0], 0.38, p[1]);
      g.add(w); wheels.push(w);
    });
    var lightMat = new THREE.MeshBasicMaterial({ color: 0xfff2b0 });
    [-0.6, 0.6].forEach(function (x) {
      var h = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 0.1), lightMat);
      h.position.set(x, 0.55, 2.86); g.add(h);
    });
    var tailMat = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
    [-0.6, 0.6].forEach(function (x) {
      var t = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.1), tailMat);
      t.position.set(x, 0.6, -2.21); g.add(t);
    });
    g.userData.wheels = wheels;
    return g;
  }

  // A car placed on the track: progress s, lateral offset, speed.
  Summit.Car = function (scene, color, ghost) {
    this.mesh = buildCarMesh(color, ghost);
    scene.add(this.mesh);
    this.wheels = this.mesh.userData.wheels;
  };

  Summit.Car.prototype.pose = function (track, s, lateral, speed, steer, drift) {
    var p = track.pointAt(s);
    var tan = track.tangentAt(s);
    var side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    var pos = p.clone().addScaledVector(side, lateral);
    pos.y += 0.05;
    this.mesh.position.copy(pos);
    var yaw = Math.atan2(tan.x, tan.z) + (steer || 0);
    var lean = Summit.clamp(-(steer || 0) * 2.2, -0.22, 0.22) + (drift ? 0.18 : 0);
    this.mesh.rotation.set(0, yaw, lean, 'YXZ');
    this.mesh.rotation.x = Summit.clamp(-tan.y * 0.6, -0.12, 0.12);
    var spin = (speed || 0) * 0.016;
    this.wheels.forEach(function (w) { w.rotation.x += spin; });
  };
})();
