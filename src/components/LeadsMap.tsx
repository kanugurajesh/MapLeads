"use client";

import { useEffect } from "react";
import { CircleMarker, MapContainer, TileLayer, Tooltip, useMap } from "react-leaflet";
import type { LatLngBoundsExpression } from "leaflet";
import type { Lead } from "@/lib/types";

function FitBounds({ leads }: { leads: Lead[] }) {
  const map = useMap();
  const key = leads.length;
  useEffect(() => {
    const pts = leads.filter((l) => l.lat != null && l.lng != null).map((l) => [l.lat!, l.lng!] as [number, number]);
    if (!pts.length) return;
    if (pts.length === 1) map.setView(pts[0], 15);
    else map.fitBounds(pts as LatLngBoundsExpression, { padding: [30, 30], maxZoom: 16 });
    // re-fit only when the number of points changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map]);
  return null;
}

export default function LeadsMap({
  leads,
  selectedId,
  onSelect,
}: {
  leads: Lead[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const withPos = leads.filter((l) => l.lat != null && l.lng != null);
  return (
    <MapContainer center={[20.6, 78.9]} zoom={5} className="h-full w-full rounded-lg" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds leads={withPos} />
      {withPos.map((l) => {
        const sel = l.id === selectedId;
        return (
          <CircleMarker
            key={l.id}
            center={[l.lat!, l.lng!]}
            radius={sel ? 9 : 6}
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
  );
}
