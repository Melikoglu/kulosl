export const MAP_WIDTH = 6400;
export const MAP_HEIGHT = 5473;
export const FIT_SCALE_FACTOR = 0.62;

/** All positions are screen pixels; scale is screen pixels per source-image pixel. */
export class MapCamera {
  constructor(width, height) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.x = 0;
    this.y = 0;
    this.scale = 1;
    this.fit();
  }

  get fitScale() {
    return Math.min(this.width / MAP_WIDTH, this.height / MAP_HEIGHT) * FIT_SCALE_FACTOR;
  }

  get minScale() {
    // Never show a shrunken "mini map"; fit is the smallest useful map view.
    return this.fitScale;
  }

  get maxScale() {
    return Math.max(64, this.fitScale);
  }

  fit() {
    this.scale = this.fitScale;
    this.x = (this.width - MAP_WIDTH * this.scale) / 2;
    this.y = (this.height - MAP_HEIGHT * this.scale) / 2;
  }

  toWorld(x, y) {
    return { x: (x - this.x) / this.scale, y: (y - this.y) / this.scale };
  }

  /** Keep the same world point beneath the pointer or pinch midpoint. */
  zoomTo(scale, x, y) {
    const world = this.toWorld(x, y);
    this.scale = Math.min(this.maxScale, Math.max(this.minScale, scale));
    this.x = x - world.x * this.scale;
    this.y = y - world.y * this.scale;
  }

  pan(dx, dy) {
    this.x += dx;
    this.y += dy;
  }

  /** Clamp after a gesture, not during it, while allowing a fitted map to rest at an edge. */
  constrain() {
    const constrainAxis = (offset, extent, viewport) => {
      if (extent <= viewport) return Math.min(0, Math.max(viewport - extent, offset));
      return Math.min(0, Math.max(viewport - extent, offset));
    };
    this.x = constrainAxis(this.x, MAP_WIDTH * this.scale, this.width);
    this.y = constrainAxis(this.y, MAP_HEIGHT * this.scale, this.height);
  }

  resize(width, height) {
    const wasFitted = Math.abs(this.scale / this.fitScale - 1) < 0.0001;
    const center = this.toWorld(this.width / 2, this.height / 2);
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    if (wasFitted) {
      this.fit();
      return;
    }
    this.scale = Math.min(this.maxScale, Math.max(this.minScale, this.scale));
    this.x = this.width / 2 - center.x * this.scale;
    this.y = this.height / 2 - center.y * this.scale;
  }
}
