import "server-only";
import type { Coordinates, PlaceCategory, PlaceResult } from "@/src/features/places/types";

type PhotonFeature = {
  properties?: {
    osm_type?: PhotonOsmType;
    osm_id?: number;
    osm_key?: string;
    osm_value?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    city?: string;
    county?: string;
    state?: string;
    countrycode?: string;
  };
  geometry?: { coordinates?: [number, number] };
};
type PhotonResponse = { features?: PhotonFeature[]; message?: string };
type PhotonOsmType = "N" | "W" | "R" | "node" | "way" | "relation";

const PHOTON_URL = "https://photon.komoot.io";
const USER_AGENT = "XBJR-Space/0.1 (places discovery)";
const cache = new Map<string, { expiresAt: number; value: unknown }>();
const inflight = new Map<string, Promise<unknown>>();
let geocodeQueue: Promise<void> = Promise.resolve();
let lastGeocodeAt = 0;

function cached<T>(key: string): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt < Date.now()) { cache.delete(key); return undefined; }
  return entry.value as T;
}

function remember(key: string, value: unknown, ttlMs: number) {
  cache.set(key, { expiresAt: Date.now() + ttlMs, value });
  if (cache.size > 500) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
}

async function photon(url: URL): Promise<PhotonResponse> {
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(8000), cache: "no-store" });
  if (!response.ok) throw new Error(`Photon returned ${response.status}`);
  const data = await response.json() as PhotonResponse;
  if (!Array.isArray(data.features)) throw new Error("Photon returned an invalid response");
  return data;
}

async function geocode(query: string, around?: Coordinates): Promise<Coordinates | null> {
  const normalized = query.trim().toLocaleLowerCase("th-TH");
  const key = `geocode:${normalized}:${around ? `${around.latitude.toFixed(2)},${around.longitude.toFixed(2)}` : ""}`;
  const previous = cached<Coordinates | null>(key);
  if (previous !== undefined) return previous;
  const pending = inflight.get(key) as Promise<Coordinates | null> | undefined;
  if (pending) return pending;

  const task = geocodeQueue.then(async () => {
    const wait = Math.max(0, 1100 - (Date.now() - lastGeocodeAt));
    if (wait) await new Promise(resolve => setTimeout(resolve, wait));
    lastGeocodeAt = Date.now();
    const url = new URL("/api", PHOTON_URL);
    url.searchParams.set("q", query.slice(0, 120));
    url.searchParams.set("limit", "1");
    url.searchParams.set("countrycode", "TH");
    if (around) {
      url.searchParams.set("lat", String(around.latitude));
      url.searchParams.set("lon", String(around.longitude));
      url.searchParams.set("zoom", "11");
      url.searchParams.set("location_bias_scale", "0.15");
    }
    const data = await photon(url);
    const point = data.features?.[0]?.geometry?.coordinates;
    const coordinates = point && Number.isFinite(point[0]) && Number.isFinite(point[1])
      ? { longitude: point[0], latitude: point[1] } : null;
    remember(key, coordinates, 30 * 60 * 1000);
    return coordinates;
  });
  inflight.set(key, task);
  geocodeQueue = task.then(() => undefined, () => undefined);
  try { return await task; } finally { inflight.delete(key); }
}

