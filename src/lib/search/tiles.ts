import type { Bounds, LatLng } from "../types";

const KM_PER_DEG_LAT = 110.574;

export function kmPerDegLng(lat: number): number {
  return 111.32 * Math.cos((lat * Math.PI) / 180);
}

export function boundsSizeKm(b: Bounds): { widthKm: number; heightKm: number } {
  const midLat = (b.north + b.south) / 2;
  return {
    widthKm: Math.abs(b.east - b.west) * kmPerDegLng(midLat),
    heightKm: Math.abs(b.north - b.south) * KM_PER_DEG_LAT,
  };
}

export function circleToBounds(center: LatLng, radiusKm: number): Bounds {
  const dLat = radiusKm / KM_PER_DEG_LAT;
  const dLng = radiusKm / Math.max(0.01, kmPerDegLng(center.lat));
  return {
    south: center.lat - dLat,
    north: center.lat + dLat,
    west: center.lng - dLng,
    east: center.lng + dLng,
  };
}

export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Split a rectangle into four quadrants. */
export function splitQuad(b: Bounds): Bounds[] {
  const midLat = (b.north + b.south) / 2;
  const midLng = (b.east + b.west) / 2;
  return [
    { south: midLat, west: b.west, north: b.north, east: midLng },
    { south: midLat, west: midLng, north: b.north, east: b.east },
    { south: b.south, west: b.west, north: midLat, east: midLng },
    { south: b.south, west: midLng, north: midLat, east: b.east },
  ];
}

/** Split into a rows x cols grid. */
export function grid(b: Bounds, rows: number, cols: number): Bounds[] {
  const out: Bounds[] = [];
  const dLat = (b.north - b.south) / rows;
  const dLng = (b.east - b.west) / cols;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      out.push({
        south: b.south + r * dLat,
        north: b.south + (r + 1) * dLat,
        west: b.west + c * dLng,
        east: b.west + (c + 1) * dLng,
      });
    }
  }
  return out;
}

export interface InitialTilingOptions {
  /** Target tile side length for the first pass (km). */
  targetTileKm?: number;
  /** Never create more than this many initial tiles. */
  maxTiles?: number;
}

/**
 * Initial tiling for an area. Small areas (a PIN code, a neighbourhood) are a single tile;
 * large areas (a state, a country) start as a coarse grid that is refined adaptively
 * wherever Google's 60-result cap is hit.
 */
export function initialTiles(b: Bounds, opts: InitialTilingOptions = {}): Bounds[] {
  const target = opts.targetTileKm ?? 40;
  const maxTiles = Math.max(1, opts.maxTiles ?? 64);
  const { widthKm, heightKm } = boundsSizeKm(b);
  let cols = Math.max(1, Math.ceil(widthKm / target));
  let rows = Math.max(1, Math.ceil(heightKm / target));
  while (rows * cols > maxTiles) {
    if (cols >= rows && cols > 1) cols--;
    else if (rows > 1) rows--;
    else break;
  }
  return grid(b, rows, cols);
}

export function tileDiagonalKm(b: Bounds): number {
  const { widthKm, heightKm } = boundsSizeKm(b);
  return Math.sqrt(widthKm ** 2 + heightKm ** 2);
}
