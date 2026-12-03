// input.js — Keyboard + mouse steering. One job: turn keys and drags
// into {throttle, brake, steer, handbrake} for physics.js.
(function () {
  'use strict';
  var Summit = window.Summit;

  Summit.Input = function () {
    this.keys = {};
    this.steer = 0;        // -1..1 from keys
    this.dragSteer = 0;    // -1..1 from mouse drag
    this.throttle = false;
    this.brake = false;
    this.handbrake = false;
    var self = this;
    window.addEventListener('keydown', function (e) {
      self.keys[e.code] = true;
      if (e.code === 'Space') e.preventDefault();
      self.recompute();
    });
    window.addEventListener('keyup', function (e) {
      self.keys[e.code] = false;
      self.recompute();
    });
    var dragging = false, lastX = 0;
    window.addEventListener('mousedown', function (e) { dragging = true; lastX = e.clientX; });
    window.addEventListener('mouseup', function () { dragging = false; self.dragSteer = 0; });
    window.addEventListener('mousemove', function (e) {
      if (!dragging) return;
      self.dragSteer = Summit.clamp(self.dragSteer + (e.clientX - lastX) * 0.006, -1, 1);
      lastX = e.clientX;
    });
    window.addEventListener('blur', function () {
      self.keys = {}; self.recompute();
    });
  };

  Summit.Input.prototype.recompute = function () {
    var k = this.keys;
    var left = k.ArrowLeft || k.KeyA, right = k.ArrowRight || k.KeyD;
    this.steer = (right ? 1 : 0) - (left ? 1 : 0);
    this.throttle = !!(k.ArrowUp || k.KeyW);
    this.brake = !!(k.ArrowDown || k.KeyS);
    this.handbrake = !!k.Space;
    this.anyKey = this.throttle || this.brake || this.handbrake || left || right;
  };

  Summit.Input.prototype.steerValue = function () {
    if (this.dragSteer !== 0) return this.dragSteer;
    return this.steer;
  };
})();
