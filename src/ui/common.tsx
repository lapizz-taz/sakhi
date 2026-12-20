import { useState, type ReactNode } from 'react';
import type { Confidence, Phase } from '../engine/cycle';
import { localDigits, type T } from '../i18n';
import { Icon } from './icons';
import type { Lang } from '../types';

export const PHASE_COLOR: Record<Phase, string> = {
  menstrual: 'var(--menstrual)', follicular: 'var(--follicular)', ovulation: 'var(--ovulation)', luteal: 'var(--luteal)',
};

export type MascotMood = 'happy' | 'sleepy' | 'wink' | 'wow' | 'care';

export function Mascot({ size = 64, mood = 'happy' }: { size?: number; mood?: MascotMood }) {
  const ink = '#3B2A2A';
  const eye = (cx: number) => <><circle cx={cx} cy="58" r="4" fill={ink} /><circle cx={cx + 1.3} cy="56.6" r="1.3" fill="#fff" /></>;
  const shut = (x: number) => <path d={`M${x} 58 q5 4 10 0`} stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />;
  const blush = mood === 'wow' ? '.7' : '.45';
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <path d="M50 6 C50 6 18 42 18 62 a32 32 0 0 0 64 0 C82 42 50 6 50 6Z" fill="#EE84B5" />
      <path d="M50 14 C50 14 26 44 26 61 a24 24 0 0 0 20 23" fill="none" stroke="#FFC9E1" strokeWidth="5" strokeLinecap="round" opacity=".7" />
      <ellipse cx="34" cy="68" rx="6" ry="4" fill="#F25C6E" opacity={blush} />
      <ellipse cx="66" cy="68" rx="6" ry="4" fill="#F25C6E" opacity={blush} />
      {mood === 'sleepy' && <>{shut(35)}{shut(55)}</>}
      {mood === 'wink' && <>{eye(40)}{shut(55)}</>}
      {(mood === 'happy' || mood === 'wow' || mood === 'care') && <>{eye(40)}{eye(60)}</>}
      {mood === 'care' && <>
        <path d="M33 49 l9 -3" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M67 49 l-9 -3" stroke={ink} strokeWidth="2.6" strokeLinecap="round" />
      </>}
      {mood === 'wow' ? <ellipse cx="50" cy="71" rx="4" ry="5" fill={ink} />
        : mood === 'care' ? <path d="M44 72 q6 -3 12 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
        : <path d="M44 69 q6 6 12 0" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />}
    </svg>
  );
}

/** The mascot with a speech bubble. Face and bubble re-animate whenever the line changes. */
export function Guide({ line, mood = 'happy', beat = line }: { line: string; mood?: MascotMood; beat?: string }) {
  return (
    <div className="guide" aria-live="polite">
      <span className="guide-face" key={beat + mood}><Mascot size={44} mood={mood} /></span>
      <p className="guide-say" key={beat}>{line}</p>
    </div>
  );
}

export function ConfChip({ c, t }: { c: Confidence; t: T }) {
  const bars = c === 'high' ? 3 : c === 'medium' ? 2 : 1;
  return (
    <span className={`conf conf-${c}`} title={t('conf_' + c)}>
      <span className="bars">{[1, 2, 3].map((i) => <i key={i} className={i <= bars ? 'on' : ''} />)}</span>
      {t('conf_' + c)}
    </span>
  );
}

export function Chip({ on, onClick, children, color }: { on: boolean; onClick: () => void; children: ReactNode; color?: string }) {
  return (
    <button type="button" className={'chip' + (on ? ' on' : '')} onClick={onClick}>
      {children}
    </button>
  );
}

export function Card({ children, className = '', title, right }: { children: ReactNode; className?: string; title?: ReactNode; right?: ReactNode }) {
  return (
    <section className={'card ' + className}>
      {title && <div className="card-title"><h3>{title}</h3>{right}</div>}
      {children}
    </section>
  );
}

export function Sheet({ children, onClose, title }: { children: ReactNode; onClose: () => void; title?: ReactNode }) {
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog">
        {title && <h3 className="sheet-title">{title}</h3>}
        {children}
      </div>
    </div>
  );
}

export function PinPad({ title, hint, error, onSubmit, busy, lang, footer }: {
  title: string; hint?: string; error?: string; busy?: boolean; lang: Lang;
  onSubmit: (pin: string) => void; footer?: ReactNode;
}) {
  const [pin, setPin] = useState('');
  const press = (k: string) => {
    if (busy) return;
    if (k === '⌫') setPin((p) => p.slice(0, -1));
    else if (k === '✓') { if (pin.length >= 4) { onSubmit(pin); setPin(''); } }
    else if (pin.length < 8) setPin((p) => p + k);
  };
  return (
    <div className="pinpad">
      <h2>{title}</h2>
      {hint && <p className="muted small center">{hint}</p>}
      <div className={'dots' + (error ? ' shake' : '')}>
        {Array.from({ length: Math.max(4, pin.length) }).map((_, i) => <i key={i} className={i < pin.length ? 'on' : ''} />)}
      </div>
      <p className="err">{error || '\u00a0'}</p>
      <div className="keys">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '⌫', '0', '✓'].map((k) => (
          <button key={k} type="button" className={'key' + (k === '✓' ? ' ok' : '') + (k === '✓' && pin.length < 4 ? ' disabled' : '')}
            onClick={() => press(k)} aria-label={k === '⌫' ? 'Delete' : k === '✓' ? 'OK' : k}>
            {k === '⌫' ? <Icon n="back" size={24} /> : k === '✓' ? <Icon n="check" size={26} sw={2.4} /> : localDigits(k, lang)}
          </button>
        ))}
      </div>
      {footer}
    </div>
  );
}

export function Stepper({ value, onChange, step = 1, min, max, format, start }: {
  value: number | undefined; onChange: (v: number | undefined) => void; step?: number; min: number; max: number; format: (v: number) => string; start?: number;
}) {
  return (
    <div className="stepper">
      <button type="button" onClick={() => onChange(value == null ? undefined : value - step < min ? undefined : +(value - step).toFixed(2))}>−</button>
      <span>{value == null ? '—' : format(value)}</span>
      <button type="button" onClick={() => onChange(value == null ? (start ?? (min + max) / 2) : Math.min(max, +(value + step).toFixed(2)))}>+</button>
    </div>
  );
}
