"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/src/components/icon";

export type ViewerShort = { id: string; url: string; altText: string; post: { body: string } };
export function ShortsViewer({ shorts, initialId, returnTo }: { shorts: ViewerShort[]; initialId: string; returnTo: string }) {
  const start = Math.max(0, shorts.findIndex(short => short.id === initialId));
  const [active, setActive] = useState(start);
  const refs = useRef<Array<HTMLVideoElement | null>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { const frame = requestAnimationFrame(() => { const container = scrollRef.current; if (container) container.scrollTo({ top: start * container.clientHeight }); }); return () => cancelAnimationFrame(frame); }, [start]);
  useEffect(() => {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => {
      const index = Number((entry.target as HTMLElement).dataset.index);
      const video = refs.current[index];
      if (entry.isIntersecting && entry.intersectionRatio >= .65) { setActive(index); void video?.play().catch(() => {}); }
      else video?.pause();
    }), { threshold: [.25, .65, .9] });
    refs.current.forEach(video => { if (video) observer.observe(video); });
    return () => observer.disconnect();
  }, [shorts.length]);
  useEffect(() => { refs.current.forEach(video => { if (video) video.muted = true; }); }, [active]);

  return <main className="shortsViewer"><Link className="viewerBack" href={returnTo} aria-label="กลับหน้าโปรไฟล์"><Icon name="back"/></Link><div className="viewerScroll" ref={scrollRef}>{shorts.map((short, index) => <section className="viewerSlide" key={short.id}><video ref={element => { refs.current[index] = element; }} data-index={index} src={short.url} playsInline loop muted preload={index === start ? "auto" : "metadata"} aria-label={short.altText || short.post.body || "วิดีโอสั้น"}/></section>)}</div><div className="viewerPosition" aria-live="polite">{active + 1} / {shorts.length}</div></main>;
}
