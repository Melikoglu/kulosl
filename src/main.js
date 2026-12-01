import './styles.css';
import { MAP_HEIGHT, MAP_WIDTH, MapCamera } from './camera.js';

const viewport = document.querySelector('#mapViewport');
const canvas = document.querySelector('#mapCanvas');
const context = canvas.getContext('2d', { alpha: false });
const source = document.querySelector('#mapSource');
const zoomIn = document.querySelector('#zoomIn');
const zoomOut = document.querySelector('#zoomOut');
const fitMap = document.querySelector('#fitMap');
const menuToggle = document.querySelector('#menuToggle');
const utilityMenu = document.querySelector('#utilityMenu');
const paletteToggle = document.querySelector('#paletteToggle');
const chatToggle = document.querySelector('#chatToggle');
const settingsToggle = document.querySelector('#settingsToggle');
const profileToggle = document.querySelector('#profileToggle');
const statsToggle = document.querySelector('#statsToggle');
const helpToggle = document.querySelector('#helpToggle');
const templateToggle = document.querySelector('#templateToggle');
const downloadToggle = document.querySelector('#downloadToggle');
const palettePanel = document.querySelector('#palettePanel');
const chatPanel = document.querySelector('#chatPanel');
const settingsPanel = document.querySelector('#settingsPanel');
const chatClose = document.querySelector('#chatClose');
const settingsClose = document.querySelector('#settingsClose');
const gridToggle = document.querySelector('#gridToggle');
const colorOptions = document.querySelector('#colorOptions');
const coordinateReadout = document.querySelector('#coordinateReadout');
const selectedColor = document.querySelector('#selectedColor');
const announcement = document.querySelector('#colorAnnouncement');

const camera = new MapCamera(viewport.clientWidth, viewport.clientHeight);
const pointers = new Map();
const placedPixels = new Map();
const placedBuckets = new Map();
// One placed pixel maps to one source-image pixel. This keeps painted cells aligned
// with the 6400 x 5473 map instead of introducing a second, coarser grid.
const CELL_SIZE = 1;
const PIXEL_STORAGE_KEY = 'mapcanvas:placed-pixels:v2';
const MAX_DPR = 1.5;
const PIXEL_BUCKET_SIZE = 64;
let gesture = null;
let animation = 0;
let drawFrame = 0;
let openPanel = null;
let pixelColor = '#ffffff';
let pixelRatio = 1;
let lastDown = null;
let moved = false;
let gridEnabled = false;
let colorButtons = [];

const PALETTE = [
  '#ffffff', '#6b432a', '#e9e9e9', '#f4e4a7', '#bdbdbd', '#fff477',
  '#8d8d8d', '#e3e300', '#4b4b4b', '#8be33e', '#000000', '#00c800',
  '#f2aaaa', '#708c31', '#f28bb7', '#006b29', '#f234ba', '#bfe9f8',
  '#ff5b5b', '#16c9d3', '#e40000', '#078ac8', '#c80000', '#1515df',
  '#ffac68', '#211b78', '#f0a400', '#c36ce0', '#a26b42', '#800080',
];

function buildPalette() {
  colorOptions.innerHTML = PALETTE.map((color, index) => `
    <button type="button" class="color-option${index === 0 ? ' is-selected' : ''}"
      style="--swatch: ${color}" data-color="${color}" aria-label="Renk ${index + 1}"
      aria-pressed="${index === 0}" title="Renk ${index + 1}"></button>
  `).join('');
  colorButtons = [...colorOptions.querySelectorAll('.color-option')];
}

function bucketKey(cellX, cellY) {
  return `${Math.floor(cellX / PIXEL_BUCKET_SIZE)}:${Math.floor(cellY / PIXEL_BUCKET_SIZE)}`;
}

function indexPlacedPixel(key) {
  const [cellX, cellY] = key.split(':').map(Number);
  const keyForBucket = bucketKey(cellX, cellY);
  let bucket = placedBuckets.get(keyForBucket);
  if (!bucket) {
    bucket = new Set();
    placedBuckets.set(keyForBucket, bucket);
  }
  bucket.add(key);
}

try {
  const storedPixels = JSON.parse(localStorage.getItem(PIXEL_STORAGE_KEY) || '{}');
  Object.entries(storedPixels).forEach(([key, color]) => {
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      placedPixels.set(key, color);
      indexPlacedPixel(key);
    }
  });
} catch {
  // Private browsing or blocked storage should not prevent the map from loading.
}

