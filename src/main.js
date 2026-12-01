import './styles.css';
import { MAP_HEIGHT, MAP_WIDTH, MapCamera } from './camera.js';
import {
  getChat,
  getDirectMessages,
  getMe,
  getPixels,
  getStats,
  hasSession,
  heartbeat,
  loginAccount,
  logoutAccount,
  placeRemotePixel,
  registerAccount,
  sendChat,
  sendDirectMessage,
  updateProfile,
} from './api.js';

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
const pencilToggle = document.querySelector('#pencilToggle');
const palettePanel = document.querySelector('#palettePanel');
const chatPanel = document.querySelector('#chatPanel');
const profilePanel = document.querySelector('#profilePanel');
const settingsPanel = document.querySelector('#settingsPanel');
const statsPanel = document.querySelector('#statsPanel');
const chatClose = document.querySelector('#chatClose');
const profileClose = document.querySelector('#profileClose');
const settingsClose = document.querySelector('#settingsClose');
const statsClose = document.querySelector('#statsClose');
const gridToggle = document.querySelector('#gridToggle');
const chatNotificationToggle = document.querySelector('#chatNotificationToggle');
const soundToggle = document.querySelector('#soundToggle');
const darkThemeToggle = document.querySelector('#darkThemeToggle');
const templatePanel = document.querySelector('#templatePanel');
const templateClose = document.querySelector('#templateClose');
const templateFile = document.querySelector('#templateFile');
const templateX = document.querySelector('#templateX');
const templateY = document.querySelector('#templateY');
const templateOpacity = document.querySelector('#templateOpacity');
const templateOpacityValue = document.querySelector('#templateOpacityValue');
const templateApply = document.querySelector('#templateApply');
const templateClear = document.querySelector('#templateClear');
const templateStatus = document.querySelector('#templateStatus');
const colorOptions = document.querySelector('#colorOptions');
const coordinateReadout = document.querySelector('#coordinateReadout');
const selectedColor = document.querySelector('#selectedColor');
const announcement = document.querySelector('#colorAnnouncement');
const onlineCount = document.querySelector('#onlineCount');
const connectionStatus = document.querySelector('#connectionStatus');
const cooldownBar = document.querySelector('#cooldownBar');
const cooldownFill = document.querySelector('#cooldownFill');
const cooldownValue = document.querySelector('#cooldownValue');
const cooldownLabel = document.querySelector('#cooldownLabel');
const profileLoggedOut = document.querySelector('#profileLoggedOut');
const profileLoggedIn = document.querySelector('#profileLoggedIn');
const profileUserName = document.querySelector('#profileUserName');
const profileUserCountry = document.querySelector('#profileUserCountry');
const profileCountryFlag = document.querySelector('#profileCountryFlag');
const profileForm = document.querySelector('#profileForm');
const authUsername = document.querySelector('#authUsername');
const authPassword = document.querySelector('#authPassword');
const authCountry = document.querySelector('#authCountry');
const authCountryRow = document.querySelector('#authCountryRow');
const authSubmit = document.querySelector('#authSubmit');
const authModeToggle = document.querySelector('#authModeToggle');
const authFormTitle = document.querySelector('#authFormTitle');
const profileStatus = document.querySelector('#profileStatus');
const logoutButton = document.querySelector('#logoutButton');
const chatGate = document.querySelector('#chatGate');
const chatMessages = document.querySelector('#chatMessages');
const chatComposer = document.querySelector('#chatComposer');
const chatInput = document.querySelector('#chatInput');
const chatStatus = document.querySelector('#chatStatus');
const chatLoginHint = document.querySelector('#chatLoginHint');
const chatTitle = document.querySelector('#chatTitle');
const chatBack = document.querySelector('#chatBack');
const chatInfo = document.querySelector('#chatInfo');
const profileAvatarImage = document.querySelector('#profileAvatarImage');
const profileAvatarFallback = document.querySelector('#profileAvatarFallback');
const avatarUploadButton = document.querySelector('#avatarUploadButton');
const avatarFileInput = document.querySelector('#avatarFileInput');
const profilePixelCount = document.querySelector('#profilePixelCount');
const profileLiveState = document.querySelector('#profileLiveState');
const profileJoinedAt = document.querySelector('#profileJoinedAt');
const statsOnlineCount = document.querySelector('#statsOnlineCount');
const statsPixelCount = document.querySelector('#statsPixelCount');
const statsCooldown = document.querySelector('#statsCooldown');
const statsMapSize = document.querySelector('#statsMapSize');
const statsStatus = document.querySelector('#statsStatus');
const statsUsers = document.querySelector('#statsUsers');
const statsColors = document.querySelector('#statsColors');
const statsCountries = document.querySelector('#statsCountries');

const camera = new MapCamera(viewport.clientWidth, viewport.clientHeight);
const pointers = new Map();
const placedPixels = new Map();
const placedBuckets = new Map();
const CELL_SIZE = 1;
const PIXEL_STORAGE_KEY = 'mapcanvas:placed-pixels:v2';
const CAMERA_STORAGE_KEY = 'mapcanvas:camera:v1';
const CHAT_SCROLL_KEY = 'mapcanvas:chat-scroll:v1';
const SETTINGS_STORAGE_KEY = 'mapcanvas:settings:v1';
const MAX_DPR = 1.5;
const PIXEL_BUCKET_SIZE = 64;
const MAX_ENERGY = 120;
let gesture = null;
let animation = 0;
let drawFrame = 0;
let liveRetryTimer = 0;
let openPanel = null;
let pixelColor = '#ffffff';
let pixelRatio = 1;
let lastDown = null;
let moved = false;
let gridEnabled = false;
let colorButtons = [];
let currentUser = null;
let authMode = 'register';
let lastPixelSync = '';
let lastChatId = 0;
let directTarget = null;
let lastDmId = 0;
let latestPixelRequest = 0;
let pixelSyncInFlight = false;
let statsPeriod = 'day';
let statsRequestInFlight = false;
let chatRestorePending = false;
let cameraSaveTimer = 0;
let pencilMode = false;
let templatePaintMode = false;
let pencilPressTimer = 0;
let pencilLongPress = false;
let lastPaintKey = '';
let paintQueue = [];
let paintInFlight = false;
let pixelStorageTimer = 0;
let templateImage = null;
let templateSampler = null;
let templateState = { x: 0, y: 0, opacity: 0.5 };
let chatNotificationEnabled = true;
let soundEnabled = true;
let darkThemeEnabled = false;
let cooldownSeconds = MAX_ENERGY;
let cooldownUpdatedAt = performance.now();
let readySoundPlayed = true;
let audioContext = null;

