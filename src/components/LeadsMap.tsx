"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, Rectangle, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { LatLngBoundsExpression, PathOptions } from "leaflet";
import type { Bounds, Lead, SearchTile } from "@/lib/types";

const box = (b: Bounds): LatLngBoundsExpression => [
  [b.south, b.west],
  [b.north, b.east],
];

/**
 * While a search runs, frame the whole search area so the map holds still as leads arrive.
 * Otherwise frame the leads, re-fitting only when their number changes.
 */
function FitBounds({ leads, area }: { leads: Lead[]; area: Bounds | null }) {
  const map = useMap();
  const key = area ? `area:${area.south},${area.west},${area.north},${area.east}` : `leads:${leads.length}`;
  useEffect(() => {
    if (area) {
      map.fitBounds(box(area), { padding: [20, 20], maxZoom: 16 });
      return;
    }
    const pts = leads.filter((l) => l.lat != null && l.lng != null).map((l) => [l.lat!, l.lng!] as [number, number]);
    if (!pts.length) return;
    if (pts.length === 1) map.setView(pts[0], 15);
    else map.fitBounds(pts as LatLngBoundsExpression, { padding: [30, 30], maxZoom: 16 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

/** Leaflet only watches the window size; redraw when the map's own box changes (e.g. switching to the full-width map view). */
function TrackSize() {
  const map = useMap();
  useEffect(() => {
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(map.getContainer());
    return () => ro.disconnect();
  }, [map]);
  return null;
}

/** Bounding box of the top-level tiles, i.e. the whole search area. */
function searchArea(tiles: SearchTile[]): Bounds | null {
  const top = tiles.filter((t) => t.depth === 0);
  if (!top.length) return null;
  return {
    south: Math.min(...top.map((t) => t.bounds.south)),
    west: Math.min(...top.map((t) => t.bounds.west)),
    north: Math.max(...top.map((t) => t.bounds.north)),
    east: Math.max(...top.map((t) => t.bounds.east)),
  };
}

function tileStyle(t: SearchTile, live: boolean): PathOptions {
  const base: PathOptions = { weight: 1 };
  if (t.status === "scanning") return { ...base, color: "#2563eb", weight: 2, opacity: 1, fillColor: "#3b82f6", fillOpacity: 0.18 };
  if (t.status === "queued") return { ...base, color: "#334155", weight: 1.5, opacity: live ? 0.75 : 0.3, dashArray: "5 5", fillOpacity: 0 };
  // done: once the search finishes, coverage fades back so the leads stand out
  return { ...base, color: "#2563eb", opacity: live ? 0.6 : 0.2, fillColor: "#2563eb", fillOpacity: live ? 0.12 : 0.03 };
}

function TileLegend() {
  return (
    <div className="pointer-events-none absolute right-2 top-2 z-[500] flex gap-3 rounded-md bg-white/90 px-2.5 py-1.5 text-[11px] text-slate-600 shadow-sm">
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] border-2 border-blue-600 bg-blue-500/20" /> Scanning
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] border border-blue-600/50 bg-blue-600/10" /> Covered
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2.5 rounded-[2px] border border-dashed border-slate-500" /> Queued
      </span>
    </div>
  );
}

export default function LeadsMap({
  leads,
  selectedId,
  onSelect,
  tiles = [],
  live = false,
}: {
  leads: Lead[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** Search coverage; split tiles are not drawn because their four children cover them. */
  tiles?: SearchTile[];
  /** The search is still running. */
  live?: boolean;
}) {
  const withPos = leads.filter((l) => l.lat != null && l.lng != null);
  const area = live ? searchArea(tiles) : null;
  return (
    <div className="relative h-full w-full">
      <MapContainer center={[20.6, 78.9]} zoom={5} className="h-full w-full rounded-lg" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <TrackSize />
        <FitBounds leads={withPos} area={area} />
        {tiles.map((t, i) =>
          t.status === "split" ? null : (
            // className/interactive only take effect when the layer is created, so they are props, not pathOptions.
            <Rectangle key={`tile-${i}`} bounds={box(t.bounds)} className="map-tile" interactive={false} pathOptions={tileStyle(t, live)} />
          ),
        )}
        {/* A separate layer so the glow starts when a tile starts and disappears when it finishes. */}
        {tiles.map((t, i) =>
          t.status === "scanning" ? (
            <Rectangle
              key={`scan-${i}`}
              bounds={box(t.bounds)}
              className="map-tile-scanning"
              interactive={false}
              pathOptions={{ color: "#2563eb", weight: 3, fillColor: "#3b82f6", fillOpacity: 0.12 }}
            />
          ) : null,
        )}
        {withPos.map((l) => {
          const sel = l.id === selectedId;
          return (
            <CircleMarker
              key={l.id}
              center={[l.lat!, l.lng!]}
              radius={sel ? 9 : 6}
              className="lead-pin"
              pathOptions={{
                color: "#ffffff",
                weight: 2,
                fillColor: sel ? "#eb6834" : "#2a78d6",
                fillOpacity: 0.95,
              }}
              eventHandlers={{ click: () => onSelect(l.id) }}
            >
              <Tooltip direction="top" offset={[0, -6]}>
                <div className="text-xs">
                  <b>{l.name}</b>
                  <br />
                  {l.category}
                  {l.rating != null && ` · ★ ${l.rating.toFixed(1)} (${l.reviewCount ?? 0})`}
                </div>
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
      {live && tiles.length > 0 && <TileLegend />}
    </div>
  );
}
