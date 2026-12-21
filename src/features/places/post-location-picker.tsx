"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { Icon } from "@/src/components/icon";
import { MapPicker } from "./map-picker";
import type { Coordinates, PlaceResult } from "./types";
import styles from "./places.module.css";

type SearchResponse = { places?: PlaceResult[]; center?: Coordinates | null; error?: string };
const defaultCenter: Coordinates = { latitude: 13.736717, longitude: 100.523186 };

function pinAt(point: Coordinates, name = "ตำแหน่งที่ปักหมุด"): PlaceResult {
  const latitude = Number(point.latitude.toFixed(6));
  const longitude = Number(point.longitude.toFixed(6));
  return {
    provider: "osm",
    providerPlaceId: `pin/${latitude.toFixed(6)},${longitude.toFixed(6)}`,
    name,
    category: "other",
    address: `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`,
    latitude,
    longitude,
    mapUrl: `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`,
    photoUrl: null,
  };
}

export function PostLocationPicker({ value, onChange, inputName = "placeData", toolbar = false }: { value: PlaceResult | null; onChange: (place: PlaceResult | null) => void; inputName?: string; toolbar?: boolean }) {
  const [open, setOpen] = useState(false);
  const [center, setCenter] = useState<Coordinates>(value ?? defaultCenter);
  const [places, setPlaces] = useState<PlaceResult[]>([]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const [gpsCentered, setGpsCentered] = useState(false);
  const manuallyMoved = useRef(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [panelStyle, setPanelStyle] = useState<CSSProperties>();

  useEffect(() => {
    if (!open || !toolbar) { setPanelStyle(undefined); return; }
    function positionPanel() {
      const trigger = triggerRef.current;
      if (!trigger || !window.matchMedia("(max-width: 760px)").matches) { setPanelStyle(undefined); return; }
      const rect = trigger.getBoundingClientRect();
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const viewportWidth = window.visualViewport?.width ?? window.innerWidth;
      const panelWidth = Math.min(390, viewportWidth - 24);
      const left = Math.min(Math.max(12, rect.left), viewportWidth - panelWidth - 12);
      const roomBelow = viewportHeight - rect.bottom - 96;
      if (roomBelow >= 220) {
        setPanelStyle({ position: "fixed", top: rect.bottom + 7, left, width: panelWidth, maxHeight: Math.min(560, roomBelow) });
      } else {
        const maxHeight = Math.max(180, Math.min(560, rect.top - 24));
        setPanelStyle({ position: "fixed", top: Math.max(12, rect.top - maxHeight - 7), left, width: panelWidth, maxHeight });
      }
    }
    positionPanel();
    window.addEventListener("resize", positionPanel);
    window.addEventListener("scroll", positionPanel, true);
    window.visualViewport?.addEventListener("resize", positionPanel);
    return () => {
      window.removeEventListener("resize", positionPanel);
      window.removeEventListener("scroll", positionPanel, true);
      window.visualViewport?.removeEventListener("resize", positionPanel);
    };
  }, [open, toolbar]);

  function locate(preserveManualMove = false) {
    setStatus("กำลังขอตำแหน่ง GPS…");
    if (!navigator.geolocation) { setStatus("อุปกรณ์นี้ไม่รองรับ GPS คุณยังเลื่อนหมุดหรือค้นหาสถานที่ได้"); return; }
    navigator.geolocation.getCurrentPosition(position => {
      const point = { latitude: position.coords.latitude, longitude: position.coords.longitude };
      if (preserveManualMove && manuallyMoved.current) { setStatus("แผนที่ยังอยู่ที่จุดที่คุณปักไว้ · กดตำแหน่ง GPS หากต้องการย้ายกลับ"); return; }
      manuallyMoved.current = false;
      setCenter(point);
      setGpsCentered(true);
      setStatus("จัดแผนที่ไว้ที่ตำแหน่ง GPS แล้ว · กดใช้หมุดนี้เพื่อแนบ หรือเลื่อนหมุดไปจุดอื่นได้");
    }, () => setStatus("ใช้ GPS ไม่ได้ อนุญาตตำแหน่งแล้วลองใหม่ หรือเลื่อนหมุดบนแผนที่ได้"), { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
  }

  function openPicker() {
    setOpen(current => !current);
    if (!open) {
      manuallyMoved.current = false;
      if (value) { setCenter(value); setGpsCentered(false); }
      else locate(true);
    }
  }

  async function search() {
    const term = query.trim();
    if (!term) { setStatus("พิมพ์ชื่อสถานที่ก่อนค้นหา"); return; }
    setLoading(true); setStatus("");
    try {
      const params = new URLSearchParams({ q: term, latitude: String(center.latitude), longitude: String(center.longitude), radius: "10", category: "all" });
      const response = await fetch(`/api/places/search?${params}`, { cache: "no-store" });
      const result = await response.json() as SearchResponse;
      if (!response.ok) throw new Error(result.error || "ค้นหาสถานที่ไม่ได้");
      const found = result.places ?? [];
      if (result.center) setCenter(result.center);
      setPlaces(found);
      setStatus(found.length ? `เลือกสถานที่จากผลการค้นหา หรือปักหมุดบนแผนที่ · พบ ${found.length} แห่ง` : "ยังไม่พบสถานที่ ลองคำค้นอื่นหรือปักหมุดบนแผนที่");
    } catch (reason) {
      setPlaces([]);
      setStatus(reason instanceof Error ? reason.message : "ค้นหาสถานที่ไม่ได้");
    } finally { setLoading(false); }
  }

  function selectPlace(place: PlaceResult) { onChange(place); setCenter(place); setOpen(false); setStatus(""); }
  function pinMapCenter() { onChange(pinAt(center, gpsCentered ? "ตำแหน่งปัจจุบัน" : "ตำแหน่งที่ปักหมุด")); setOpen(false); setStatus(""); }

  return <div className={`${styles.locationComposer} ${toolbar ? styles.locationComposerToolbar : ""}`}>
    <input type="hidden" name={inputName} value={value ? JSON.stringify(value) : ""}/>
    {!toolbar && value && <div className={styles.composerPlaceAttachment}><span aria-hidden="true"><Icon name="map"/></span><div><b>{value.name}</b><small>{value.address || "ตำแหน่งที่แนบกับโพสต์"}</small></div><button type="button" onClick={() => onChange(null)} aria-label="เอาสถานที่ออก">×</button></div>}
    <button ref={triggerRef} type="button" className={toolbar ? styles.locationToolbarButton : styles.locationButton} onClick={openPicker} aria-expanded={open} title={value ? `สถานที่: ${value.name}` : undefined}><Icon name="map"/><span>{value ? value.name : "เพิ่มสถานที่"}</span></button>
    {open && <section className={styles.locationComposerPanel} style={toolbar ? panelStyle : undefined} aria-label="เลือกสถานที่สำหรับโพสต์">
      <header><b>เลือกสถานที่ของโพสต์</b><button type="button" onClick={() => setOpen(false)} aria-label="ปิดตัวเลือกสถานที่">×</button></header>
      <div className={styles.locationSearch} role="search"><input value={query} onChange={event => setQuery(event.currentTarget.value)} onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => { if (event.key === "Enter") { event.preventDefault(); void search(); } }} placeholder="ค้นหาสถานที่ เช่น คาเฟ่หรือห้าง" aria-label="ค้นหาสถานที่"/><button type="button" onClick={() => void search()} disabled={loading}>{loading ? "ค้นหา…" : "ค้นหา"}</button></div>
      {status && <p className={styles.locationStatus} role="status">{status}</p>}
      <div className={styles.locationMapFrame}><MapPicker center={center} places={places} onCenterChange={point => { manuallyMoved.current = true; setGpsCentered(false); setCenter(point); }} onSelectPlace={selectPlace}/></div>
      {places.length > 0 && <div className={styles.locationResults}>{places.slice(0, 6).map(place => <button type="button" key={`${place.provider}:${place.providerPlaceId}`} onClick={() => selectPlace(place)}><b>{place.name}</b><small>{place.address || "สถานที่ใกล้เคียง"}</small></button>)}</div>}
      <footer><button type="button" className={styles.locationGpsButton} onClick={() => locate()}>ตำแหน่ง GPS</button><button type="button" className={styles.locationPinButton} onClick={pinMapCenter}>ใช้หมุดนี้</button></footer>
    </section>}
  </div>;
}