function scheduleCameraSave() {
  if (cameraSaveTimer) return;
  cameraSaveTimer = window.setTimeout(() => {
    cameraSaveTimer = 0;
    try {
      localStorage.setItem(CAMERA_STORAGE_KEY, JSON.stringify({ x: camera.x, y: camera.y, scale: camera.scale }));
    } catch { /* Storage is optional. */ }
  }, 120);
}

function restoreCamera() {
  try {
    const state = JSON.parse(localStorage.getItem(CAMERA_STORAGE_KEY) || 'null');
    if (!state || !Number.isFinite(state.scale) || !Number.isFinite(state.x) || !Number.isFinite(state.y)) return;
    camera.scale = Math.min(camera.maxScale, Math.max(camera.minScale, state.scale));
    camera.x = state.x;
    camera.y = state.y;
    camera.constrain();
  } catch { /* Storage is optional. */ }
}

restoreCamera();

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

function nearestPaletteColor(red, green, blue) {
  let best = PALETTE[0];
  let bestDistance = Infinity;
  PALETTE.forEach((color) => {
    const value = Number.parseInt(color.slice(1), 16);
    const dr = red - ((value >> 16) & 255);
    const dg = green - ((value >> 8) & 255);
    const db = blue - (value & 255);
    const distance = dr * dr + dg * dg + db * db;
    if (distance < bestDistance) { bestDistance = distance; best = color; }
  });
  return best;
}

function templateColorAt(cellX, cellY) {
  if (!templatePaintMode || !templateImage?.complete || !templateImage.naturalWidth) return pixelColor;
  const imageX = cellX - templateState.x;
  const imageY = cellY - templateState.y;
  if (imageX < 0 || imageY < 0 || imageX >= templateImage.naturalWidth || imageY >= templateImage.naturalHeight) return null;
  if (!templateSampler) return null;
  const [red, green, blue, alpha] = templateSampler.getImageData(imageX, imageY, 1, 1).data;
  return alpha < 20 ? null : nearestPaletteColor(red, green, blue);
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({
      grid: gridEnabled,
      chatNotifications: chatNotificationEnabled,
      sound: soundEnabled,
      darkTheme: darkThemeEnabled,
    }));
  } catch { /* Storage is optional. */ }
}

function setTheme(enabled) {
  darkThemeEnabled = enabled;
  document.body.classList.toggle('dark-theme', enabled);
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

function setPlacedPixel(cellX, cellY, color, updateStats = true) {
  const key = `${cellX}:${cellY}`;
  if (!placedPixels.has(key)) indexPlacedPixel(key);
  placedPixels.set(key, color);
  if (updateStats) renderStats();
}

function schedulePixelStorageSave() {
  if (pixelStorageTimer) return;
  pixelStorageTimer = window.setTimeout(() => {
    pixelStorageTimer = 0;
    try {
      localStorage.setItem(PIXEL_STORAGE_KEY, JSON.stringify(Object.fromEntries(placedPixels)));
    } catch {
      // Local storage is only a cache; the live server remains authoritative.
    }
  }, 350);
}

function removePlacedPixel(cellX, cellY) {
  const key = `${cellX}:${cellY}`;
  placedPixels.delete(key);
  const bucket = placedBuckets.get(bucketKey(cellX, cellY));
  bucket?.delete(key);
}

function clearPlacedPixels() {
  placedPixels.clear();
  placedBuckets.clear();
}

try {
  const storedPixels = JSON.parse(localStorage.getItem(PIXEL_STORAGE_KEY) || '{}');
  Object.entries(storedPixels).forEach(([key, color]) => {
    if (typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color)) {
      const [cellX, cellY] = key.split(':').map(Number);
      setPlacedPixel(cellX, cellY, color, false);
    }
  });
  renderStats();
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
    context.drawImage(source, sourceX, sourceY, sourceWidth, sourceHeight,
      camera.x + sourceX * camera.scale, camera.y + sourceY * camera.scale,
      sourceWidth * camera.scale, sourceHeight * camera.scale);
  }

  if (templateImage?.complete && templateImage.naturalWidth) {
    context.save();
    context.globalAlpha = templateState.opacity;
    context.imageSmoothingEnabled = false;
    context.drawImage(templateImage,
      camera.x + templateState.x * camera.scale,
      camera.y + templateState.y * camera.scale,
      templateImage.naturalWidth * camera.scale,
      templateImage.naturalHeight * camera.scale);
    context.restore();
  }

  const firstBucketX = Math.max(0, Math.floor(sourceX / PIXEL_BUCKET_SIZE));
  const firstBucketY = Math.max(0, Math.floor(sourceY / PIXEL_BUCKET_SIZE));
  const lastBucketX = Math.floor(Math.max(sourceX, sourceRight - 1) / PIXEL_BUCKET_SIZE);
  const lastBucketY = Math.floor(Math.max(sourceY, sourceBottom - 1) / PIXEL_BUCKET_SIZE);
  for (let bucketX = firstBucketX; bucketX <= lastBucketX; bucketX += 1) {
    for (let bucketY = firstBucketY; bucketY <= lastBucketY; bucketY += 1) {
      const bucket = placedBuckets.get(`${bucketX}:${bucketY}`);
      if (!bucket) continue;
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
  }

  if (gridEnabled && camera.scale >= 2) {
    const step = camera.scale >= 4 ? 1 : Math.ceil(4 / camera.scale);
    const firstX = Math.max(0, Math.ceil(sourceX / step) * step);
    const firstY = Math.max(0, Math.ceil(sourceY / step) * step);
    context.beginPath();
    context.strokeStyle = 'rgba(255, 255, 255, .72)';
    context.lineWidth = 1;
    for (let sourceGridX = firstX; sourceGridX <= sourceRight; sourceGridX += step) {
      const x = Math.round(camera.x + sourceGridX * camera.scale) + .5;
      context.moveTo(x, 0); context.lineTo(x, camera.height);
    }
    for (let sourceGridY = firstY; sourceGridY <= sourceBottom; sourceGridY += step) {
      const y = Math.round(camera.y + sourceGridY * camera.scale) + .5;
      context.moveTo(0, y); context.lineTo(camera.width, y);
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
  return { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2, distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)) };
}