function draw() {
  drawFrame = 0;
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.fillStyle = '#cde4fa';
  context.fillRect(0, 0, camera.width, camera.height);

  const sourceX = Math.max(0, Math.floor(-camera.x / camera.scale) - 2);
  const sourceY = Math.max(0, Math.floor(-camera.y / camera.scale) - 2);
  const sourceRight = Math.min(MAP_WIDTH, Math.ceil((camera.width - camera.x) / camera.scale) + 2);
  const sourceBottom = Math.min(MAP_HEIGHT, Math.ceil((camera.height - camera.y) / camera.scale) + 2);
  const sourceWidth = Math.max(1, sourceRight - sourceX);
  const sourceHeight = Math.max(1, sourceBottom - sourceY);

  if (source.complete && source.naturalWidth) {
    context.imageSmoothingEnabled = camera.scale < 2;
    context.drawImage(
      source,
      sourceX, sourceY, sourceWidth, sourceHeight,
      camera.x + sourceX * camera.scale,
      camera.y + sourceY * camera.scale,
      sourceWidth * camera.scale,
      sourceHeight * camera.scale,
    );
  }

  const firstBucketX = Math.max(0, Math.floor(sourceX / PIXEL_BUCKET_SIZE));
  const firstBucketY = Math.max(0, Math.floor(sourceY / PIXEL_BUCKET_SIZE));
  const lastBucketX = Math.floor(Math.max(sourceX, sourceRight - 1) / PIXEL_BUCKET_SIZE);
  const lastBucketY = Math.floor(Math.max(sourceY, sourceBottom - 1) / PIXEL_BUCKET_SIZE);
  for (const [keyForBucket, bucket] of placedBuckets) {
    const [bucketX, bucketY] = keyForBucket.split(':').map(Number);
    if (bucketX < firstBucketX || bucketX > lastBucketX || bucketY < firstBucketY || bucketY > lastBucketY) continue;
    for (const key of bucket) {
      const color = placedPixels.get(key);
      const [cellX, cellY] = key.split(':').map(Number);
      const x = camera.x + cellX * CELL_SIZE * camera.scale;
      const y = camera.y + cellY * CELL_SIZE * camera.scale;
      const size = CELL_SIZE * camera.scale;
      if (x + size < 0 || y + size < 0 || x > camera.width || y > camera.height) continue;
      context.fillStyle = color;
      context.fillRect(Math.floor(x), Math.floor(y), Math.max(1, Math.ceil(size)), Math.max(1, Math.ceil(size)));
    }
  }

  if (gridEnabled && camera.scale >= 2) {
    const step = camera.scale >= 4 ? 1 : Math.ceil(4 / camera.scale);
    const firstX = Math.max(0, Math.ceil(sourceX / step) * step);
    const firstY = Math.max(0, Math.ceil(sourceY / step) * step);
    context.beginPath();
    context.strokeStyle = 'rgba(18, 31, 45, .22)';
    context.lineWidth = 1;
    for (let sourceGridX = firstX; sourceGridX <= sourceRight; sourceGridX += step) {
      const x = Math.round(camera.x + sourceGridX * camera.scale) + .5;
      context.moveTo(x, 0);
      context.lineTo(x, camera.height);
    }
    for (let sourceGridY = firstY; sourceGridY <= sourceBottom; sourceGridY += step) {
      const y = Math.round(camera.y + sourceGridY * camera.scale) + .5;
      context.moveTo(0, y);
      context.lineTo(camera.width, y);
    }
    context.stroke();
  }

  zoomIn.disabled = camera.scale >= camera.maxScale * 0.9999;
  zoomOut.disabled = camera.scale <= camera.minScale * 1.0001;
}

function render() {
  if (!drawFrame) drawFrame = requestAnimationFrame(draw);
}

function resizeCanvas() {
  pixelRatio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  canvas.width = Math.max(1, Math.round(viewport.clientWidth * pixelRatio));
  canvas.height = Math.max(1, Math.round(viewport.clientHeight * pixelRatio));
  canvas.style.width = `${viewport.clientWidth}px`;
  canvas.style.height = `${viewport.clientHeight}px`;
}

function stopAnimation() {
  cancelAnimationFrame(animation);
  animation = 0;
}

