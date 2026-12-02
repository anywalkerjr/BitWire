import { CircuitNode, getNodeDimensions, Point } from './graphEngine';

export interface ViewportState {
  panX: number;
  panY: number;
  zoom: number;
}

export const MIN_ZOOM = 0.5;
export const MAX_ZOOM = 1.0;
export const ZOOM_STEP = 0.1;
export const WHEEL_ZOOM_STEP = 0.05;

export const DEFAULT_VIEWPORT: ViewportState = {
  panX: 0,
  panY: 0,
  zoom: 1,
};

/** Clamps zoom strictly to [0.5, 1.0] and rounds to 2 decimal places to avoid float drift. */
export function clampZoom(zoom: number): number {
  const clamped = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, zoom));
  return Math.round(clamped * 100) / 100;
}

/**
 * Converts browser client coordinates into canvas world coordinates:
 * world = (client - canvasRectOrigin - pan) / zoom
 */
export function screenToWorld(
  clientPt: Point,
  canvasRect: { left: number; top: number },
  viewport: ViewportState
): Point {
  return {
    x: (clientPt.x - canvasRect.left - viewport.panX) / viewport.zoom,
    y: (clientPt.y - canvasRect.top - viewport.panY) / viewport.zoom,
  };
}

/** Converts canvas world coordinates back to browser client coordinates. */
export function worldToScreen(
  worldPt: Point,
  canvasRect: { left: number; top: number },
  viewport: ViewportState
): Point {
  return {
    x: worldPt.x * viewport.zoom + viewport.panX + canvasRect.left,
    y: worldPt.y * viewport.zoom + viewport.panY + canvasRect.top,
  };
}

/**
 * Zooms the viewport to `targetZoom` (clamped to [0.5, 1.0]) while keeping
 * the world coordinate beneath `localAnchor` (canvas-relative px) stationary.
 */
export function zoomViewportAtPoint(
  viewport: ViewportState,
  targetZoom: number,
  localAnchor: Point
): ViewportState {
  const nextZoom = clampZoom(targetZoom);
  if (nextZoom === viewport.zoom) return viewport;

  const worldX = (localAnchor.x - viewport.panX) / viewport.zoom;
  const worldY = (localAnchor.y - viewport.panY) / viewport.zoom;

  return {
    zoom: nextZoom,
    panX: Math.round(localAnchor.x - worldX * nextZoom),
    panY: Math.round(localAnchor.y - worldY * nextZoom),
  };
}

/**
 * Computes a viewport that cleanly frames all current nodes within the visible canvas,
 * strictly clamped to zoom <= 1.0 and >= 0.5, with HUD clearance at top & bottom-right.
 */
export function computeFitViewport(
  nodes: readonly CircuitNode[],
  canvasWidth: number,
  canvasHeight: number,
  hasTestSuite: boolean
): ViewportState {
  if (nodes.length === 0 || canvasWidth <= 0 || canvasHeight <= 0) {
    return DEFAULT_VIEWPORT;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of nodes) {
    const dims = getNodeDimensions(node);
    minX = Math.min(minX, node.x - 16);
    minY = Math.min(minY, node.y);
    maxX = Math.max(maxX, node.x + dims.width + 16);
    maxY = Math.max(maxY, node.y + dims.height);
  }

  const padLeft = 48;
  const padRight = 48;
  const padTop = hasTestSuite ? 128 : 84;
  const padBottom = 64;

  const availW = Math.max(200, canvasWidth - padLeft - padRight);
  const availH = Math.max(160, canvasHeight - padTop - padBottom);

  const boundsW = Math.max(1, maxX - minX);
  const boundsH = Math.max(1, maxY - minY);

  const rawZoom = Math.min(availW / boundsW, availH / boundsH, MAX_ZOOM);
  const zoom = clampZoom(rawZoom);

  // If everything already fits comfortably at 100% inside the unpanned default view, snap cleanly to default
  if (
    zoom === MAX_ZOOM &&
    minX >= 16 &&
    maxX <= canvasWidth - 16 &&
    minY >= padTop - 24 &&
    maxY <= canvasHeight - 24
  ) {
    return DEFAULT_VIEWPORT;
  }

  const centerWorldX = (minX + maxX) / 2;
  const centerWorldY = (minY + maxY) / 2;
  const targetCenterX = padLeft + availW / 2;
  const targetCenterY = padTop + availH / 2;

  return {
    zoom,
    panX: Math.round(targetCenterX - centerWorldX * zoom),
    panY: Math.round(targetCenterY - centerWorldY * zoom),
  };
}