function startGesture() {
  if (pointers.size >= 2) {
    const metrics = pinchMetrics();
    gesture = { type: 'pinch', distance: metrics.distance, scale: camera.scale, anchor: camera.toWorld(metrics.x, metrics.y) };
  } else if (pointers.size === 1) {
    const point = [...pointers.values()][0];
    gesture = { type: 'pan', point, x: camera.x, y: camera.y };
  } else gesture = null;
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
    if (drawFrame) { cancelAnimationFrame(drawFrame); drawFrame = 0; }
    draw();
    if (progress < 1) animation = requestAnimationFrame(frame);
    else { animation = 0; scheduleCameraSave(); }
  }
  animation = requestAnimationFrame(frame);
}

function prepareAudio() {
  try {
    if (!audioContext) audioContext = new AudioContext();
    if (audioContext.state === 'suspended') audioContext.resume();
  } catch {
    audioContext = null;
  }
}

function tone(frequency, duration, offset = 0, type = 'square') {
  if (!audioContext) return;
  const start = audioContext.currentTime + offset;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(0.08, start + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain).connect(audioContext.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.01);
}

function playPixelSound() {
  if (!soundEnabled) return;
  prepareAudio();
  tone(560, 0.055, 0, 'square');
  tone(760, 0.07, 0.045, 'square');
}

function playReadySound() {
  if (!soundEnabled) return;
  prepareAudio();
  tone(660, 0.08, 0, 'triangle');
  tone(880, 0.12, 0.09, 'triangle');
}

function playChatNotification() {
  if (!chatNotificationEnabled || !soundEnabled || document.visibilityState === 'visible') return;
  prepareAudio();
  tone(740, 0.06, 0, 'sine');
  tone(980, 0.08, 0.07, 'sine');
}

function currentCooldown() {
  return Math.min(MAX_ENERGY, cooldownSeconds + (performance.now() - cooldownUpdatedAt) / 1000);
}

function setCooldown(value) {
  cooldownSeconds = Math.max(0, Math.min(MAX_ENERGY, Number(value) || 0));
  cooldownUpdatedAt = performance.now();
  readySoundPlayed = cooldownSeconds >= MAX_ENERGY;
  updateCooldownUI();
}

function updateCooldownUI() {
  const value = currentCooldown();
  cooldownValue.textContent = `${Math.ceil(value)}s`;
  cooldownFill.style.width = `${(value / MAX_ENERGY) * 100}%`;
  cooldownBar.classList.toggle('is-ready', value >= MAX_ENERGY - 0.01);
  cooldownBar.setAttribute('aria-label', `Piksel süresi ${Math.ceil(value)} saniye`);
  cooldownLabel.textContent = value >= MAX_ENERGY - 0.01 ? 'Hazır' : 'Piksel süresi';
  renderStats();
}

setInterval(() => {
  const value = currentCooldown();
  if (value >= MAX_ENERGY - 0.01 && !readySoundPlayed) {
    readySoundPlayed = true;
    playReadySound();
    announcement.textContent = 'Piksel süren 120 saniyeye ulaştı.';
  }
  updateCooldownUI();
}, 250);

function setConnection(online, text = '') {
  connectionStatus.classList.toggle('is-online', online);
  connectionStatus.textContent = text || (online ? 'canlı' : 'bağlantı yok');
  renderStats();
}

function setOnlineCount(value) {
  onlineCount.textContent = Number.isFinite(Number(value)) ? String(value) : '0';
  renderStats();
}

function renderStats() {
  if (!statsOnlineCount) return;
  statsOnlineCount.textContent = onlineCount.textContent;
  statsPixelCount.textContent = String(placedPixels.size);
  statsCooldown.textContent = `${Math.ceil(currentCooldown())}s`;
  statsMapSize.textContent = `${MAP_WIDTH} × ${MAP_HEIGHT}`;
  statsStatus.textContent = connectionStatus.textContent || 'giriş gerekli';
}

function scheduleLiveRetry() {
  if (liveRetryTimer) return;
  liveRetryTimer = window.setTimeout(() => {
    liveRetryTimer = 0;
    void initializeLiveState();
  }, 5_000);
}

function showMessage(element, message, error = false) {
  element.textContent = message;
  element.classList.toggle('is-error', error);
}

function renderProfile() {
  profileLoggedOut.hidden = Boolean(currentUser);
  profileLoggedIn.hidden = !currentUser;
  if (currentUser) {
    profileUserName.innerHTML = `${countryFlagMarkup(currentUser.country)}@${currentUser.username}`;
    profileUserCountry.textContent = currentUser.country;
    profileJoinedAt.textContent = `Katılım: ${new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium' }).format(new Date(currentUser.createdAt))}`;
    profilePixelCount.textContent = String(placedPixels.size);
    profileLiveState.textContent = connectionStatus.classList.contains('is-online') ? 'Canlı' : 'Bağlanıyor';
    profileAvatarImage.hidden = !currentUser.avatar;
    profileAvatarFallback.hidden = Boolean(currentUser.avatar);
    if (currentUser.avatar) profileAvatarImage.src = currentUser.avatar;
    showMessage(profileStatus, 'Hesabın canlı haritaya bağlı.');
  }
}

function renderRankingList(element, rows, label) {
  element.innerHTML = rows.length
    ? rows.map((row, index) => `<li><span>${index + 1}. ${label(row)}</span><strong>${row.count}</strong></li>`).join('')
    : '<li class="stats-empty">Henüz veri yok</li>';
}

