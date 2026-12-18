import { useEffect, useRef, useState } from 'react';

const DROP = 'M120 10C120 10 28 118 28 192a92 92 0 0 0 184 0C212 118 120 10 120 10z';
const N = 41;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/**
 * A drop filled to `fill` (0..1). Tilt the phone (or drag the drop) and the water runs to the low side.
 * Drawing goes straight to the SVG through refs, so the rest of the screen does not re-render each frame.
 */
export function TiltDrop({ fill, label }: { fill: number; label: string }) {
  const water = useRef<SVGPathElement>(null);
  const surface = useRef<SVGPathElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [motion, setMotion] = useState<'off' | 'on' | 'blocked'>('off');

  useEffect(() => {
    const base = 284 - clamp(fill, 0.08, 0.92) * 274;
    const h = new Array(N).fill(base), v = new Array(N).fill(0);
    let tilt = 0, target = 0, hasOri = false, raf = 0;
    let drag: { x: number; t0: number } | null = null;
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');

    const onOri = (e: DeviceOrientationEvent) => { if (e.gamma == null) return; hasOri = true; target = clamp(e.gamma, -55, 55); };
    const onDown = (e: PointerEvent) => { drag = { x: e.clientX, t0: target }; };
    const onMove = (e: PointerEvent) => { if (drag) target = clamp(drag.t0 + (e.clientX - drag.x) / 2.5, -45, 45); };
    const onUp = () => { if (!drag) return; drag = null; if (!hasOri) target = 0; };
    window.addEventListener('deviceorientation', onOri);
    box.current?.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);

    let last = '';
    const tick = () => {
      const still = !!mq?.matches;
      tilt += (target - tilt) * (still ? 1 : 0.14);
      const s = clamp(Math.tan((tilt * Math.PI) / 180), -1.3, 1.3);
      for (let i = 0; i < N; i++) {
        const t = base - s * ((i * 240) / (N - 1) - 120);
        if (still) { h[i] = t; v[i] = 0; continue; }
        const l = h[i > 0 ? i - 1 : i], r = h[i < N - 1 ? i + 1 : i];
        v[i] += (t - h[i]) * 0.025 + (l + r - 2 * h[i]) * 0.12;
        v[i] *= 0.955;
      }
      if (!still) for (let i = 0; i < N; i++) h[i] += v[i];
      const d = 'M' + h.map((y, i) => ((i * 240) / (N - 1)).toFixed(1) + ' ' + y.toFixed(1)).join(' L');
      if (d !== last) {
        last = d;
        surface.current?.setAttribute('d', d);
        water.current?.setAttribute('d', d + ' L240 300 L0 300 Z');
      }
      if (box.current) box.current.style.transform = hasOri ? '' : `rotate(${tilt.toFixed(2)}deg)`;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const el = box.current;
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('deviceorientation', onOri);
      el?.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [fill]);

  const askMotion = async () => {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    if (typeof D?.requestPermission === 'function') {
      try { setMotion((await D.requestPermission()) === 'granted' ? 'on' : 'blocked'); } catch { setMotion('blocked'); }
    } else setMotion('on');
  };

  return (
    <div className="tdrop">
      <div ref={box} className="tdrop-box">
        <svg width="190" height="238" viewBox="0 0 240 300" role="img" aria-label={label}>
          <defs>
            <clipPath id="tdClip"><path d={DROP} /></clipPath>
            <linearGradient id="tdFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffa68f" /><stop offset="1" stopColor="#ee5f78" /></linearGradient>
          </defs>
          <g clipPath="url(#tdClip)">
            <rect width="240" height="300" fill="#fff6f0" />
            <path ref={water} fill="url(#tdFill)" />
            <path ref={surface} fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="3" strokeLinecap="round" />
            <ellipse cx="88" cy="150" rx="10" ry="22" fill="rgba(255,255,255,0.35)" transform="rotate(20 88 150)" />
          </g>
          <path d={DROP} fill="none" stroke="#f4a37f" strokeWidth="3" />
        </svg>
      </div>
      <button className="btn sm tdrop-btn" onClick={askMotion}>
        {motion === 'on' ? 'Phone tilt on' : motion === 'blocked' ? 'Tilt not allowed' : 'Use phone tilt'}
      </button>
      <div className="tdrop-hint">{motion === 'on' ? 'Lean your phone left or right' : 'Or drag the drop sideways'}</div>
    </div>
  );
}
