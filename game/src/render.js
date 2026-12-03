// render.js — Three.js scene, chase camera and dust. One job: turn the
// physics state into a frame — camera, lights, FOV kick, dust puffs.
(function () {
  'use strict';
  var Summit = window.Summit;

  Summit.Render = function (container, track) {
    this.track = track;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x4a3560, 90, 950);
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 3000);

    var sun = new THREE.DirectionalLight(0xffd9a0, 1.6);
    sun.position.set(-300, 320, -500);
    this.scene.add(sun);
    this.scene.add(new THREE.AmbientLight(0x8a7ab8, 0.85));
    var fill = new THREE.DirectionalLight(0x6a6ad0, 0.4);
    fill.position.set(400, 200, 300);
    this.scene.add(fill);

    // Dust puffs behind the car: one Points cloud, recycled slots.
    // Soft round sprite so puffs read as dust, never as boxes.
    var DUST_N = 90;
    this.dustPos = new Float32Array(DUST_N * 3);
    this.dustLife = new Float32Array(DUST_N);
    var dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(this.dustPos, 3));
    var spriteCv = document.createElement('canvas');
    spriteCv.width = 64; spriteCv.height = 64;
    var sx = spriteCv.getContext('2d');
    var grad = sx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.6, 'rgba(255,255,255,0.35)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = grad; sx.fillRect(0, 0, 64, 64);
    var spriteTex = new THREE.CanvasTexture(spriteCv);
    this.dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
      color: 0xd8c8a8, size: 1.6, transparent: true, opacity: 0.4,
      sizeAttenuation: true, map: spriteTex, depthWrite: false
    }));
    this.dust.frustumCulled = false;
    this.scene.add(this.dust);
    this.dustCursor = 0;
    this.dustRand = Summit.rng(1234); // seeded: same puffs every shot

    var self = this;
    window.addEventListener('resize', function () {
      self.camera.aspect = window.innerWidth / window.innerHeight;
      self.camera.updateProjectionMatrix();
      self.renderer.setSize(window.innerWidth, window.innerHeight);
    });
  };

  Summit.Render.prototype.frame = function (phys, cars, dt) {
    var track = this.track;
    var p = track.pointAt(phys.s);
    var tan = track.tangentAt(phys.s);
    var side = new THREE.Vector3(-tan.z, 0, tan.x).normalize();

    // Pose every car.
    cars.player.pose(track, phys.s, phys.lateral, phys.speed, phys.steerVis, phys.drift);
    cars.ghost.pose(track, phys.ghostS, phys.ghostLat, phys.speed * 0.995, 0.1, false);
    cars.rivals[0].pose(track, phys.rivalS[0], phys.rivalLat[0], phys.speed * 0.97, 0.08, false);
    cars.rivals[1].pose(track, phys.rivalS[1], phys.rivalLat[1], phys.speed * 0.94, -0.06, false);

    // Chase camera: behind and above, looking down the road.
    var speedN = Summit.clamp(phys.speed / 52, 0, 1);
    var back = 10.5 + speedN * 2.5;
    var up = 4.1 + speedN * 0.7;
    var camPos = p.clone().addScaledVector(tan, -back).addScaledVector(side, -phys.lateral * 0.45);
    camPos.y += up;
    this.camera.position.lerp(camPos, 0.55);
    var look = p.clone().addScaledVector(tan, 14).addScaledVector(side, phys.lateral * 0.3);
    look.y += 1.2;
    this.camera.lookAt(look);
    var targetFov = 60 + speedN * 13;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * 0.08;
      this.camera.updateProjectionMatrix();
    }

    // Dust: spawn when fast or drifting, fade the rest.
    var dr = this.dustRand;
    if ((phys.speed > 26 || phys.drift) && dr() < 0.9) {
      for (var n = 0; n < 3; n++) {
        var i = this.dustCursor = (this.dustCursor + 1) % 90;
        var cp = track.pointAt(phys.s);
        // Behind the car, low over the asphalt — never around the cabin.
        var bx = cp.x - tan.x * (2.5 + dr() * 3) + (dr() - 0.5) * 2.5 + side.x * phys.lateral;
        var bz = cp.z - tan.z * (2.5 + dr() * 3) + (dr() - 0.5) * 2.5 + side.z * phys.lateral;
        this.dustPos[i * 3] = bx;
        this.dustPos[i * 3 + 1] = cp.y + 0.3 + dr() * 0.8;
        this.dustPos[i * 3 + 2] = bz;
        this.dustLife[i] = 1;
      }
    }
    for (var j = 0; j < 90; j++) {
      if (this.dustLife[j] > 0) {
        this.dustLife[j] -= dt * 1.4;
        this.dustPos[j * 3 + 1] += dt * 1.5;
        if (this.dustLife[j] <= 0) this.dustPos[j * 3 + 1] = -100;
      }
    }
    this.dust.geometry.attributes.position.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
  };
})();