async function refreshStats() {
  if (statsRequestInFlight) return;
  statsRequestInFlight = true;
  try {
    const payload = await getStats(statsPeriod);
    renderRankingList(statsUsers, payload.users, (row) => `@${row.username}`);
    renderRankingList(statsColors, payload.colors, (row) => `<i class="stats-swatch" style="background:${row.color}" aria-hidden="true"></i>${row.color}`);
    renderRankingList(statsCountries, payload.countries, (row) => row.country);
    statsStatus.textContent = `${statsPeriod === 'day' ? 'Günlük' : statsPeriod === 'week' ? 'Haftalık' : 'Aylık'} · saatlik güncellenir`;
  } catch {
    statsStatus.textContent = 'İstatistikler şu an alınamadı.';
  } finally {
    statsRequestInFlight = false;
  }
}

function renderChatAccess() {
  chatGate.hidden = Boolean(currentUser);
  chatMessages.hidden = !currentUser;
  chatComposer.hidden = !currentUser;
  if (!currentUser) {
    chatMessages.innerHTML = '';
    chatStatus.textContent = 'Sohbete katılmak için profilinden kayıt ol veya giriş yap.';
  }
}

function chatScrollStorageKey() {
  return `${CHAT_SCROLL_KEY}:${directTarget ? `dm:${directTarget.username}` : 'channel'}`;
}

function restoreChatScroll() {
  const saved = Number(localStorage.getItem(chatScrollStorageKey()));
  if (chatRestorePending && Number.isFinite(saved)) chatMessages.scrollTop = saved;
  else chatMessages.scrollTop = chatMessages.scrollHeight;
  chatRestorePending = false;
}

async function loadRemotePixels(initial = false) {
  if (!initial && pixelSyncInFlight) return;
  pixelSyncInFlight = true;
  try {
    const payload = await getPixels(initial ? '' : lastPixelSync);
    if (initial) clearPlacedPixels();
    payload.pixels.forEach((pixel) => {
      setPlacedPixel(pixel.x, pixel.y, pixel.color, false);
    });
    lastPixelSync = payload.latestUpdatedAt || lastPixelSync;
    renderStats();
    schedulePixelStorageSave();
    render();
  } finally {
    pixelSyncInFlight = false;
  }
}

function countryFlagMarkup(country) {
  return country === 'Türkiye' ? '<img class="country-flag" src="https://cdn.gs-os.com/cf/tr.gif" alt="Türkiye" />' : '';
}

function openTemplatePanel() {
  setPanel('template');
  templateToggle.setAttribute('aria-expanded', 'true');
  if (!templateImage) templateStatus.textContent = 'Resim seç, koordinatını gir ve uygula.';
}

function avatarMarkup(avatar, username) {
  return avatar
    ? `<img class="chat-avatar" src="${avatar}" alt="" />`
    : `<span class="chat-avatar chat-avatar-fallback">${String(username || '?').slice(0, 1).toUpperCase()}</span>`;
}

function appendChatMessages(messages) {
  if (!messages.length) return;
  const hasIncoming = messages.some((message) => message.username !== currentUser?.username);
  const fragment = document.createDocumentFragment();
  messages.forEach((message) => {
    if (document.querySelector(`[data-chat-id="${message.id}"]`)) return;
    const item = document.createElement('article');
    item.className = `chat-message${message.username === currentUser?.username ? ' is-self' : ''}`;
    item.dataset.chatId = message.id;
    const author = document.createElement('button');
    author.type = 'button';
    author.className = 'chat-author';
    author.dataset.chatUser = message.username;
    author.innerHTML = `${avatarMarkup(message.avatar, message.username)}${countryFlagMarkup(message.country)}<span class="chat-author-copy"><strong>@${message.username}</strong><small>${new Date(message.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</small></span>`;
    const text = document.createElement('p');
    text.textContent = message.body;
    item.append(author, text);
    fragment.append(item);
    lastChatId = Math.max(lastChatId, Number(message.id));
  });
  chatMessages.append(fragment);
  while (chatMessages.children.length > 80) chatMessages.firstElementChild.remove();
  restoreChatScroll();
  if (hasIncoming) playChatNotification();
}

function appendDirectMessages(messages) {
  if (!messages.length) return;
  const hasIncoming = messages.some((message) => message.username !== currentUser?.username);
  const fragment = document.createDocumentFragment();
  messages.forEach((message) => {
    if (document.querySelector(`[data-dm-id="${message.id}"]`)) return;
    const item = document.createElement('article');
    item.className = `chat-message dm-message${message.username === currentUser?.username ? ' is-self' : ''}`;
    item.dataset.dmId = message.id;
    const author = document.createElement('div');
    author.className = 'chat-author';
    author.innerHTML = `${avatarMarkup(message.avatar, message.username)}${countryFlagMarkup(message.country)}<span class="chat-author-copy"><strong>@${message.username}</strong><small>${new Date(message.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}</small></span>`;
    const text = document.createElement('p');
    text.textContent = message.body;
    item.append(author, text);
    fragment.append(item);
    lastDmId = Math.max(lastDmId, Number(message.id));
  });
  chatMessages.append(fragment);
  while (chatMessages.children.length > 80) chatMessages.firstElementChild.remove();
  restoreChatScroll();
  if (hasIncoming) playChatNotification();
}

async function syncChat() {
  if (!currentUser) return;
  try {
    if (directTarget) {
      const payload = await getDirectMessages(directTarget.username, lastDmId);
      appendDirectMessages(payload.messages || []);
      setConnection(true);
      return;
    }
    const payload = await getChat(lastChatId);
    appendChatMessages(payload.messages || []);
    setOnlineCount(payload.onlineCount);
    setConnection(true);
  } catch (error) {
    if (error.code === 'auth_required') await handleLoggedOut();
    else {
      setConnection(false);
      scheduleLiveRetry();
    }
  }
}

function showChannelChat() {
  directTarget = null;
  lastDmId = 0;
  chatMessages.innerHTML = '';
  chatTitle.textContent = 'Sohbet - Kanal: tr';
  chatBack.hidden = true;
  chatInput.placeholder = 'Mesaj yaz…';
  chatRestorePending = true;
  void syncChat();
}

function openDirectMessage(username) {
  if (!currentUser || username === currentUser.username) return;
  directTarget = { username };
  lastDmId = 0;
  lastChatId = 0;
  chatMessages.innerHTML = '';
  chatTitle.textContent = `DM · @${username}`;
  chatBack.hidden = false;
  chatInput.placeholder = `@${username} kişisine yaz…`;
  chatRestorePending = true;
  void syncChat();
}

