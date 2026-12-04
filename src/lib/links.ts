import type { Place } from "./types";

export function telLink(p: Pick<Place, "phone" | "intlPhone">): string | null {
  const n = p.intlPhone || p.phone;
  return n ? `tel:${n.replace(/[^\d+]/g, "")}` : null;
}

export function whatsappLink(p: Pick<Place, "intlPhone">): string | null {
  if (!p.intlPhone) return null;
  const digits = p.intlPhone.replace(/\D/g, "");
  return digits.length >= 8 ? `https://wa.me/${digits}` : null;
}

export function directionsLink(p: Pick<Place, "id" | "lat" | "lng" | "name" | "address">): string {
  const params = new URLSearchParams({ api: "1" });
  if (p.lat != null && p.lng != null) params.set("destination", `${p.lat},${p.lng}`);
  else params.set("destination", [p.name, p.address].filter(Boolean).join(", "));
  params.set("destination_place_id", p.id);
  return `https://www.google.com/maps/dir/?${params}`;
}

export function mapsLink(p: Pick<Place, "id" | "mapsUri" | "name">): string {
  if (p.mapsUri) return p.mapsUri;
  const params = new URLSearchParams({ api: "1", query: p.name, query_place_id: p.id });
  return `https://www.google.com/maps/search/?${params}`;
}
