export type Coordinates = { latitude: number; longitude: number };

export type PlaceCategory = "attraction" | "mall" | "cafe" | "restaurant" | "park" | "other";

export type PlaceResult = Coordinates & {
  provider: "osm" | "google";
  providerPlaceId: string;
  name: string;
  category: PlaceCategory;
  address: string;
  mapUrl: string;
  photoUrl: string | null;
  distanceMeters?: number;
};

export const PLACE_CATEGORIES: { id: PlaceCategory | "all"; label: string }[] = [
  { id: "all", label: "ทั้งหมด" },
  { id: "attraction", label: "ที่เที่ยว" },
  { id: "mall", label: "ห้าง" },
  { id: "cafe", label: "คาเฟ่" },
  { id: "restaurant", label: "ร้านอาหาร" },
  { id: "park", label: "สวน" },
];