async function refreshPresence() {
  if (!currentUser) return;
  try {
    const payload = await heartbeat();
    setOnlineCount(payload.onlineCount);
    if (typeof payload.energy === 'number') setCooldown(payload.energy);
    setConnection(true);
  } catch {
    setConnection(false);
    scheduleLiveRetry();
  }
}

async function handleLoggedOut() {
  currentUser = null;
  renderProfile();
  renderChatAccess();
  setConnection(false, 'giriş gerekli');
}

async function handleLoggedIn(user, energy = MAX_ENERGY) {
  currentUser = user;
  setCooldown(energy);
  renderProfile();
  renderChatAccess();
  const presenceRequest = refreshPresence();
  let pixelsReady = false;
  try {
    await loadRemotePixels(true);
    pixelsReady = true;
  } catch {
    setConnection(false);
    showMessage(profileStatus, 'Hesap açıldı. Canlı harita bağlantısı yeniden deneniyor…');
    scheduleLiveRetry();
  }
  if (pixelsReady) {
    await presenceRequest;
    await syncChat();
    if (connectionStatus.classList.contains('is-online')) {
      showMessage(profileStatus, 'Hesabın canlı haritaya bağlı.');
    } else {
      showMessage(profileStatus, 'Hesap açıldı. Canlı servis bağlantısı yeniden deneniyor…');
      scheduleLiveRetry();
    }
  }
}

profileForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  prepareAudio();
  authSubmit.disabled = true;
  showMessage(profileStatus, authMode === 'register' ? 'Hesap oluşturuluyor…' : 'Giriş yapılıyor…');
  try {
    const response = authMode === 'register'
      ? await registerAccount(authUsername.value, authPassword.value, authCountry.value)
      : await loginAccount(authUsername.value, authPassword.value);
    await handleLoggedIn(response.user, response.energy ?? response.user.energy ?? MAX_ENERGY);
    profileForm.reset();
    announcement.textContent = `@${response.user.username} olarak giriş yapıldı.`;
  } catch (error) {
    showMessage(profileStatus, error.message || 'İşlem başarısız.', true);
  } finally {
    authSubmit.disabled = false;
  }
});

authModeToggle.addEventListener('click', () => {
  authMode = authMode === 'register' ? 'login' : 'register';
  const isRegister = authMode === 'register';
  authFormTitle.textContent = isRegister ? 'Yeni hesap' : 'Giriş yap';
  authSubmit.textContent = isRegister ? 'Kayıt ol' : 'Giriş yap';
  authModeToggle.textContent = isRegister ? 'Zaten hesabım var' : 'Yeni hesap oluştur';
  authCountryRow.hidden = !isRegister;
  authCountry.required = isRegister;
  showMessage(profileStatus, isRegister ? 'Kullanıcı adı, şifre ve uyruğunu seç.' : 'Hesabına giriş yap.');
});

logoutButton.addEventListener('click', async () => {
  await logoutAccount();
  await handleLoggedOut();
  announcement.textContent = 'Çıkış yapıldı.';
});

avatarUploadButton.addEventListener('click', () => avatarFileInput.click());
avatarFileInput.addEventListener('change', () => {
  const file = avatarFileInput.files?.[0];
  if (!file) return;
  if (!file.type.startsWith('image/') || file.size > 260 * 1024) {
    showMessage(profileStatus, 'Profil resmi 260 KB altında bir görsel olmalı.', true);
    avatarFileInput.value = '';
    return;
  }
  const reader = new FileReader();
  reader.addEventListener('load', async () => {
    try {
      const response = await updateProfile(String(reader.result));
      currentUser = response.user;
      renderProfile();
      showMessage(profileStatus, 'Profil resmin güncellendi.');
    } catch (error) {
      showMessage(profileStatus, error.message || 'Profil resmi güncellenemedi.', true);
    } finally {
      avatarFileInput.value = '';
    }
  });
  reader.readAsDataURL(file);
});

chatComposer.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  chatInput.disabled = true;
  try {
    const payload = directTarget
      ? await sendDirectMessage(directTarget.username, message)
      : await sendChat(message);
    if (directTarget) appendDirectMessages([payload.message]);
    else appendChatMessages([payload.message]);
    chatInput.value = '';
    chatStatus.textContent = '';
  } catch (error) {
    chatStatus.textContent = error.message || 'Mesaj gönderilemedi.';
  } finally {
    chatInput.disabled = false;
    chatInput.focus();
  }
});

chatBack.addEventListener('click', showChannelChat);
chatInfo.addEventListener('click', () => {
  chatStatus.textContent = directTarget ? `Birebir mesaj · @${directTarget.username}` : 'Kanal: tr · Kullanıcı adına dokunarak DM başlat.';
});
chatMessages.addEventListener('click', (event) => {
  const author = event.target.closest('[data-chat-user]');
  if (author) openDirectMessage(author.dataset.chatUser);
});
chatMessages.addEventListener('scroll', () => {
  try { localStorage.setItem(chatScrollStorageKey(), String(chatMessages.scrollTop)); } catch { /* Storage is optional. */ }
});
statsPanel.addEventListener('click', (event) => {
  const button = event.target.closest('[data-stats-period]');
  if (!button) return;
  statsPeriod = button.dataset.statsPeriod;
  statsPanel.querySelectorAll('[data-stats-period]').forEach((tab) => tab.setAttribute('aria-selected', String(tab === button)));
  void refreshStats();
});

viewport.addEventListener('wheel', (event) => {
  event.preventDefault();
  stopAnimation();
  const point = eventPoint(event);
  updateCoordinates(point);
  const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? camera.height : 1);
  camera.zoomTo(camera.scale * Math.exp(-Math.max(-240, Math.min(240, pixels)) * 0.003), point.x, point.y);
  scheduleCameraSave();
  render();
}, { passive: false });

viewport.addEventListener('pointerdown', (event) => {
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  prepareAudio();
  stopAnimation();
  const point = eventPoint(event);
  pointers.set(event.pointerId, point);
  updateCoordinates(point);
  lastDown = { point, pointerId: event.pointerId };
  moved = false;
  viewport.setPointerCapture(event.pointerId);
  if (pencilMode) {
    gesture = null;
    lastPaintKey = '';
    enqueuePaintPoint(point);
  } else startGesture();
});

