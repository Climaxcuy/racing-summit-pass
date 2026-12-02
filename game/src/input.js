// Summit Pass — input: keyboard (arrows / WASD) plus mouse for the menus.
// Keeps one plain object of held keys; the game loop reads it every frame.

export function createInput() {
  const keys = {};
  const state = {
    keys,
    up: false,
    down: false,
    left: false,
    right: false,
    handbrake: false,
    anyKey: false,
  };

  function refresh() {
    state.up = !!(keys.ArrowUp || keys.KeyW);
    state.down = !!(keys.ArrowDown || keys.KeyS);
    state.left = !!(keys.ArrowLeft || keys.KeyA);
    state.right = !!(keys.ArrowRight || keys.KeyD);
    state.handbrake = !!keys.Space;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    keys[event.code] = true;
    state.anyKey = true;
    refresh();
  }

  function onKeyUp(event) {
    keys[event.code] = false;
    refresh();
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);

  // Mouse: clicking the canvas (or the start banner) starts the run, and
  // clicking the results panel restarts it. The handler is registered by
  // main.js through this hook so input stays the only file touching events.
  state.onClick = null;
  window.addEventListener('pointerdown', (event) => {
    if (state.onClick) state.onClick(event);
  });

  return state;
}
