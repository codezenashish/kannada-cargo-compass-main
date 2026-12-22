import { useEffect, useRef, useState } from "react";

/**
 * Responsive Google Map embed (/maps/embed?pb=...).
 *
 * Google's /maps/embed page adapts natively to its iframe dimensions, so we render
 * the iframe at 100% x 100% inside a sized .map-panel container on both desktop and
 * mobile (no CSS transform scaling, no corner overlay, no resize remounting).
 *
 * The iframe is mounted after hydration once the panel is near the viewport; until
 * then (and for no-JS users) a plain fallback link is shown.
 */

type Props = {
  src: string;
  title: string;
  /** Plain link shown while the map is not mounted yet (and for no-JS users). */
  fallbackHref?: string;
  fallbackLabel?: string;
};

export function GoogleMapEmbed({ src, title, fallbackHref, fallbackLabel }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    if (typeof IntersectionObserver === "undefined") {
      setReady(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setReady(true);
          io.disconnect();
        }
      },
      { rootMargin: "400px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div
      className="map-panel"
      ref={panelRef}
      data-map-state={ready ? "ready" : "pending"}
      data-map-mode="fluid"
    >
      {ready ? (
        <iframe
          title={title}
          src={src}
          allowFullScreen
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : fallbackHref ? (
        <a className="map-fallback" href={fallbackHref} target="_blank" rel="noopener">
          {fallbackLabel ?? "Open in Google Maps"}
        </a>
      ) : null}
    </div>
  );
}
