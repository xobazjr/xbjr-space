"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";
import { MapPicker } from "./map-picker";
import { PLACE_CATEGORIES, type Coordinates, type PlaceResult } from "./types";
import styles from "./places.module.css";

type SearchResponse = { places?: PlaceResult[]; center?: Coordinates; error?: string };
const radii = [1, 3, 5, 10];
const PAGE_SIZE = 12;

export function PlacesExplorer() {
  const [query, setQuery] = useState("");
  const [center, setCenter] = useState<Coordinates | null>(null);
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [selected, setSelected] = useState<PlaceResult | null>(null);
  const [category, setCategory] = useState("all");
  const [radius, setRadius] = useState(3);
  const [view, setView] = useState<"list" | "map">("list");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchLabel, setSearchLabel] = useState("");
  const [lastSearch, setLastSearch] = useState<{ url: string; label: string } | null>(null);
  const [page, setPage] = useState(1);

  const pageCount = Math.ceil(places.length / PAGE_SIZE);
  const visiblePlaces = places.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  async function search(url: string, label: string) {
    setLastSearch({ url, label });
    setLoading(true); setError(""); setSearchLabel(label); setPage(1);
    try {
      const response = await fetch(url, { cache: "no-store" });
      const data = await response.json() as SearchResponse;
      if (!response.ok) throw new Error(data.error || "ค้นหาสถานที่ไม่สำเร็จ ลองอีกครั้งได้เลย");
      setPlaces(data.places ?? []);
      if (data.center) setCenter(data.center);
      setSelected(null);
      if (!data.places?.length) setError("ยังไม่พบสถานที่ ลองขยายรัศมีหรือเลือกหมวดอื่น");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "เชื่อมต่อบริการค้นหาสถานที่ไม่ได้");
    } finally { setLoading(false); }
  }

  async function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = query.trim();
    if (!value) { setError("พิมพ์ชื่อสถานที่หรือแลนด์มาร์กก่อนค้นหา"); return; }
    const params = new URLSearchParams({ q: value, radius: String(radius), category });
    if (center) { params.set("latitude", String(center.latitude)); params.set("longitude", String(center.longitude)); }
    await search(`/api/places/search?${params}`, value);
  }

  function findMe() {
    setError("");
    if (!navigator.geolocation) { setError("เบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง ใช้ช่องค้นหาหรือปักหมุดแทนได้"); return; }
    navigator.geolocation.getCurrentPosition(
      position => {
        const next = { latitude: position.coords.latitude, longitude: position.coords.longitude };
        setCenter(next);
        const params = new URLSearchParams({ latitude: String(next.latitude), longitude: String(next.longitude), radius: String(radius), category });
        void search(`/api/places/search?${params}`, "ตำแหน่งปัจจุบัน");
      },
      () => setError("ยังใช้ตำแหน่งไม่ได้ อนุญาต GPS หรือค้นหาชื่อสถานที่แทนได้"),
      { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 },
    );
  }

  function searchPinnedArea() {
    if (!center) return;
    const params = new URLSearchParams({ latitude: String(center.latitude), longitude: String(center.longitude), radius: String(radius), category });
    void search(`/api/places/search?${params}`, "บริเวณหมุดที่เลือก");
  }

  function chooseCategory(nextCategory: string) {
    setCategory(nextCategory);
    if (!center) return;
    const params = new URLSearchParams({ latitude: String(center.latitude), longitude: String(center.longitude), radius: String(radius), category: nextCategory });
    void search(`/api/places/search?${params}`, searchLabel || "บริเวณหมุดที่เลือก");
  }

  function chooseRadius(nextRadius: number) {
    setRadius(nextRadius);
    if (!center) return;
    const params = new URLSearchParams({ latitude: String(center.latitude), longitude: String(center.longitude), radius: String(nextRadius), category });
    void search(`/api/places/search?${params}`, searchLabel || "บริเวณหมุดที่เลือก");
  }

  function distanceLabel(meters?: number) {
    if (meters == null) return "";
    return meters < 1000 ? `${Math.round(meters)} ม.` : `${(meters / 1000).toFixed(1)} กม.`;
  }

  return <section className={styles.explorer}>
    <form className={styles.searchPanel} onSubmit={submitSearch}>
      <label className={styles.searchBox}><Icon name="search"/><span className={styles.srOnly}>ค้นหาสถานที่</span><input value={query} onChange={event => setQuery(event.currentTarget.value)} placeholder="ค้นหาสถานที่ เช่น BTS เอกมัย"/></label>
      <button className={styles.searchButton} disabled={loading}>{loading ? "กำลังค้นหา…" : "ค้นหา"}</button>
      <button type="button" className={styles.locationButton} onClick={findMe}><Icon name="map"/> ค้นหาใกล้ฉัน</button>
      <label className={styles.filterLabel}>รัศมี<select value={radius} onChange={event => chooseRadius(Number(event.currentTarget.value))}>{radii.map(value => <option key={value} value={value}>{value} กม.</option>)}</select></label>
    </form>
    <div className={styles.categoryRow} aria-label="หมวดหมู่สถานที่">{PLACE_CATEGORIES.map(item => <button key={item.id} type="button" className={category === item.id ? styles.categoryActive : ""} onClick={() => chooseCategory(item.id)}>{item.label}</button>)}</div>
    {error && <div className={styles.status} role="alert"><span>{error}</span>{lastSearch && <button type="button" onClick={() => void search(lastSearch.url, lastSearch.label)}>ลองอีกครั้ง</button>}</div>}
    {searchLabel && !error && <><p className={styles.searchSummary}>ผลลัพธ์ใกล้ <b>{searchLabel}</b> · ภายใน {radius} กม.</p><p className={styles.dataAttribution}>ข้อมูลสถานที่ © OpenStreetMap contributors</p></>}
    <div className={styles.resultsToolbar}><h2>{places.length ? `${places.length} สถานที่` : "เริ่มค้นหาสถานที่"}</h2><div className={styles.viewToggle} aria-label="รูปแบบผลการค้นหา"><button type="button" className={view === "list" ? styles.viewActive : ""} onClick={() => setView("list")}><Icon name="grid"/> รายการ</button><button type="button" className={view === "map" ? styles.viewActive : ""} onClick={() => setView("map")}><Icon name="map"/> แผนที่</button></div></div>
    {view === "map" && center && <div className={styles.mapSection}><MapPicker center={center} places={places} onCenterChange={setCenter} onSelectPlace={setSelected}/><div className={styles.mapFooter}><span>เลื่อนหมุดไปยังบริเวณที่ต้องการ</span><button type="button" onClick={searchPinnedArea} disabled={loading}>ค้นหาบริเวณนี้</button></div></div>}
    {!center && !places.length && <div className={styles.empty}><Icon name="map"/><h2>เลือกจุดเริ่มต้นเพื่อสำรวจ</h2><p>ใช้ตำแหน่งปัจจุบัน หรือค้นหาชื่อแลนด์มาร์ก เช่น BTS เอกมัย</p><button type="button" onClick={() => { setCenter({ latitude: 13.736717, longitude: 100.523186 }); setView("map"); }}>ปักหมุดบนแผนที่</button></div>}
    {view === "list" && places.length > 0 && <div className={styles.placeList}>{visiblePlaces.map(place => <PlaceCard key={`${place.provider}:${place.providerPlaceId}`} place={place} distance={distanceLabel(place.distanceMeters)} onSelect={() => setSelected(place)}/>)}</div>}
    {view === "map" && places.length > 0 && <div className={styles.mapResultList}>{visiblePlaces.map(place => <PlaceCard key={`${place.provider}:${place.providerPlaceId}`} place={place} distance={distanceLabel(place.distanceMeters)} onSelect={() => setSelected(place)}/>)}</div>}
    {pageCount > 1 && <nav className={styles.pagination} aria-label="เปลี่ยนหน้าผลลัพธ์"><button type="button" onClick={() => setPage(current => Math.max(1, current - 1))} disabled={page === 1}>ย้อนกลับ</button><span>หน้า {page} จาก {pageCount} · {((page - 1) * PAGE_SIZE) + 1}–{Math.min(page * PAGE_SIZE, places.length)} จาก {places.length}</span><button type="button" onClick={() => setPage(current => Math.min(pageCount, current + 1))} disabled={page === pageCount}>ถัดไป</button></nav>}
    {selected && <div className={styles.detailBackdrop} role="presentation" onClick={event => { if (event.target === event.currentTarget) setSelected(null); }}><section className={styles.detailCard} role="dialog" aria-modal="true" aria-labelledby="place-detail-name"><button type="button" className={styles.closeButton} onClick={() => setSelected(null)} aria-label="ปิดรายละเอียด">×</button><span className={styles.detailCategory}>{categoryLabel(selected.category)}</span><h2 id="place-detail-name">{selected.name}</h2><p>{selected.address || "ไม่มีที่อยู่เพิ่มเติม"}</p><div className={styles.detailActions}><a href={selected.mapUrl} target="_blank" rel="noreferrer">เปิดแผนที่ <Icon name="arrow"/></a><Link href={`/?placeData=${encodeURIComponent(JSON.stringify(selected))}`}>แชร์ลงโพสต์ <Icon name="share"/></Link></div></section></div>}
  </section>;
}

function PlaceCard({ place, distance, onSelect }: { place: PlaceResult; distance: string; onSelect: () => void }) {
  return <article className={styles.placeCard}>
    <button type="button" className={styles.placeIdentity} onClick={onSelect}>{place.photoUrl ? <img src={place.photoUrl} alt=""/> : <span className={styles.placeThumb}><Icon name="map"/></span>}<span><b>{place.name}</b><small>{categoryLabel(place.category)}{distance ? ` · ${distance}` : ""}</small><em>{place.address || "เปิดดูรายละเอียดสถานที่"}</em></span></button>
    <div className={styles.placeActions}><button type="button" onClick={onSelect}>รายละเอียด</button><a href={place.mapUrl} target="_blank" rel="noreferrer" aria-label={`เปิดแผนที่ ${place.name}`}><Icon name="arrow"/></a></div>
  </article>;
}

function categoryLabel(category: PlaceResult["category"]) {
  return ({ attraction: "ที่เที่ยว", mall: "ห้าง", cafe: "คาเฟ่", restaurant: "ร้านอาหาร", park: "สวน", other: "สถานที่" })[category];
}