function eventPoint(event) {
  const rect = viewport.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}

function updateCoordinates(point) {
  const world = camera.toWorld(point.x, point.y);
  coordinateReadout.textContent = `(${Math.floor(world.x)}, ${Math.floor(world.y)})`;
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
    gesture = { type: 'pinch', distance: metrics.distance, scale: camera.scale, anchor: camera.toWorld(metrics.x, metrics.y) };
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
  const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 110;

  function frame(now) {
    const progress = duration === 0 ? 1 : Math.min(1, (now - started) / duration);
    const eased = 1 - (1 - progress) ** 3;
    camera.scale = startScale * (target / startScale) ** eased;
    camera.x = x - anchor.x * camera.scale;
    camera.y = y - anchor.y * camera.scale;
    if (drawFrame) {
      cancelAnimationFrame(drawFrame);
      drawFrame = 0;
    }
    draw();
    if (progress < 1) animation = requestAnimationFrame(frame);
    else animation = 0;
  }
  animation = requestAnimationFrame(frame);
}

viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  stopAnimation();
  const point = eventPoint(event);
  updateCoordinates(point);
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? camera.height : 1);
  camera.zoomTo(camera.scale * Math.exp(-Math.max(-240, Math.min(240, pixels)) * 0.003), point.x, point.y);
  render();
}, { passive: false });

viewport.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  stopAnimation();
  const point = eventPoint(event);
  pointers.set(event.pointerId, point);
  updateCoordinates(point);
  lastDown = { point, pointerId: event.pointerId };
  moved = false;
  viewport.setPointerCapture(event.pointerId);
  startGesture();
});

viewport.addEventListener('pointermove', (event) => {
  if (!pointers.has(event.pointerId)) return;
  const point = eventPoint(event);
  pointers.set(event.pointerId, point);
  updateCoordinates(point);
  if (lastDown && Math.hypot(point.x - lastDown.point.x, point.y - lastDown.point.y) > 5) moved = true;
  if (gesture?.type === 'pinch' && pointers.size >= 2) {
    const metrics = pinchMetrics();
    camera.scale = Math.min(camera.maxScale, Math.max(camera.minScale, gesture.scale * metrics.distance / gesture.distance));
    camera.x = metrics.x - gesture.anchor.x * camera.scale;
    camera.y = metrics.y - gesture.anchor.y * camera.scale;
  } else if (gesture?.type === 'pan') {
    camera.x = gesture.x + point.x - gesture.point.x;
    camera.y = gesture.y + point.y - gesture.point.y;
  }
  render();
});

function placePixel(point) {
  const world = camera.toWorld(point.x, point.y);
  if (world.x < 0 || world.y < 0 || world.x >= MAP_WIDTH || world.y >= MAP_HEIGHT) return;
  const cellX = Math.floor(world.x / CELL_SIZE);
  const cellY = Math.floor(world.y / CELL_SIZE);
  const key = `${cellX}:${cellY}`;
  if (!placedPixels.has(key)) indexPlacedPixel(key);
  placedPixels.set(key, pixelColor);
  try {
    localStorage.setItem(PIXEL_STORAGE_KEY, JSON.stringify(Object.fromEntries(placedPixels)));
  } catch {
    // The current session still keeps the pixel when storage is unavailable.
  }
  announcement.textContent = `Piksel yerleştirildi. Koordinat ${cellX}, ${cellY}.`;
  render();
}

function releasePointer(event, shouldPlace) {
  if (!pointers.has(event.pointerId)) return;
  const point = pointers.get(event.pointerId);
  const isTap = shouldPlace && pointers.size === 1 && lastDown?.pointerId === event.pointerId && !moved;
  pointers.delete(event.pointerId);
  if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  if (!pointers.size) {
    if (isTap) placePixel(point);
  }
  startGesture();
  render();
}

viewport.addEventListener('pointerup', (event) => releasePointer(event, true));
viewport.addEventListener('pointercancel', (event) => releasePointer(event, false));
viewport.addEventListener('lostpointercapture', (event) => releasePointer(event, false));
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
  settingsPanel.hidden = panel !== 'settings';
  paletteToggle.setAttribute('aria-expanded', String(panel === 'palette'));
  chatToggle.setAttribute('aria-expanded', String(panel === 'chat'));
  settingsToggle.setAttribute('aria-expanded', String(panel === 'settings'));
  paletteToggle.setAttribute('aria-label', panel === 'palette' ? 'Renk paletini kapat' : 'Renk paletini aç');
  chatToggle.setAttribute('aria-label', panel === 'chat' ? 'Sohbeti kapat' : 'Sohbeti aç');
  settingsToggle.setAttribute('aria-label', panel === 'settings' ? 'Ayarları kapat' : 'Ayarları aç');
}

