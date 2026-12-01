// input.js — keyboard + mouse state, translated into game intents.
export function createInput(canvas) {
  const input = {
    left: false, right: false, up: false, down: false,
    mouseX: 0, mouseY: 0, mouseWorldX: 0, mouseWorldY: 0,
    clicked: false, // consumed by the player update each frame
    eatPressed: false,
    sleepPressed: false,
    craftKey: null,
    anyKey: false,
  };

  const keymap = {
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
  };

  window.addEventListener('keydown', (e) => {
    input.anyKey = true;
    if (keymap[e.code] !== undefined) {
      input[keymap[e.code]] = true;
      e.preventDefault();
    } else if (e.code === 'KeyE' || e.code === 'Digit5') {
      input.eatPressed = true;
    } else if (e.code === 'Digit6') {
      input.sleepPressed = true;
    } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
      input.craftKey = e.code.slice(-1);
    }
  });
  window.addEventListener('keyup', (e) => {
    if (keymap[e.code] !== undefined) input[keymap[e.code]] = false;
  });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = (e.clientX - rect.left) * (canvas.width / rect.width);
    input.mouseY = (e.clientY - rect.top) * (canvas.height / rect.height);
    input.clicked = true;
    input.anyKey = true;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return input;
}
