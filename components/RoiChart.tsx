"use client";

import { useRef, useEffect } from "react";

export interface ChartData {
  y1cost: number;
  y1value: number;
  y2cost: number;
  y2value: number;
}

const ANIM_MS = 450;

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeOut(t: number) {
  return 1 - Math.pow(1 - t, 3);
}

function fmtShort(n: number): string {
  const abs = Math.abs(n);
  const s = n < 0 ? "-" : "";
  if (abs >= 1e6) return s + "$" + (abs / 1e6).toFixed(1) + "M";
  if (abs >= 1e3) return s + "$" + Math.round(abs / 1e3) + "k";
  return s + "$" + Math.round(abs);
}

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
}

export default function RoiChart({ data }: { data: ChartData }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animRef = useRef<number | null>(null);
  const fromRef = useRef<ChartData>({ y1cost: 0, y1value: 0, y2cost: 0, y2value: 0 });
  const targetRef = useRef<ChartData>(data);
  const t0Ref = useRef<number | null>(null);

  function draw(d: ChartData) {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const wrap = canvas.parentElement;
    if (!wrap) return;

    const dpr = window.devicePixelRatio || 1;
    const W = wrap.clientWidth;
    const H = wrap.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, W, H);

    const FONT = '11px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
    const costColor = cssVar("--chart-cost");
    const valueColor = cssVar("--chart-value");
    const mutedColor = cssVar("--text-muted");
    const secondColor = cssVar("--text-secondary");
    const borderColor = cssVar("--border");

    const PL = 58, PR = 16, PT = 12, PB = 36;
    const cW = W - PL - PR;
    const cH = H - PT - PB;

    const rawMax = Math.max(d.y1cost, d.y1value, d.y2cost, d.y2value, 100);
    const mag = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const niceMax = Math.ceil(rawMax / mag) * mag;

    // Grid lines + Y-axis labels
    ctx.font = FONT;
    for (let i = 0; i <= 4; i++) {
      const val = (niceMax / 4) * i;
      const y = PT + cH - (val / niceMax) * cH;
      ctx.strokeStyle = borderColor;
      ctx.lineWidth = 1;
      ctx.globalAlpha = i === 0 ? 0.9 : 0.35;
      ctx.beginPath();
      ctx.moveTo(PL, y);
      ctx.lineTo(W - PR, y);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = mutedColor;
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(fmtShort(val), PL - 8, y);
    }

    // Bars
    const groups = [
      { label: "Year 1", cost: d.y1cost, value: d.y1value },
      { label: "Year 2", cost: d.y2cost, value: d.y2value },
    ];
    const groupW = cW / groups.length;
    const barW = Math.min((groupW * 0.55 - 5) / 2, 56);
    const barGap = 6;
    const groupPad = (groupW - barW * 2 - barGap) / 2;

    function roundedTop(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
      if (h < 1) return;
      r = Math.min(r, h / 2, w / 2);
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h);
      c.lineTo(x, y + h);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
      c.fill();
    }

    groups.forEach((g, i) => {
      const gx = PL + i * groupW + groupPad;
      const base = PT + cH;
      const costH = Math.max((g.cost / niceMax) * cH, 0);
      const valueH = Math.max((g.value / niceMax) * cH, 0);
      const costY = base - costH;
      const valY = base - valueH;

      ctx.fillStyle = costColor;
      roundedTop(ctx, gx, costY, barW, costH, 3);

      ctx.fillStyle = valueColor;
      roundedTop(ctx, gx + barW + barGap, valY, barW, valueH, 3);

      // Value labels
      ctx.font = '10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
      ctx.textBaseline = "bottom";
      ctx.textAlign = "center";
      if (g.cost > 0) {
        ctx.fillStyle = mutedColor;
        ctx.fillText(fmtShort(g.cost), gx + barW / 2, costY - 3);
      }
      if (g.value > 0) {
        ctx.fillStyle = g.value >= g.cost ? valueColor : "#C0392B";
        ctx.fillText(fmtShort(g.value), gx + barW + barGap + barW / 2, valY - 3);
      }

      // Group label
      ctx.fillStyle = secondColor;
      ctx.font = '12px -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "top";
      ctx.fillText(g.label, PL + i * groupW + groupW / 2, base + 10);
    });

    // Baseline
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(PL, PT + cH);
    ctx.lineTo(W - PR, PT + cH);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Animate when data changes
  useEffect(() => {
    fromRef.current = { ...targetRef.current };
    targetRef.current = data;
    t0Ref.current = null;

    if (animRef.current !== null) cancelAnimationFrame(animRef.current);

    function step(ts: number) {
      if (t0Ref.current === null) t0Ref.current = ts;
      const t = Math.min((ts - t0Ref.current) / ANIM_MS, 1);
      const e = easeOut(t);
      draw({
        y1cost: lerp(fromRef.current.y1cost, targetRef.current.y1cost, e),
        y1value: lerp(fromRef.current.y1value, targetRef.current.y1value, e),
        y2cost: lerp(fromRef.current.y2cost, targetRef.current.y2cost, e),
        y2value: lerp(fromRef.current.y2value, targetRef.current.y2value, e),
      });
      if (t < 1) animRef.current = requestAnimationFrame(step);
    }

    animRef.current = requestAnimationFrame(step);
    return () => { if (animRef.current !== null) cancelAnimationFrame(animRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data.y1cost, data.y1value, data.y2cost, data.y2value]);

  // Redraw on resize
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const handleResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => draw(targetRef.current), 80);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div style={{ position: "relative", height: "220px" }}>
      <canvas ref={canvasRef} style={{ display: "block", width: "100%", height: "100%" }} />
    </div>
  );
}
