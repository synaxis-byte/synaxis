"use client";
import { useEffect, useRef, useState } from "react";
import type { VenueMap as Map } from "@/lib/maps";

/**
 * Small venue map for the footer's Contact column: Google Maps iframe in a fixed frame (no layout shift),
 * darkened to sit on the red footer, plus an "Open in Google Maps" link.
 * The iframe pulls in about 450 KB of Google's scripts, and loading="lazy" alone fetches it from thousands of
 * pixels away (so on nearly every page load). It is only mounted once the visitor scrolls close to it.
 * Render only when venueMap() returned a map (the setting is not empty).
 */
export function VenueMap({ map, title }: { map: Map; title: string }) {
  const frame = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (near || !frame.current) return;
    // must stay close for a moment: while a page's content streams in, the footer is briefly near the top
    let timer: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver((entries) => {
      clearTimeout(timer);
      if (entries.at(-1)?.isIntersecting) timer = setTimeout(() => setNear(true), 400);
    }, { rootMargin: "300px" });
    io.observe(frame.current);
    return () => {
      clearTimeout(timer);
      io.disconnect();
    };
  }, [near]);
  return (
    <div className="mt-4 w-full md:max-w-[260px]">
      <div ref={frame} className="aspect-[13/7] overflow-hidden rounded-xl border border-white/30 bg-black/20">
        {near && (
          <iframe
            src={map.embed}
            title={title}
            referrerPolicy="no-referrer-when-downgrade"
            className="block h-full w-full border-0 [filter:brightness(.82)_contrast(1.05)_saturate(.7)]"
          />
        )}
      </div>
      <a href={map.open} target="_blank" rel="noopener noreferrer" className="plasma-link mt-2 inline-block text-sm">
        Open in Google Maps <span aria-hidden>↗</span>
      </a>
    </div>
  );
}
