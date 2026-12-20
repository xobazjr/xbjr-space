import { NextResponse } from "next/server";
import { currentUser } from "@/src/lib/auth";
import { searchPlaces } from "@/src/server/services/places";
import type { PlaceCategory } from "@/src/features/places/types";

const categories = new Set<PlaceCategory | "all">(["all", "attraction", "mall", "cafe", "restaurant", "park"]);

export async function GET(request: Request) {
  if (!(await currentUser())) return NextResponse.json({ error: "กรุณาเข้าสู่ระบบก่อนค้นหาสถานที่" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const query = (params.get("q") ?? "").trim().slice(0, 120);
  const rawLatitude = params.get("latitude"), rawLongitude = params.get("longitude");
  const latitude = rawLatitude === null ? undefined : Number(rawLatitude);
  const longitude = rawLongitude === null ? undefined : Number(rawLongitude);
  const radiusKm = Number(params.get("radius") ?? "3");
  const rawCategory = params.get("category") ?? "all";
  if ((rawLatitude !== null || rawLongitude !== null) && (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude!) > 90 || Math.abs(longitude!) > 180)) return NextResponse.json({ error: "พิกัดไม่ถูกต้อง" }, { status: 400 });
  if (![1, 3, 5, 10].includes(radiusKm) || !categories.has(rawCategory as PlaceCategory | "all")) return NextResponse.json({ error: "ตัวกรองการค้นหาไม่ถูกต้อง" }, { status: 400 });
  try {
    const result = await searchPlaces({ query, ...(latitude !== undefined && longitude !== undefined ? { origin: { latitude, longitude } } : {}), radiusKm, category: rawCategory as PlaceCategory | "all" });
    return NextResponse.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const message = error instanceof Error ? error.message : "ค้นหาสถานที่ไม่สำเร็จ";
    const status = message.includes("เลือกตำแหน่ง") ? 400 : 502;
    return NextResponse.json({ error: status === 502 ? "บริการข้อมูล OpenStreetMap ตอบกลับไม่ได้ ลองใหม่อีกครั้ง" : message }, { status });
  }
}