function setMenuOpen(open) {
  utilityMenu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
  menuToggle.title = open ? 'Menüyü kapat' : 'Menüyü aç';
}

paletteToggle.addEventListener('click', () => setPanel(openPanel === 'palette' ? null : 'palette'));
chatToggle.addEventListener('click', () => setPanel(openPanel === 'chat' ? null : 'chat'));
menuToggle.addEventListener('click', () => {
  const shouldOpen = utilityMenu.hidden;
  if (shouldOpen) setPanel(null);
  setMenuOpen(shouldOpen);
});
settingsToggle.addEventListener('click', () => {
  setMenuOpen(false);
  setPanel(openPanel === 'settings' ? null : 'settings');
});
profileToggle.addEventListener('click', () => {
  setMenuOpen(false);
  setPanel(null);
  announcement.textContent = 'Profil bölümü sonraki aşamada açılacak.';
  menuToggle.focus();
});
statsToggle.addEventListener('click', () => {
  setMenuOpen(false);
  setPanel(null);
  announcement.textContent = 'İstatistikler sonraki aşamada açılacak.';
  menuToggle.focus();
});
helpToggle.addEventListener('click', () => {
  setMenuOpen(false);
  setPanel(null);
  announcement.textContent = 'Haritayı sürükle, iki parmakla veya tekerlekle yakınlaştır. Dokunarak piksel yerleştir.';
  menuToggle.focus();
});
templateToggle.addEventListener('click', () => {
  setMenuOpen(false);
  setPanel(null);
  announcement.textContent = 'Şablonlar sonraki aşamada açılacak.';
  menuToggle.focus();
});
downloadToggle.addEventListener('click', () => {
  const payload = JSON.stringify({ map: { width: MAP_WIDTH, height: MAP_HEIGHT }, pixels: Object.fromEntries(placedPixels) }, null, 2);
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mapcanvas-pixels.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setMenuOpen(false);
  announcement.textContent = 'Yerel pikseller indirildi.';
  menuToggle.focus();
});
chatClose.addEventListener('click', () => { setPanel(null); chatToggle.focus(); });
settingsClose.addEventListener('click', () => { setPanel(null); setMenuOpen(false); menuToggle.focus(); });
gridToggle.addEventListener('change', () => {
  gridEnabled = gridToggle.checked;
  announcement.textContent = `Izgara modu ${gridEnabled ? 'açıldı' : 'kapatıldı'}.`;
  render();
});

document.addEventListener('pointerdown', (event) => {
  if (!(event.target instanceof Element)) return;
  if (!event.target.closest('.utility-controls, .map-actions, .palette-panel, .chat-panel, .settings-panel')) {
    setPanel(null);
    setMenuOpen(false);
  }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const trigger = openPanel === 'palette' ? paletteToggle : openPanel === 'chat' ? chatToggle : openPanel === 'settings' ? settingsToggle : null;
    setPanel(null);
    setMenuOpen(false);
    (trigger && !utilityMenu.hidden ? trigger : menuToggle)?.focus();
    return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (!['+', '=', 'e', '-', '_', 'q', '0', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(key)) return;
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
    render();
  }
});

new ResizeObserver(() => {
  stopAnimation();
  resizeCanvas();
  camera.resize(viewport.clientWidth, viewport.clientHeight);
  startGesture();
  render();
}).observe(viewport);

buildPalette();
colorButtons.forEach((button) => {
  button.addEventListener('click', () => {
    colorButtons.forEach((option) => {
      const selected = option === button;
      option.classList.toggle('is-selected', selected);
      option.setAttribute('aria-pressed', String(selected));
    });
    pixelColor = button.dataset.color;
    selectedColor.style.backgroundColor = pixelColor;
    paletteToggle.title = `Renk paleti · ${button.getAttribute('aria-label')}`;
    announcement.textContent = `Renk seçildi. Haritaya dokunarak piksel yerleştirebilirsin.`;
  });
});
source.addEventListener('load', render);
resizeCanvas();
render();
