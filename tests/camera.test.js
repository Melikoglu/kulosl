import test from 'node:test';
import assert from 'node:assert/strict';
import { FIT_SCALE_FACTOR, MAP_HEIGHT, MAP_WIDTH, MapCamera } from '../src/camera.js';

const EPSILON = 1e-9;

function close(actual, expected, message = '') {
  assert.ok(
    Math.abs(actual - expected) <= EPSILON,
    `${message} expected ${expected}, got ${actual}`,
  );
}

function closePoint(actual, expected, message = '') {
  close(actual.x, expected.x, `${message} x`);
  close(actual.y, expected.y, `${message} y`);
}

test('fits the full 6400x5473 map while preserving aspect ratio on desktop and mobile', () => {
  const desktop = new MapCamera(1200, 800);
  close(desktop.fitScale, (800 / MAP_HEIGHT) * FIT_SCALE_FACTOR);
  close(desktop.scale, (800 / MAP_HEIGHT) * FIT_SCALE_FACTOR);
  close(desktop.x, (1200 - MAP_WIDTH * desktop.scale) / 2);
  close(desktop.y, (800 - MAP_HEIGHT * desktop.scale) / 2);
  close(MAP_WIDTH * desktop.scale / (MAP_HEIGHT * desktop.scale), MAP_WIDTH / MAP_HEIGHT);

  const mobile = new MapCamera(390, 844);
  close(mobile.fitScale, (390 / MAP_WIDTH) * FIT_SCALE_FACTOR);
  close(mobile.scale, (390 / MAP_WIDTH) * FIT_SCALE_FACTOR);
  close(mobile.x, (390 - MAP_WIDTH * mobile.scale) / 2);
  close(mobile.y, (844 - MAP_HEIGHT * mobile.scale) / 2);
  close(MAP_WIDTH * mobile.scale / (MAP_HEIGHT * mobile.scale), MAP_WIDTH / MAP_HEIGHT);
});

test('toWorld round-trips screen coordinates through the camera transform', () => {
  const camera = new MapCamera(1200, 800);
  camera.zoomTo(1.75, 517, 263);
  camera.pan(-83, 47);

  for (const point of [
    { x: 0, y: 0 },
    { x: 517, y: 263 },
    { x: 1199.5, y: 799.25 },
    { x: -75, y: 1430 },
  ]) {
    const world = camera.toWorld(point.x, point.y);
    const screen = {
      x: camera.x + world.x * camera.scale,
      y: camera.y + world.y * camera.scale,
    };
    closePoint(screen, point, `round-trip for (${point.x}, ${point.y})`);
  }
});

test('zoomTo keeps the cursor anchor on the same world point', () => {
  const camera = new MapCamera(1200, 800);
  const cursor = { x: 731, y: 419 };
  const before = camera.toWorld(cursor.x, cursor.y);

  camera.zoomTo(2.25, cursor.x, cursor.y);

  close(camera.scale, 2.25);
  closePoint(camera.toWorld(cursor.x, cursor.y), before);
});

test('zooming to reciprocal absolute scales restores the original camera transform', () => {
  const camera = new MapCamera(1200, 800);
  const original = { x: camera.x, y: camera.y, scale: camera.scale };
  const cursor = { x: 284, y: 612 };

  camera.zoomTo(1.5, cursor.x, cursor.y);
  camera.zoomTo(original.scale, cursor.x, cursor.y);

  close(camera.scale, original.scale);
  close(camera.x, original.x);
  close(camera.y, original.y);
});

test('enforces fitScale as the minimum and maxScale as the maximum zoom', () => {
  const camera = new MapCamera(1200, 800);

  camera.zoomTo(camera.minScale - 1, 600, 400);
  close(camera.scale, camera.minScale);

  camera.zoomTo(camera.maxScale + 1, 600, 400);
  close(camera.scale, camera.maxScale);
  assert.equal(camera.maxScale, 64);
});

test('pan keeps fitted maps at an edge instead of snapping them back to center', () => {
  const fitted = new MapCamera(1200, 800);
  fitted.pan(250, -100);
  fitted.constrain();
  close(fitted.x, 0);
  close(fitted.y, 0);

  const zoomed = new MapCamera(1200, 800);
  zoomed.zoomTo(1, 600, 400);
  zoomed.x = 100;
  zoomed.y = -6000;
  zoomed.constrain();
  close(zoomed.x, 0);
  close(zoomed.y, 800 - MAP_HEIGHT);

  zoomed.pan(-250, 7000);
  zoomed.constrain();
  close(zoomed.x, -250);
  close(zoomed.y, 0);
});

test('resize refits a camera that was fitted before the resize', () => {
  const camera = new MapCamera(1200, 800);
  camera.resize(390, 844);

  close(camera.width, 390);
  close(camera.height, 844);
  close(camera.scale, (390 / MAP_WIDTH) * FIT_SCALE_FACTOR);
  close(camera.x, (390 - MAP_WIDTH * camera.scale) / 2);
  close(camera.y, (844 - MAP_HEIGHT * camera.scale) / 2);
});

test('resize preserves the world point at the viewport center for a zoomed camera', () => {
  const camera = new MapCamera(1200, 800);
  camera.zoomTo(1, 600, 400);
  camera.x = -2000;
  camera.y = -1800;
  const centerWorld = camera.toWorld(600, 400);

  camera.resize(1600, 900);

  close(camera.scale, 1);
  closePoint(camera.toWorld(800, 450), centerWorld);
  close(camera.x, -1800);
  close(camera.y, -1750);
});