viewport.addEventListener('pointermove', (event) => {
  if (!pointers.has(event.pointerId)) return;
  const point = eventPoint(event);
  pointers.set(event.pointerId, point);
  updateCoordinates(point);
  if (lastDown && Math.hypot(point.x - lastDown.point.x, point.y - lastDown.point.y) > 5) moved = true;
  if (pencilMode) {
    enqueuePaintPoint(point);
    render();
    return;
  }
  if (gesture?.type === 'pinch' && pointers.size >= 2) {
    const metrics = pinchMetrics();
    camera.scale = Math.min(camera.maxScale, Math.max(camera.minScale, gesture.scale * metrics.distance / gesture.distance));
    camera.x = metrics.x - gesture.anchor.x * camera.scale;
    camera.y = metrics.y - gesture.anchor.y * camera.scale;
  } else if (gesture?.type === 'pan') {
    camera.x = gesture.x + point.x - gesture.point.x;
    camera.y = gesture.y + point.y - gesture.point.y;
  }
  scheduleCameraSave();
  render();
});

function enqueuePaintPoint(point) {
  if (!currentUser) {
    announcement.textContent = 'Kalem kullanmak için profilinden kayıt ol veya giriş yap.';
    setPanel('profile');
    return;
  }
  const world = camera.toWorld(point.x, point.y);
  if (world.x < 0 || world.y < 0 || world.x >= MAP_WIDTH || world.y >= MAP_HEIGHT) return;
  const cellX = Math.floor(world.x / CELL_SIZE);
  const cellY = Math.floor(world.y / CELL_SIZE);
  const key = `${cellX}:${cellY}`;
  if (key === lastPaintKey || paintQueue.some((item) => item.key === key)) return;
  const pendingPixels = paintQueue.length + (paintInFlight ? 1 : 0);
  if (currentCooldown() < (pendingPixels + 1) * 4) {
    announcement.textContent = 'Piksel süren dolana kadar bekle.';
    return;
  }
  lastPaintKey = key;
  const color = templateColorAt(cellX, cellY);
  if (!color) return;
  if (placedPixels.get(key) === color) return;
  const previousColor = placedPixels.get(key);
  setPlacedPixel(cellX, cellY, color);
  schedulePixelStorageSave();
  playPixelSound();
  render();
  paintQueue.push({ point, key, color, previousColor });
  void processPaintQueue();
}

function discardPaintQueue() {
  for (const item of paintQueue) {
    if (placedPixels.get(item.key) !== item.color) continue;
    if (item.previousColor) {
      const [cellX, cellY] = item.key.split(':').map(Number);
      setPlacedPixel(cellX, cellY, item.previousColor, false);
    } else {
      const [cellX, cellY] = item.key.split(':').map(Number);
      removePlacedPixel(cellX, cellY);
    }
  }
  paintQueue = [];
  renderStats();
  schedulePixelStorageSave();
  render();
}

async function processPaintQueue() {
  if (paintInFlight || !paintQueue.length) return;
  if (currentCooldown() < 4) return;
  paintInFlight = true;
  const item = paintQueue.shift();
  try {
    await placePixel(item.point, item.color, item);
  } finally {
    paintInFlight = false;
    if (paintQueue.length && currentCooldown() >= 4) void processPaintQueue();
    else if (paintQueue.length) {
      discardPaintQueue();
      announcement.textContent = 'Piksel süren dolana kadar bekle.';
    }
  }
}

async function placePixel(point, colorOverride = pixelColor, optimisticState = null) {
  const world = camera.toWorld(point.x, point.y);
  if (world.x < 0 || world.y < 0 || world.x >= MAP_WIDTH || world.y >= MAP_HEIGHT) return;
  if (!currentUser) {
    announcement.textContent = 'Piksel atmak için profilinden kayıt ol veya giriş yap.';
    setPanel('profile');
    return;
  }
  const cellX = Math.floor(world.x / CELL_SIZE);
  const cellY = Math.floor(world.y / CELL_SIZE);
  const key = `${cellX}:${cellY}`;
  const color = colorOverride;
  if (placedPixels.get(key) === color) return;
  const previousColor = optimisticState ? optimisticState.previousColor : placedPixels.get(key);
  const requestId = ++latestPixelRequest;

  if (!optimisticState) {
    setPlacedPixel(cellX, cellY, color);
    schedulePixelStorageSave();
    playPixelSound();
    announcement.textContent = `Piksel yerleştiriliyor. Koordinat ${cellX}, ${cellY}.`;
    render();
  }

  try {
    const response = await placeRemotePixel(cellX, cellY, color);
    lastPixelSync = response.pixel.updatedAt;
    if (requestId === latestPixelRequest) setCooldown(response.energy);
    announcement.textContent = `Piksel yerleştirildi. Koordinat ${cellX}, ${cellY}.`;
  } catch (error) {
    if (requestId === latestPixelRequest && typeof error.energy === 'number') setCooldown(error.energy);
    if (placedPixels.get(key) === color) {
      if (previousColor) setPlacedPixel(cellX, cellY, previousColor);
      else removePlacedPixel(cellX, cellY);
      schedulePixelStorageSave();
      render();
    }
    if (error.code === 'auth_required') await handleLoggedOut();
    announcement.textContent = error.message || 'Piksel yerleştirilemedi.';
  }
}

function releasePointer(event, shouldPlace) {
  if (!pointers.has(event.pointerId)) return;
  const point = pointers.get(event.pointerId);
  const isTap = shouldPlace && pointers.size === 1 && lastDown?.pointerId === event.pointerId && !moved;
  pointers.delete(event.pointerId);
  if (viewport.hasPointerCapture(event.pointerId)) viewport.releasePointerCapture(event.pointerId);
  if (!pointers.size && isTap) enqueuePaintPoint(point);
  startGesture();
  render();
}

function updatePencilButton() {
  pencilToggle.classList.toggle('is-template-mode', templatePaintMode);
  pencilToggle.classList.toggle('is-active', pencilMode);
  pencilToggle.setAttribute('aria-pressed', String(pencilMode));
  pencilToggle.setAttribute('aria-label', pencilMode ? (templatePaintMode ? 'Şablon kalemini kapat' : 'Kalem modunu kapat') : 'Kalem modunu aç');
  pencilToggle.title = templatePaintMode ? 'Şablon kalemi · basılı tut: normal kaleme dön' : 'Kalem modu';
}

