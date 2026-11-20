"use client";

import { useEffect, useRef, useState } from "react";

/** Shows children at natural size w x h, scaled down to the available width. */
export default function ScaledBox({
  w,
  h,
  maxScale = 1,
  children,
  className,
}: {
  w: number;
  h: number;
  maxScale?: number;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.5);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(Math.min(maxScale, el.clientWidth / w));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, maxScale]);

  return (
    <div ref={ref} className={className} style={{ width: "100%" }}>
      <div style={{ width: w * scale, height: h * scale, overflow: "hidden", margin: "0 auto" }}>
        <div style={{ width: w, height: h, transform: `scale(${scale})`, transformOrigin: "top left" }}>{children}</div>
      </div>
    </div>
  );
}
