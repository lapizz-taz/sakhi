import { useMemo, useState } from 'react';
import { buildReport, reportHtml } from '../report';
import { shareFile } from '../files';
import { Sheet } from './common';
import { detectOvulation, healthNotes, phasePatterns } from '../engine/cycle';
import { fromDay, toDay } from '../engine/dates';
import { fmtDate, fmtRange, localDigits } from '../i18n';
import { Card, PHASE_COLOR } from './common';
import { useApp } from './ctx';
import { Icon } from './icons';
import { Disclaimer, TopBar } from './Today';

function CycleBars() {
  const { t, lang, forecast: f } = useApp();
  const past = f.past.slice(-8);
  if (!past.length) return <p className="muted small">{t('need_two')}</p>;
  const max = Math.max(40, ...past.map((c) => c.length));
  const avg = f.stats.avgCycle;
  const W = 320, H = 150, bw = W / past.length;
  const y = (v: number) => H - 20 - (v / max) * (H - 36);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      {past.map((c, i) => {
        const x = i * bw + bw * 0.2, w = bw * 0.6;
        const pLen = Math.min(c.length, toDay(c.periodEnd) - toDay(c.start) + 1);
        return (
          <g key={c.start}>
            <rect x={x} y={y(c.length)} width={w} height={H - 20 - y(c.length)} rx="3" fill={i === past.length - 1 ? "var(--accent)" : "var(--bar)"} />
            <rect x={x} y={y(pLen)} width={w} height={H - 20 - y(pLen)} rx="3" fill="var(--menstrual)" opacity={i === past.length - 1 ? 1 : .55} />
            <text x={x + w / 2} y={y(c.length) - 4} textAnchor="middle" className="ch-val">{localDigits(c.length, lang)}</text>
            <text x={x + w / 2} y={H - 5} textAnchor="middle" className="ch-lbl">{fmtDate(c.start, lang).split(' ').slice(0, 2).join(' ')}</text>
          </g>
        );
      })}
      <line x1="0" x2={W} y1={H - 20} y2={H - 20} stroke="var(--line-2)" />
      <line x1="0" x2={W} y1={y(avg)} y2={y(avg)} stroke="var(--ink-2)" strokeDasharray="2 4" opacity=".6" />
    </svg>
  );
}

function TempChart() {
  const { t, lang, forecast: f, data } = useApp();
  const c = f.current!;
  const S = toDay(c.start), T = toDay(f.today);
  const pts: { d: number; v: number }[] = [];
  for (let d = S; d <= T; d++) { const v = data.logs[fromDay(d)]?.temp; if (v != null) pts.push({ d, v }); }
  if (pts.length < 3) return <p className="muted small">{t('no_temps')}</p>;
  const F = data.settings.tempUnit === 'F';
  const conv = (v: number) => (F ? v * 9 / 5 + 32 : v);
  const vs = pts.map((p) => conv(p.v));
  const lo = Math.min(...vs) - 0.1, hi = Math.max(...vs) + 0.1;
  const W = 320, H = 140, span = Math.max(c.length, T - S + 1);
  const x = (d: number) => 10 + ((d - S) / (span - 1)) * (W - 20);
  const y = (v: number) => 10 + (1 - (conv(v) - lo) / (hi - lo)) * (H - 30);
  const ov = detectOvulation(data.logs, S, T);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart">
      {(['menstrual', 'follicular', 'ovulation', 'luteal'] as const).map((p) => {
        const r = c.phases[p];
        if (!r) return null;
        return <rect key={p} x={x(toDay(r.start)) - 3} width={Math.max(0, x(toDay(r.end)) - x(toDay(r.start)) + 6)} y="0" height={H - 20} fill={PHASE_COLOR[p]} opacity=".12" />;
      })}
      {ov && <line x1={x(ov.day)} x2={x(ov.day)} y1="0" y2={H - 20} stroke="var(--ovulation)" strokeWidth="2" strokeDasharray="3 3" />}
      <polyline points={pts.map((p) => `${x(p.d)},${y(p.v)}`).join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
      {pts.map((p) => <circle key={p.d} cx={x(p.d)} cy={y(p.v)} r="3" fill="var(--surface)" stroke="var(--accent)" strokeWidth="2" />)}
      <text x="4" y={H - 4} className="ch-lbl">{localDigits(lo.toFixed(1), lang)}°</text>
      <text x={W - 4} y={H - 4} textAnchor="end" className="ch-lbl">{localDigits(hi.toFixed(1), lang)}°</text>
    </svg>
  );
}