function toggleTemplatePaintMode() {
  if (!templateImage) {
    announcement.textContent = 'Şablon kalemi için önce Şablon düğmesinden resim seç.';
    return;
  }
  templatePaintMode = !templatePaintMode;
  pencilMode = true;
  updatePencilButton();
  announcement.textContent = templatePaintMode ? 'Şablon kalemi açık. Yalnızca şablon renkleri boyanır.' : 'Normal kalem modu açık.';
}

pencilToggle.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  pencilLongPress = false;
  window.clearTimeout(pencilPressTimer);
  pencilPressTimer = window.setTimeout(() => {
    pencilLongPress = true;
    toggleTemplatePaintMode();
  }, 650);
});
pencilToggle.addEventListener('pointerup', (event) => {
  event.preventDefault();
  window.clearTimeout(pencilPressTimer);
  if (!pencilLongPress) {
    pencilMode = !pencilMode;
    if (!pencilMode) templatePaintMode = false;
    updatePencilButton();
    announcement.textContent = pencilMode ? 'Kalem modu açık. Parmağını sürükleyerek boya.' : 'Kalem modu kapalı.';
  }
});
pencilToggle.addEventListener('pointercancel', () => window.clearTimeout(pencilPressTimer));

templateFile.addEventListener('change', () => {
  const file = templateFile.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    const image = new Image();
    image.addEventListener('load', () => {
      templateImage = image;
      const sampler = document.createElement('canvas');
      sampler.width = image.naturalWidth;
      sampler.height = image.naturalHeight;
      const samplerContext = sampler.getContext('2d', { willReadFrequently: true });
      samplerContext.drawImage(image, 0, 0);
      templateSampler = samplerContext;
      templateStatus.textContent = `${image.naturalWidth} × ${image.naturalHeight} resim hazır.`;
      render();
    });
    image.src = String(reader.result);
  });
  reader.readAsDataURL(file);
});
templateOpacity.addEventListener('input', () => {
  templateOpacityValue.textContent = `${templateOpacity.value}%`;
  templateState.opacity = Number(templateOpacity.value) / 100;
  render();
});
templateApply.addEventListener('click', () => {
  templateState.x = Math.max(0, Number(templateX.value) || 0);
  templateState.y = Math.max(0, Number(templateY.value) || 0);
  templateState.opacity = Number(templateOpacity.value) / 100;
  templateStatus.textContent = templateImage ? 'Şablon haritaya uygulandı.' : 'Önce bir resim seçmelisin.';
  render();
});
templateClear.addEventListener('click', () => {
  templateImage = null;
  templateSampler = null;
  templateFile.value = '';
  templateStatus.textContent = 'Şablon kaldırıldı.';
  templatePaintMode = false;
  updatePencilButton();
  render();
});

viewport.addEventListener('pointerup', (event) => releasePointer(event, true));
viewport.addEventListener('pointercancel', (event) => releasePointer(event, false));
viewport.addEventListener('lostpointercapture', (event) => releasePointer(event, false));
// Intentionally do not zoom on double-tap. touch-action:none also prevents browser page zoom.
viewport.addEventListener('dblclick', (event) => event.preventDefault());

zoomIn.addEventListener('click', () => zoomAnimated(1.6));
zoomOut.addEventListener('click', () => zoomAnimated(1 / 1.6));
fitMap.addEventListener('click', () => { stopAnimation(); camera.fit(); scheduleCameraSave(); render(); });

function setPanel(panel) {
  openPanel = panel;
  palettePanel.hidden = panel !== 'palette';
  chatPanel.hidden = panel !== 'chat';
  profilePanel.hidden = panel !== 'profile';
  settingsPanel.hidden = panel !== 'settings';
  statsPanel.hidden = panel !== 'stats';
  templatePanel.hidden = panel !== 'template';
  paletteToggle.setAttribute('aria-expanded', String(panel === 'palette'));
  chatToggle.setAttribute('aria-expanded', String(panel === 'chat'));
  profileToggle.setAttribute('aria-expanded', String(panel === 'profile'));
  settingsToggle.setAttribute('aria-expanded', String(panel === 'settings'));
  statsToggle.setAttribute('aria-expanded', String(panel === 'stats'));
  templateToggle.setAttribute('aria-expanded', String(panel === 'template'));
  paletteToggle.setAttribute('aria-label', panel === 'palette' ? 'Renk paletini kapat' : 'Renk paletini aç');
  chatToggle.setAttribute('aria-label', panel === 'chat' ? 'Sohbeti kapat' : 'Sohbeti aç');
  profileToggle.setAttribute('aria-label', panel === 'profile' ? 'Profili kapat' : 'Profili aç');
  settingsToggle.setAttribute('aria-label', panel === 'settings' ? 'Ayarları kapat' : 'Ayarları aç');
  statsToggle.setAttribute('aria-label', panel === 'stats' ? 'İstatistikleri kapat' : 'İstatistikleri aç');
  if (panel === 'chat') void syncChat();
  if (panel === 'stats') void refreshStats();
}

function setMenuOpen(open) {
  utilityMenu.hidden = !open;
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Menüyü kapat' : 'Menüyü aç');
  menuToggle.title = open ? 'Menüyü kapat' : 'Menüyü aç';
}

