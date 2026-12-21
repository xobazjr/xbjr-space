"use client";

import { Icon } from "@/src/components/icon";
import styles from "./places.module.css";

type PlacePostData = { provider: string; providerPlaceId: string; name: string; category: string; address: string; latitude: number; longitude: number };

export function PlacePostCard({ place }: { place: PlacePostData }) {
  const [type, id] = place.providerPlaceId.split("/");
  const mapUrl = place.provider === "osm" && type === "pin"
    ? `https://www.openstreetmap.org/?mlat=${place.latitude}&mlon=${place.longitude}#map=17/${place.latitude}/${place.longitude}`
    : place.provider === "osm" && /^(node|way|relation)$/.test(type ?? "")
    ? `https://www.openstreetmap.org/${type}/${id}`
    : `https://www.google.com/maps/search/?api=1&query_place_id=${encodeURIComponent(place.providerPlaceId)}`;
  return <div className={styles.postPlaceCard}>
    <span className={styles.postPlaceIcon}><Icon name="map"/></span>
    <div className={styles.postPlaceCopy}>
      <b>{place.name || "สถานที่ที่แนะนำ"}</b>
      <small>{place.category === "other" ? "สถานที่" : categoryLabel(place.category)}{place.address ? ` · ${place.address}` : ""}</small>
      {place.provider === "osm" && <small className={styles.osmCredit}>ข้อมูล © OpenStreetMap contributors</small>}
    </div>
    <a href={mapUrl} target="_blank" rel="noreferrer" aria-label={`เปิดแผนที่ ${place.name}`}><Icon name="arrow"/></a>
  </div>;
}

function categoryLabel(category: string) {
  return ({ attraction: "ที่เที่ยว", mall: "ห้าง", cafe: "คาเฟ่", restaurant: "ร้านอาหาร", park: "สวน", other: "สถานที่" } as Record<string, string>)[category] ?? "สถานที่";
}
