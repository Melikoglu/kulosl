import './styles.css';
import { MapCamera } from './camera.js';

const viewport = document.querySelector('#mapViewport');
const image = document.querySelector('#mapImage');
const zoomIn = document.querySelector('#zoomIn');
const zoomOut = document.querySelector('#zoomOut');
const fitMap = document.querySelector('#fitMap');
const paletteToggle = document.querySelector('#paletteToggle');
const chatToggle = document.querySelector('#chatToggle');
const palettePanel = document.querySelector('#palettePanel');
const chatPanel = document.querySelector('#chatPanel');
const chatClose = document.querySelector('#chatClose');
const colorButtons = [...document.querySelectorAll('.color-option')];
const selectedColor = document.querySelector('#selectedColor');
const announcement = document.querySelector('#colorAnnouncement');

const camera = new MapCamera(viewport.clientWidth, viewport.clientHeight);
const pointers = new Map();
let gesture = null;
let animation = 0;
let openPanel = null;

function render() {
  image.style.transform = `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`;
  image.classList.add('is-ready');
  zoomIn.disabled = camera.scale >= camera.maxScale * 0.9999;
  zoomOut.disabled = camera.scale <= camera.minScale * 1.0001;
}

function stopAnimation() {
  cancelAnimationFrame(animation);
  animation = 0;
}

function eventPoint(event) {
  const rect = viewport.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function pinchMetrics() {
  const [first, second] = [...pointers.values()];
  return {
    x: (first.x + second.x) / 2,
    y: (first.y + second.y) / 2,
    distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
  };
}

function startGesture() {
  if (pointers.size >= 2) {
    const metrics = pinchMetrics();
    gesture = {
      type: 'pinch',
      distance: metrics.distance,
      scale: camera.scale,
      anchor: camera.toWorld(metrics.x, metrics.y),
    };
  } else if (pointers.size === 1) {
    const point = [...pointers.values()][0];
    gesture = { type: 'pan', point, x: camera.x, y: camera.y };
  } else {
    gesture = null;
  }
  viewport.classList.toggle('is-dragging', pointers.size > 0);
}

function zoomAnimated(factor, x = camera.width / 2, y = camera.height / 2) {
  stopAnimation();
  const startScale = camera.scale;
  const target = Math.min(camera.maxScale, Math.max(camera.minScale, startScale * factor));
  const anchor = camera.toWorld(x, y);
  const started = performance.now();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = reducedMotion ? 0 : 140;

  function frame(now) {
    const progress = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
    const eased = 1 - (1 - progress) ** 3;
    camera.scale = startScale * (target / startScale) ** eased;
    camera.x = x - anchor.x * camera.scale;
    camera.y = y - anchor.y * camera.scale;
    if (progress === 1) camera.constrain();
    render();
    if (progress < 1) animation = requestAnimationFrame(frame);
    else animation = 0;
  }
  animation = requestAnimationFrame(frame);
}

viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  stopAnimation();
  const point = eventPoint(event);
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? camera.height : 1);
  const factor = Math.exp(-Math.max(-240, Math.min(240, pixels)) * 0.003);
  camera.zoomTo(camera.scale * factor, point.x, point.y);
  camera.constrain();
  render();
}, { passive: false });

viewport.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  stopAnimation();
  pointers.set(event.pointerId, eventPoint(event));
  viewport.setPointerCapture(event.pointerId);
  startGesture();
});

viewport.addEventListener('pointermove', (event) => {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, eventPoint(event));
  if (gesture?.type === 'pinch' && pointers.size >= 2) {
    const metrics = pinchMetrics();
    camera.scale = Math.min(camera.maxScale, Math.max(camera.minScale,
      gesture.scale * metrics.distance / gesture.distance));
    camera.x = metrics.x - gesture.anchor.x * camera.scale;
    camera.y = metrics.y - gesture.anchor.y * camera.scale;
  } else if (gesture?.type === 'pan') {
    const point = pointers.get(event.pointerId);
    camera.x = gesture.x + point.x - gesture.point.x;
    camera.y = gesture.y + point.y - gesture.point.y;
  }
  render();
});

function releasePointer(event) {
  if (!pointers.has(event.pointerId)) return;
  pointers.delete(event.pointerId);
  if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  if (!pointers.size) camera.constrain();
  startGesture();
  render();
}

viewport.addEventListener('pointerup', releasePointer);
viewport.addEventListener('pointercancel', releasePointer);
viewport.addEventListener('lostpointercapture', releasePointer);
viewport.addEventListener('dblclick', (event) => {
  event.preventDefault();
  const point = eventPoint(event);
  zoomAnimated(2, point.x, point.y);
});

zoomIn.addEventListener('click', () => zoomAnimated(1.6));
zoomOut.addEventListener('click', () => zoomAnimated(1 / 1.6));
fitMap.addEventListener('click', () => {
  stopAnimation();
  camera.fit();
  render();
});

function setPanel(panel) {
  openPanel = panel;
  palettePanel.hidden = panel !== 'palette';
  chatPanel.hidden = panel !== 'chat';
  paletteToggle.setAttribute('aria-expanded', String(panel === 'palette'));
  chatToggle.setAttribute('aria-expanded', String(panel === 'chat'));
  paletteToggle.setAttribute('aria-label', panel === 'palette' ? 'Renk paletini kapat' : 'Renk paletini aç');
  chatToggle.setAttribute('aria-label', panel === 'chat' ? 'Sohbeti kapat' : 'Sohbeti aç');
}

paletteToggle.addEventListener('click', () => setPanel(openPanel === 'palette' ? null : 'palette'));
chatToggle.addEventListener('click', () => setPanel(openPanel === 'chat' ? null : 'chat'));
chatClose.addEventListener('click', () => {
  setPanel(null);
  chatToggle.focus();
});

colorButtons.forEach((button) => {
  button.addEventListener('click', () => {
    colorButtons.forEach((option) => {
      const selected = option === button;
      option.classList.toggle('is-selected', selected);
      option.setAttribute('aria-pressed', String(selected));
    });
    const name = button.getAttribute('aria-label');
    selectedColor.style.backgroundColor = button.dataset.color;
    paletteToggle.title = `Renk paleti · ${name}`;
    announcement.textContent = `${name} seçildi.`;
  });
});

// Clicking map/zoom controls closes panels without blocking the map gesture.
document.addEventListener('pointerdown', (event) => {
  if (!(event.target instanceof Element)) return;
  if (!event.target.closest('.map-actions, .palette-panel, .chat-panel')) setPanel(null);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const trigger = openPanel === 'palette' ? paletteToggle : openPanel === 'chat' ? chatToggle : null;
    setPanel(null);
    trigger?.focus();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable="true"]')) return;
  const key = event.key.toLowerCase();
  if (['+', '=', 'e', '-', '_', 'q', '0', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(key)) {
    event.preventDefault();
    if (['+', '=', 'e'].includes(key)) zoomAnimated(1.6);
    else if (['-', '_', 'q'].includes(key)) zoomAnimated(1 / 1.6);
    else {
      stopAnimation();
      if (key === '0') camera.fit();
      else if (['arrowleft', 'a'].includes(key)) camera.pan(80, 0);
      else if (['arrowright', 'd'].includes(key)) camera.pan(-80, 0);
      else if (['arrowup', 'w'].includes(key)) camera.pan(0, 80);
      else camera.pan(0, -80);
      camera.constrain();
      render();
    }
  }
});

new ResizeObserver(() => {
  stopAnimation();
  camera.resize(viewport.clientWidth, viewport.clientHeight);
  startGesture();
  render();
}).observe(viewport);

render();
