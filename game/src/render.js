// render.js — Summit Pass renderer: scene, sunset sky, fog, chase camera.
// One job: three.js setup + camera. No gameplay, no HUD.
(function (global) {
  'use strict';

  var CFG = global.SUMMIT_CONFIG;

  function skyTexture(THREE) {
    var c = document.createElement('canvas');
    c.width = 4; c.height = 512;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 512);
    grad.addColorStop(0.0, CFG.palette.skyTop);
    grad.addColorStop(0.45, '#7a5a8e');
    grad.addColorStop(0.72, CFG.palette.skyMid);
    grad.addColorStop(1.0, CFG.palette.skyLow);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 512);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function makeRenderer(THREE, canvas) {
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(1280, 720);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    var scene = new THREE.Scene();
    scene.background = skyTexture(THREE);
    scene.fog = new THREE.Fog(0xe08a52, 55, 320);

    // Low sun, warm key light + cool sky fill (long afternoon shadows).
    var sun = new THREE.DirectionalLight(0xffd9a0, 2.4);
    sun.position.set(-120, 140, 60);
    scene.add(sun);
    var hemi = new THREE.HemisphereLight(0x8a7ec0, 0x4a5a3a, 1.15);
    scene.add(hemi);

    var camera = new THREE.PerspectiveCamera(72, 1280 / 720, 0.1, 1200);
    return { renderer: renderer, scene: scene, camera: camera };
  }

  // Chase camera: behind the car, above it, looking slightly ahead; FOV
  // widens with speed so velocity is visible in the frame.
  function updateChaseCamera(THREE, camera, track, carMesh, state, speedKmh, dt, smooth) {
    var at = global.SUMMIT_TRACK.pointAt(track.table, state.u);
    var back = at.tangent.clone().multiplyScalar(-1);
    var side = new THREE.Vector3(-at.tangent.z, 0, at.tangent.x).normalize();
    var eye = at.point.clone()
      .addScaledVector(side, state.lateral * 0.85)
      .addScaledVector(back, 9.8)
      .add(new THREE.Vector3(0, 4.0, 0));
    var look = at.point.clone()
      .addScaledVector(side, state.lateral * 0.5)
      .addScaledVector(at.tangent, 16)
      .add(new THREE.Vector3(0, 1.2, 0));
    var k = Math.min(1, dt * 6);
    camera.position.lerp(eye, k);
    smooth.look.lerp(look, k);
    camera.lookAt(smooth.look);
    var targetFov = 70 + Math.min(14, speedKmh / 16);
    camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 3);
    camera.updateProjectionMatrix();
  }

  global.SUMMIT_RENDER = {
    makeRenderer: makeRenderer,
    updateChaseCamera: updateChaseCamera
  };
})(typeof window !== 'undefined' ? window : globalThis);
