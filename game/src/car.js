// Summit Pass — car: the red mountain coupe and its ghost.
// Builds both meshes from plain boxes and cylinders so the silhouette reads
// at 300px: low wide body, dark cabin, rear spoiler, four visible wheels.

export function buildCoupe(THREE, options = {}) {
  const bodyColour = options.colour ?? 0xc22424;
  const ghost = options.ghost ?? false;
  const mat = (colour, extra = {}) =>
    new THREE.MeshLambertMaterial({ color: colour, transparent: ghost, opacity: ghost ? 0.55 : 1, ...extra });
  const car = new THREE.Group();
  const bodyMat = mat(bodyColour);
  const darkMat = mat(0x14181f);
  const glassMat = mat(0x9fc4e8, { emissive: ghost ? 0x223344 : 0x0a141f });

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.55, 4.2), bodyMat);
  body.position.y = 0.55;
  car.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.35, 0.9), bodyMat);
  nose.position.set(0, 0.45, 2.3);
  car.add(nose);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.9), glassMat);
  cabin.position.set(0, 1.05, -0.3);
  car.add(cabin);
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 0.4), darkMat);
  spoiler.position.set(0, 1.05, -2.0);
  car.add(spoiler);
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.35, 0.08), darkMat);
    strut.position.set(side * 0.7, 0.85, -2.0);
    car.add(strut);
  }
  // Headlights and tail lights so the car reads front-to-back.
  const lightMat = mat(0xfff2b0, { emissive: ghost ? 0x000000 : 0x554400 });
  for (const side of [-1, 1]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 0.05), lightMat);
    head.position.set(side * 0.6, 0.55, 2.76);
    car.add(head);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.05), mat(0xff2a2a, { emissive: 0x550000 }));
    tail.position.set(side * 0.6, 0.6, -2.11);
    car.add(tail);
  }
  // Wheels.
  const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const [x, z] of [[-0.85, 1.35], [0.85, 1.35], [-0.85, -1.35], [0.85, -1.35]]) {
    const wheel = new THREE.Mesh(wheelGeo, darkMat);
    wheel.position.set(x, 0.36, z);
    car.add(wheel);
    wheels.push(wheel);
  }
  car.userData.wheels = wheels;
  return car;
}

// Place a car mesh on the road at a distance along the spline, with a
// lateral offset and a heading that blends the road tangent with the
// driver's steering angle. Returns nothing; mutates the mesh.
export function placeCarOnRoad(track, car, distance, lateral, steerAngle) {
  const p = track.pointAt(distance);
  const tan = track.tangentAt(distance);
  const side = track.sideAt(distance);
  car.position.set(p.x + side.x * lateral, p.y + 0.08, p.z + side.z * lateral);
  const yaw = Math.atan2(tan.x, tan.z) + steerAngle;
  car.rotation.set(0, yaw, 0);
  // Lean into corners a touch, and squat under braking (set by caller via userData).
  car.rotation.z = -(car.userData.lean ?? 0) * 0.06;
}