function distanceBetween(a: Coordinates, b: Coordinates) {
  const radians = (value: number) => value * Math.PI / 180;
  const dLat = radians(b.latitude - a.latitude), dLng = radians(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.latitude)) * Math.cos(radians(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function categoryFromTags(key: string, value: string): PlaceCategory {
  if (key === "shop" && ["mall", "department_store"].includes(value)) return "mall";
  if (key === "amenity" && value === "cafe") return "cafe";
  if (key === "amenity" && ["restaurant", "food_court"].includes(value)) return "restaurant";
  if (key === "leisure" && ["park", "garden"].includes(value)) return "park";
  if ((key === "tourism" && ["attraction", "museum", "gallery", "zoo", "theme_park", "viewpoint"].includes(value)) || (key === "amenity" && value === "museum") || (key === "leisure" && value === "amusement_park")) return "attraction";
  return "other";
}

function osmType(type: PhotonOsmType | undefined) {
  if (type === "N" || type === "node") return "node";
  if (type === "W" || type === "way") return "way";
  if (type === "R" || type === "relation") return "relation";
  return null;
}

function normalize(feature: PhotonFeature, center: Coordinates): PlaceResult | null {
  const properties = feature.properties;
  const coordinates = feature.geometry?.coordinates;
  const type = osmType(properties?.osm_type);
  if (!properties || !coordinates || !type || !properties.osm_id || !properties.name) return null;
  const latitude = coordinates[1], longitude = coordinates[0];
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  const category = categoryFromTags(properties.osm_key ?? "", properties.osm_value ?? "");
  if (category === "other") return null;
  const address = [properties.housenumber, properties.street, properties.district, properties.city || properties.county, properties.state].filter(Boolean).join(" ");
  return {
    provider: "osm",
    providerPlaceId: `${type}/${properties.osm_id}`,
    name: properties.name.slice(0, 240),
    category,
    address: address.slice(0, 500),
    latitude,
    longitude,
    mapUrl: `https://www.openstreetmap.org/${type}/${properties.osm_id}`,
    photoUrl: null,
    distanceMeters: distanceBetween(center, { latitude, longitude }),
  };
}

const categoryTags: Record<PlaceCategory, string[]> = {
  attraction: ["tourism", "amenity:museum", "leisure:amusement_park"],
  mall: ["shop:mall", "shop:department_store"],
  cafe: ["amenity:cafe"],
  restaurant: ["amenity:restaurant", "amenity:food_court"],
  park: ["leisure:park", "leisure:garden"],
  other: [],
};

async function nearby(center: Coordinates, radiusKm: number, category: PlaceCategory | "all") {
  const cacheKey = `nearby:${center.latitude.toFixed(3)},${center.longitude.toFixed(3)}:${radiusKm}:${category}`;
  const resultCached = cached<PlaceResult[]>(cacheKey);
  if (resultCached) return resultCached;
  const pending = inflight.get(cacheKey) as Promise<PlaceResult[]> | undefined;
  if (pending) return pending;

  const task = (async () => {
    const url = new URL("/reverse", PHOTON_URL);
    url.searchParams.set("lat", String(center.latitude));
    url.searchParams.set("lon", String(center.longitude));
    url.searchParams.set("radius", String(radiusKm));
    url.searchParams.set("limit", "50");
    const tags = category === "all" ? Object.values(categoryTags).flat() : categoryTags[category];
    for (const tag of tags) url.searchParams.append("osm_tag", tag);
    const data = await photon(url);
    const places = (data.features ?? []).map(feature => normalize(feature, center)).filter((place): place is PlaceResult => {
      if (!place || (place.distanceMeters ?? Infinity) > radiusKm * 1000) return false;
      return category === "all" || place.category === category;
    }).sort((a, b) => (a.distanceMeters ?? 0) - (b.distanceMeters ?? 0));
    remember(cacheKey, places, 10 * 60 * 1000);
    return places;
  })();
  inflight.set(cacheKey, task);
  try { return await task; } finally { inflight.delete(cacheKey); }
}

export async function searchPlaces({ query, origin, radiusKm, category }: { query?: string; origin?: Coordinates; radiusKm: number; category: PlaceCategory | "all" }) {
  let center = origin;
  if (query?.trim()) {
    center = await geocode(query.trim(), origin) ?? undefined;
    if (!center) return { center: origin ?? null, places: [] };
  }
  if (!center) throw new Error("เลือกตำแหน่งปัจจุบันหรือค้นหาชื่อสถานที่ก่อน");
  const places = await nearby(center, radiusKm, category);
  return { center, places };
}

export function validatePlace(value: unknown): PlaceResult | null {
  if (!value || typeof value !== "object") return null;
  const place = value as Partial<PlaceResult>;
  const osmId = typeof place.providerPlaceId === "string" && /^(node|way|relation)\/\d+$/.test(place.providerPlaceId);
  const pinnedCoordinates = typeof place.providerPlaceId === "string" && /^pin\/-?\d+\.\d{6},-?\d+\.\d{6}$/.test(place.providerPlaceId);
  if (place.provider !== "osm" || (!osmId && !pinnedCoordinates)) return null;
  if (typeof place.name !== "string" || !place.name.trim() || place.name.length > 240) return null;
  if (!place.category || !["attraction", "mall", "cafe", "restaurant", "park", "other"].includes(place.category)) return null;
  if (!Number.isFinite(place.latitude) || !Number.isFinite(place.longitude) || Math.abs(place.latitude!) > 90 || Math.abs(place.longitude!) > 180) return null;
  const [type, id] = place.providerPlaceId.split("/");
  const mapUrl = pinnedCoordinates
    ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}`
    : `https://www.openstreetmap.org/${type}/${id}`;
  return {
    provider: "osm", providerPlaceId: place.providerPlaceId, name: place.name.trim(), category: place.category,
    address: typeof place.address === "string" ? place.address.slice(0, 500) : "",
    latitude: place.latitude!, longitude: place.longitude!,
    mapUrl, photoUrl: null,
  };
}