function DoctorCard() {
  const { data, forecast: f, toast } = useApp();
  const [open, setOpen] = useState(false);
  const r = useMemo(() => (open ? buildReport(data, f) : null), [open, data, f]);
  const share = async () => {
    if (!r) return;
    try { await shareFile(`sakhi-summary-${f.today}.html`, reportHtml(r), "text/html", "Cycle summary"); }
    catch { toast("Could not share the summary"); }
  };
  return (
    <>
      <button className="glass learn-teaser" onClick={() => setOpen(true)}>
        <span className="icon-tile sm"><Icon n="note" size={20} /></span>
        <span><b>Doctor summary</b><span className="muted small">Your recent cycles, flow, pain and symptoms on one page, to show or send to a doctor.</span></span>
        <Icon n="right" size={18} />
      </button>
      {open && r && (
        <Sheet onClose={() => setOpen(false)} title="Doctor summary">
          <div className="report">
            <table><tbody>{r.summary.map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
            <h4>Recent cycles</h4>
            <table className="cy"><thead><tr><th>Started</th><th>Cycle</th><th>Bleeding</th><th>Heavy</th><th>Cramps</th></tr></thead>
              <tbody>{r.rows.map((x) => <tr key={x.start}><td>{x.start}</td><td>{x.cycle}</td><td>{x.bleed}</td><td>{x.heavy}</td><td>{x.pain}</td></tr>)}</tbody></table>
            {r.symptoms.length > 0 && <><h4>Most logged (6 months)</h4><p className="small">{r.symptoms.map(([k, n]) => `${k} (${n})`).join(", ")}</p></>}
            {r.notes.length > 0 && <><h4>Flags</h4>{r.notes.map((n) => <p key={n} className="small">• {n}</p>)}</>}
          </div>
          <button className="btn primary wide mt" onClick={share}><Icon n="arrow" size={18} />Save or share as a file</button>
          <p className="muted tiny">The file is made on this phone. It only leaves when you choose an app to send it with.</p>
        </Sheet>
      )}
    </>
  );
}

export function Insights() {
  const { t, lang, forecast: f, data } = useApp();
  const patterns = useMemo(() => phasePatterns(f, data.logs), [f, data.logs]);
  const notes = useMemo(() => healthNotes(f, data.settings.profile, data.logs), [f, data.settings.profile, data.logs]);
  const s = f.stats;
  if (f.empty) return <div className="screen"><TopBar title={t('tab_insights')} /><Card><p className="muted">{t('need_two')}</p></Card></div>;
  const n = (v: number) => localDigits(Math.round(v), lang);
  const spread = s.minCycle != null && s.maxCycle != null ? s.maxCycle - s.minCycle : 0;
  const anyPattern = patterns.some((p) => p.symptoms.length || p.moods.length);

  return (
    <div className="screen">
      <TopBar title={t('tab_insights')} />
      <DoctorCard />
      <div className="tiles">
        <div className="tile"><div className="tile-v">{n(s.avgCycle)}</div><div className="tile-l">{t('avg_cycle')} · {t('days_n', { n: '' }).trim()}</div></div>
        <div className="tile"><div className="tile-v">{n(s.avgPeriod)}</div><div className="tile-l">{t('avg_period')} · {t('days_n', { n: '' }).trim()}</div></div>
        <div className="tile"><div className="tile-v">{s.minCycle != null ? `${n(s.minCycle)}–${n(s.maxCycle!)}` : '—'}</div><div className="tile-l">{t('variation')}</div></div>
        <div className="tile"><div className="tile-v">{n(s.luteal)}</div><div className="tile-l">{t('luteal_len')} · {s.lutealLearned ? t('learned') : t('default_v')}</div></div>
      </div>
      {s.n >= 3 && <div className={'banner ' + (s.irregular ? 'warn' : 'ok')}>{s.irregular ? t('irregular_msg', { n: spread }) : t('regular_msg')}</div>}

      <Card title={t('cycle_history')} right={<span className="muted small">{t('cycles_logged')}: {n(f.past.length)}</span>}>
        <CycleBars />
        {f.past.length > 0 && (
          <div className="legend mt">
            <span><i className="lg" style={{ background: "var(--accent)", borderRadius: 2 }} />Latest cycle</span>
            <span><i className="lg" style={{ background: "var(--menstrual)", borderRadius: 2 }} />Period</span>
            <span><i className="lg" style={{ borderTop: "1.5px dashed var(--ink-2)", height: 0, borderRadius: 0 }} />Average</span>
          </div>
        )}
      </Card>
      <Card title={t('temp_chart')}><TempChart /></Card>

      <Card title={t('patterns')}>
        {!anyPattern ? <p className="muted small">{t('no_patterns')}</p> : patterns.map((p) => (
          <div key={p.phase} className="pattern">
            <div className="pattern-h"><span className="dot" style={{ background: PHASE_COLOR[p.phase] }} /><b>{t('ph_' + p.phase)}</b>
              <span className="muted small">
                {p.avgSleep != null && <> · <Icon n="moon" size={13} /> {localDigits(p.avgSleep.toFixed(1), lang)} {t('hours')}</>}
                {p.avgEnergy != null && <> · <Icon n="bolt" size={13} /> {t('lv_' + Math.round(p.avgEnergy))}</>}
              </span>
            </div>
            <div className="tags">
              {p.symptoms.map(([k, c]) => <span key={k} className="tag">{t('sy_' + k)} ×{localDigits(c, lang)}</span>)}
              {p.moods.map(([k, c]) => <span key={k} className="tag mood">{t('md_' + k)} ×{localDigits(c, lang)}</span>)}
            </div>
          </div>
        ))}
      </Card>

      {notes.length > 0 && (
        <Card title={t('health_notes')}>
          {notes.map((x) => <p key={x.key} className="small">• {t(x.key, x.params)}</p>)}
          <p className="muted tiny">{t('not_diagnosis')}</p>
        </Card>
      )}

      <Card title={t('past_cycles')}>
        {f.past.length === 0 && <p className="muted small">{t('need_two')}</p>}
        {[...f.past].reverse().slice(0, 12).map((c) => (
          <div key={c.start} className="past-row">
            <span>{fmtRange(c.start, c.end, lang)}</span>
            <span className="muted small">{t('days_n', { n: c.length })} · {t('avg_period').split(' ').pop()} {localDigits(toDay(c.periodEnd) - toDay(c.start) + 1, lang)} · {t('ovulation_short')} {fmtDate(c.ovulation, lang)}{c.ovSource !== 'predicted' ? ' ✓' : ''}</span>
          </div>
        ))}
      </Card>
      <Disclaimer />
    </div>
  );
}
