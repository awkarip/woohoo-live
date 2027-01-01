"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Lebar grafik mengikuti kotaknya, supaya tulisannya tidak ikut mengecil di HP. */
export function useChartWidth(): [box: React.RefObject<HTMLDivElement | null>, width: number] {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useLayoutEffect(() => {
    if (!box.current) return;
    // Diukur sebelum digambar, supaya grafik tidak sempat tampil kekecilan.
    const first = box.current.clientWidth;
    if (first > 0) setWidth(Math.max(280, first));
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.max(280, entry.contentRect.width));
    });
    observer.observe(box.current);
    return () => observer.disconnect();
  }, []);
  return [box, width];
}