paletteToggle.addEventListener('click', () => setPanel(openPanel === 'palette' ? null : 'palette'));
chatToggle.addEventListener('click', () => setPanel(openPanel === 'chat' ? null : 'chat'));
menuToggle.addEventListener('click', () => { const shouldOpen = utilityMenu.hidden; if (shouldOpen) setPanel(null); setMenuOpen(shouldOpen); });
settingsToggle.addEventListener('click', () => { setMenuOpen(false); setPanel(openPanel === 'settings' ? null : 'settings'); });
profileToggle.addEventListener('click', () => { setMenuOpen(false); setPanel(openPanel === 'profile' ? null : 'profile'); });
statsToggle.addEventListener('click', () => { setMenuOpen(false); setPanel(openPanel === 'stats' ? null : 'stats'); statsToggle.focus(); });
helpToggle.addEventListener('click', () => { setMenuOpen(false); setPanel(null); announcement.textContent = 'Haritayı sürükle, iki parmakla veya tekerlekle yakınlaştır. Çift dokunma zoom yapmaz; tek dokunuşla piksel yerleştir.'; menuToggle.focus(); });
templateToggle.addEventListener('click', () => { setMenuOpen(false); openTemplatePanel(); });
downloadToggle.addEventListener('click', () => {
  const payload = JSON.stringify({ map: { width: MAP_WIDTH, height: MAP_HEIGHT }, pixels: Object.fromEntries(placedPixels) }, null, 2);
  const url = URL.createObjectURL(new Blob([payload], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = 'mapcanvas-pixels.json'; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setMenuOpen(false); announcement.textContent = 'Ortak pikseller indirildi.'; menuToggle.focus();
});
chatClose.addEventListener('click', () => { setPanel(null); chatToggle.focus(); });
chatLoginHint.addEventListener('click', () => { setPanel('profile'); profileToggle.focus(); });
profileClose.addEventListener('click', () => { setPanel(null); profileToggle.focus(); });
settingsClose.addEventListener('click', () => { setPanel(null); setMenuOpen(false); menuToggle.focus(); });
statsClose.addEventListener('click', () => { setPanel(null); setMenuOpen(false); statsToggle.focus(); });
templateClose.addEventListener('click', () => { setPanel(null); setMenuOpen(false); templateToggle.focus(); });
gridToggle.addEventListener('change', () => {
  gridEnabled = gridToggle.checked;
  saveSettings();
  announcement.textContent = `Izgara modu ${gridEnabled ? 'açıldı' : 'kapatıldı'}.`;
  render();
});
chatNotificationToggle.addEventListener('change', () => { chatNotificationEnabled = chatNotificationToggle.checked; saveSettings(); });
soundToggle.addEventListener('change', () => { soundEnabled = soundToggle.checked; saveSettings(); });
darkThemeToggle.addEventListener('change', () => { setTheme(darkThemeToggle.checked); saveSettings(); });
coordinateReadout.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(coordinateReadout.textContent);
    announcement.textContent = `${coordinateReadout.textContent} koordinatı kopyalandı.`;
  } catch { announcement.textContent = 'Koordinat kopyalanamadı.'; }
});

document.addEventListener('pointerdown', (event) => {
  if (!(event.target instanceof Element)) return;
  if (!event.target.closest('.utility-controls, .map-actions, .palette-panel, .chat-panel, .profile-panel, .settings-panel, .stats-panel, .template-panel')) { setPanel(null); setMenuOpen(false); }
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const trigger = openPanel === 'palette' ? paletteToggle : openPanel === 'chat' ? chatToggle : openPanel === 'profile' ? profileToggle : openPanel === 'settings' ? settingsToggle : openPanel === 'stats' ? statsToggle : openPanel === 'template' ? templateToggle : null;
    setPanel(null); setMenuOpen(false); (trigger || menuToggle).focus(); return;
  }
  if (event.ctrlKey || event.metaKey || event.altKey) return;
  const key = event.key.toLowerCase();
  if (!['+', '=', 'e', '-', '_', 'q', '0', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'w', 'a', 's', 'd'].includes(key)) return;
  event.preventDefault();
  if (['+', '=', 'e'].includes(key)) zoomAnimated(1.6);
  else if (['-', '_', 'q'].includes(key)) zoomAnimated(1 / 1.6);
  else { stopAnimation(); if (key === '0') camera.fit(); else if (['arrowleft', 'a'].includes(key)) camera.pan(80, 0); else if (['arrowright', 'd'].includes(key)) camera.pan(-80, 0); else if (['arrowup', 'w'].includes(key)) camera.pan(0, 80); else camera.pan(0, -80); render(); }
});

new ResizeObserver(() => {
  stopAnimation();
  resizeCanvas();
  camera.resize(viewport.clientWidth, viewport.clientHeight);
  startGesture();
  scheduleCameraSave();
  render();
}).observe(viewport);

buildPalette();
try {
  const savedSettings = JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) || '{}');
  gridEnabled = savedSettings.grid === true;
  chatNotificationEnabled = savedSettings.chatNotifications !== false;
  soundEnabled = savedSettings.sound !== false;
  darkThemeEnabled = savedSettings.darkTheme === true;
  gridToggle.checked = gridEnabled;
  chatNotificationToggle.checked = chatNotificationEnabled;
  soundToggle.checked = soundEnabled;
  darkThemeToggle.checked = darkThemeEnabled;
  setTheme(darkThemeEnabled);
} catch { /* Storage is optional. */ }
colorButtons.forEach((button) => {
  button.addEventListener('click', () => {
    colorButtons.forEach((option) => { const selected = option === button; option.classList.toggle('is-selected', selected); option.setAttribute('aria-pressed', String(selected)); });
    pixelColor = button.dataset.color;
    selectedColor.style.backgroundColor = pixelColor;
    paletteToggle.title = `Renk paleti · ${button.getAttribute('aria-label')}`;
    announcement.textContent = 'Renk seçildi. Haritaya dokunarak piksel yerleştirebilirsin.';
  });
});

async function initializeLiveState() {
  updateCooldownUI();
  renderProfile();
  renderChatAccess();
  try {
    const response = await getMe();
    setOnlineCount(response.onlineCount);
    if (response.user) await handleLoggedIn(response.user, response.user.energy ?? MAX_ENERGY);
    else {
      await loadRemotePixels(true);
      setConnection(false, 'giriş gerekli');
    }
  } catch {
    setConnection(false, 'canlı servis yok');
    showMessage(profileStatus, 'Canlı servis hazırlanıyor. Birkaç saniye içinde tekrar bağlanılacak.');
    scheduleLiveRetry();
  }
}

setInterval(() => { void refreshPresence(); }, 10_000);
setInterval(() => { void syncChat(); }, 2_500);
setInterval(() => { if (openPanel === 'stats') void refreshStats(); }, 60 * 60 * 1_000);
setInterval(() => {
  void loadRemotePixels(false).catch(() => {
    setConnection(false);
    scheduleLiveRetry();
  });
}, 1_000);
source.addEventListener('load', render);
resizeCanvas();
render();
void initializeLiveState();
