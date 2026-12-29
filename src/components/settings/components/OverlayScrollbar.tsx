import React, { useCallback, useEffect, useRef, useState } from "react";

interface OverlayScrollbarProps {
  /** Scrollable element ref (must be inside a position: relative wrapper). */
  scrollRef: React.RefObject<HTMLElement | null>;
  className?: string;
}

interface ThumbMetrics {
  visible: boolean;
  heightPct: number;
  topPx: number;
  thumbPx: number;
  trackPx: number;
  maxScroll: number;
}

const MIN_THUMB_PX = 28;
const TRACK_PADDING_PX = 8;

const HIDDEN_METRICS: ThumbMetrics = {
  visible: false,
  heightPct: 100,
  topPx: 0,
  thumbPx: 0,
  trackPx: 0,
  maxScroll: 0,
};

/**
 * Custom overlay scrollbar for Settings modals and sidebars.
 * Avoids Chromium WebView2 conflicts between `scrollbar-width: thin` and
 * `::-webkit-scrollbar` inside rounded glass cards, and immediately updates
 * thumb geometry when nested accordions expand or collapse.
 */
export const OverlayScrollbar: React.FC<OverlayScrollbarProps> = ({
  scrollRef,
  className = "",
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startY: number;
    startScrollTop: number;
  } | null>(null);
  const [metrics, setMetrics] = useState<ThumbMetrics>(HIDDEN_METRICS);
  const [isDragging, setIsDragging] = useState(false);

  const measure = useCallback(() => {
    const el = scrollRef.current;
    if (!el) {
      setMetrics((prev) => (prev.visible ? HIDDEN_METRICS : prev));
      return;
    }

    const clientHeight = el.clientHeight;
    const scrollHeight = el.scrollHeight;
    const maxScroll = Math.max(0, scrollHeight - clientHeight);

    if (clientHeight <= 0 || maxScroll <= 2) {
      setMetrics((prev) => (prev.visible ? HIDDEN_METRICS : prev));
      return;
    }

    const trackPx =
      trackRef.current?.clientHeight ||
      Math.max(0, clientHeight - TRACK_PADDING_PX * 2);
    if (trackPx <= 0) return;

    const rawThumbPx = (clientHeight / scrollHeight) * trackPx;
    const thumbPx = Math.max(MIN_THUMB_PX, Math.min(trackPx, rawThumbPx));
    const maxThumbTop = Math.max(0, trackPx - thumbPx);
    const ratio = Math.max(0, Math.min(1, el.scrollTop / maxScroll));
    const topPx = ratio * maxThumbTop;

    setMetrics({
      visible: true,
      heightPct: (thumbPx / trackPx) * 100,
      topPx,
      thumbPx,
      trackPx,
      maxScroll,
    });
  }, [scrollRef]);

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let rafId = 0;
    const scheduleMeasure = () => {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(measure);
    };

    scheduleMeasure();

    el.addEventListener("scroll", scheduleMeasure, { passive: true });
    el.addEventListener("transitionend", scheduleMeasure, true);
    window.addEventListener("resize", scheduleMeasure);

    const resizeObserver = new ResizeObserver(scheduleMeasure);
    resizeObserver.observe(el);
    if (el.firstElementChild) {
      resizeObserver.observe(el.firstElementChild);
    }

    const mutationObserver = new MutationObserver(() => {
      scheduleMeasure();
      // Re-measure after accordion grid-template-rows transition settles (240ms)
      window.setTimeout(scheduleMeasure, 260);
    });
    mutationObserver.observe(el, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["class", "style", "aria-expanded", "open"],
    });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      el.removeEventListener("scroll", scheduleMeasure);
      el.removeEventListener("transitionend", scheduleMeasure, true);
      window.removeEventListener("resize", scheduleMeasure);
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [scrollRef, measure]);

  const handleTrackPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = scrollRef.current;
      const track = trackRef.current;
      if (!el || !track || !metrics.visible) return;
      // Ignore clicks directly on the thumb (handled by thumb drag handler)
      if ((e.target as HTMLElement)?.dataset?.scrollbarThumb === "true") return;

      e.preventDefault();
      e.stopPropagation();

      const rect = track.getBoundingClientRect();
      const clickY = e.clientY - rect.top;
      const maxThumbTop = Math.max(1, metrics.trackPx - metrics.thumbPx);
      const targetThumbTop = Math.max(
        0,
        Math.min(maxThumbTop, clickY - metrics.thumbPx / 2),
      );
      el.scrollTop = (targetThumbTop / maxThumbTop) * metrics.maxScroll;
    },
    [scrollRef, metrics],
  );

  const handleThumbPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const el = scrollRef.current;
      if (!el || !metrics.visible) return;

      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture(e.pointerId);

      dragStateRef.current = {
        pointerId: e.pointerId,
        startY: e.clientY,
        startScrollTop: el.scrollTop,
      };
      setIsDragging(true);
    },
    [scrollRef, metrics.visible],
  );

  const handleThumbPointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current;
      const el = scrollRef.current;
      if (!drag || !el || e.pointerId !== drag.pointerId) return;

      const deltaY = e.clientY - drag.startY;
      const maxThumbTop = Math.max(1, metrics.trackPx - metrics.thumbPx);
      const scrollDelta = (deltaY / maxThumbTop) * metrics.maxScroll;
      el.scrollTop = Math.max(
        0,
        Math.min(metrics.maxScroll, drag.startScrollTop + scrollDelta),
      );
    },
    [scrollRef, metrics.trackPx, metrics.thumbPx, metrics.maxScroll],
  );

  const handleThumbPointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current;
      if (!drag || e.pointerId !== drag.pointerId) return;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if capture was already released
      }
      dragStateRef.current = null;
      setIsDragging(false);
    },
    [],
  );

  return (
    <div
      ref={trackRef}
      className={`overlay-scrollbar ${metrics.visible ? "overlay-scrollbar--visible" : ""} ${
        isDragging ? "overlay-scrollbar--dragging" : ""
      } ${className}`.trim()}
      onPointerDown={handleTrackPointerDown}
      aria-hidden="true"
    >
      {metrics.visible && (
        <div
          data-scrollbar-thumb="true"
          className="overlay-scrollbar__thumb"
          style={{
            height: `${metrics.thumbPx}px`,
            transform: `translateY(${metrics.topPx}px)`,
          }}
          onPointerDown={handleThumbPointerDown}
          onPointerMove={handleThumbPointerMove}
          onPointerUp={handleThumbPointerUp}
          onPointerCancel={handleThumbPointerUp}
        />
      )}
    </div>
  );
};
