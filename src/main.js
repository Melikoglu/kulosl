import './styles.css';

const viewport = document.querySelector('#mapViewport');
const image = document.querySelector('#mapImage');

let scale = 1;
let offsetX = 0;
let offsetY = 0;
let pointerId = null;
let startX = 0;
let startY = 0;
let startOffsetX = 0;
let startOffsetY = 0;

const MIN_SCALE = 1;
const MAX_SCALE = 4;

function render() {
  image.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;
}

function reset() {
  scale = 1;
  offsetX = 0;
  offsetY = 0;
  render();
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function zoomAt(clientX, clientY, direction) {
  const rect = viewport.getBoundingClientRect();
  const nextScale = clamp(scale * (direction > 0 ? 1.14 : 0.88), MIN_SCALE, MAX_SCALE);

  if (nextScale === scale) return;

  const x = clientX - rect.left - rect.width / 2;
  const y = clientY - rect.top - rect.height / 2;
  const ratio = nextScale / scale;

  offsetX = x - (x - offsetX) * ratio;
  offsetY = y - (y - offsetY) * ratio;
  scale = nextScale;

  if (scale === MIN_SCALE) {
    offsetX = 0;
    offsetY = 0;
  }

  render();
}

viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  zoomAt(event.clientX, event.clientY, event.deltaY < 0 ? 1 : -1);
}, { passive: false });

viewport.addEventListener('pointerdown', (event) => {
  pointerId = event.pointerId;
  startX = event.clientX;
  startY = event.clientY;
  startOffsetX = offsetX;
  startOffsetY = offsetY;
  viewport.classList.add('is-dragging');
  viewport.setPointerCapture(pointerId);
});

viewport.addEventListener('pointermove', (event) => {
  if (event.pointerId !== pointerId || scale === MIN_SCALE) return;
  offsetX = startOffsetX + event.clientX - startX;
  offsetY = startOffsetY + event.clientY - startY;
  render();
});

function releasePointer(event) {
  if (event.pointerId !== pointerId) return;
  pointerId = null;
  viewport.classList.remove('is-dragging');
  if (viewport.hasPointerCapture(event.pointerId)) {
    viewport.releasePointerCapture(event.pointerId);
  }
}

viewport.addEventListener('pointerup', releasePointer);
viewport.addEventListener('pointercancel', releasePointer);
viewport.addEventListener('dblclick', reset);

image.addEventListener('load', render);
window.addEventListener('resize', () => {
  if (scale === MIN_SCALE) render();
});
