"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import type { Coordinates, PlaceResult } from "./types";
import styles from "./places.module.css";

const TILE_SIZE = 256;
function toWorld({ latitude, longitude }: Coordinates, zoom: number) {
  const size = TILE_SIZE * 2 ** zoom;
  const lat = Math.max(-85.0511, Math.min(85.0511, latitude)) * Math.PI / 180;
  return { x: (longitude + 180) / 360 * size, y: (1 - Math.asinh(Math.tan(lat)) / Math.PI) / 2 * size };
}
function fromWorld(x: number, y: number, zoom: number): Coordinates {
  const size = TILE_SIZE * 2 ** zoom;
  const wrappedX = ((x % size) + size) % size;
  return { latitude: Math.atan(Math.sinh(Math.PI * (1 - 2 * y / size))) * 180 / Math.PI, longitude: wrappedX / size * 360 - 180 };
}

export function MapPicker({ center, places, onCenterChange, onSelectPlace }: { center: Coordinates; places: PlaceResult[]; onCenterChange: (value: Coordinates) => void; onSelectPlace: (place: PlaceResult) => void }) {
  const frame = useRef<HTMLDivElement>(null);
  const dragStart = useRef<{ x: number; y: number; world: { x: number; y: number }; moved: boolean } | null>(null);
  const [zoom, setZoom] = useState(14);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const [tileError, setTileError] = useState(false);
  const [size, setSize] = useState({ width: 900, height: 440 });
  const worldCenter = toWorld(center, zoom);
  const tiles = useMemo(() => {
    const cols = Math.ceil(size.width / TILE_SIZE) + 2;
    const rows = Math.ceil(size.height / TILE_SIZE) + 2;
    const startX = Math.floor(worldCenter.x / TILE_SIZE) - Math.floor(cols / 2);
    const startY = Math.floor(worldCenter.y / TILE_SIZE) - Math.floor(rows / 2);
    const count = 2 ** zoom;
    const result: { key: string; x: number; y: number; left: number; top: number }[] = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
      const rawX = startX + col, y = startY + row;
      if (y < 0 || y >= count) continue;
      const x = ((rawX % count) + count) % count;
      result.push({ key: `${zoom}/${x}/${y}`, x, y, left: rawX * TILE_SIZE - worldCenter.x + size.width / 2, top: y * TILE_SIZE - worldCenter.y + size.height / 2 });
    }
    return result;
  }, [size.height, size.width, worldCenter.x, worldCenter.y, zoom]);

  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if ((event.target as HTMLElement).closest("button")) return;
    const element = frame.current;
    if (!element) return;
    element.setPointerCapture(event.pointerId);
    dragStart.current = { x: event.clientX, y: event.clientY, world: toWorld(center, zoom), moved: false };
  }
  function onPointerMove(event: PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start) return;
    const x = event.clientX - start.x, y = event.clientY - start.y;
    if (Math.abs(x) + Math.abs(y) > 4) start.moved = true;
    setDrag({ x, y });
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = dragStart.current;
    if (!start) return;
    const x = event.clientX - start.x, y = event.clientY - start.y;
    dragStart.current = null;
    setDrag({ x: 0, y: 0 });
    if (start.moved) onCenterChange(fromWorld(start.world.x - x, start.world.y - y, zoom));
  }
  function changeZoom(amount: number) {
    setZoom(value => Math.max(11, Math.min(18, value + amount)));
    setTileError(false);
  }

  return <div className={styles.mapFrame}>
    <div ref={frame} className={styles.mapCanvas} aria-label="แผนที่ OpenStreetMap ลากเพื่อเลื่อนจุดค้นหา" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
      <div className={styles.tileLayer} style={{ width: size.width, height: size.height, transform: `translate(${drag.x}px,${drag.y}px)` }}>
        {tiles.map(tile => <img key={tile.key} className={styles.mapTile} src={`https://tile.openstreetmap.org/${tile.key}.png`} alt="" draggable={false} onError={() => setTileError(true)} style={{ left: tile.left, top: tile.top }}/>) }
        {places.map(place => {
          const point = toWorld(place, zoom);
          return <button key={`${place.providerPlaceId}-${zoom}`} type="button" className={styles.placeMarker} style={{ left: point.x - worldCenter.x + size.width / 2, top: point.y - worldCenter.y + size.height / 2 }} onPointerDown={event => event.stopPropagation()} onClick={() => onSelectPlace(place)} aria-label={`ดู ${place.name}`}>•</button>;
        })}
      </div>
      <span className={styles.centerPin} aria-hidden="true"><span/></span>
      <div className={styles.zoomControls}><button type="button" onClick={() => changeZoom(1)} aria-label="ขยายแผนที่">+</button><button type="button" onClick={() => changeZoom(-1)} aria-label="ย่อแผนที่">−</button></div>
      <div className={styles.mapHint}>{tileError ? "แผนที่บางส่วนโหลดไม่สำเร็จ" : "ลากแผนที่เพื่อย้ายหมุด"}</div>
      <a className={styles.mapAttribution} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a>
    </div>
    <MapResizeTarget frame={frame} onResize={setSize}/>
  </div>;
}

function MapResizeTarget({ frame, onResize }: { frame: React.RefObject<HTMLDivElement | null>; onResize: (size: { width: number; height: number }) => void }) {
  useEffect(() => {
    const element = frame.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(entries => {
      const rect = entries[0]?.contentRect;
      if (rect) onResize({ width: rect.width, height: rect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [frame, onResize]);
  return null;
}
