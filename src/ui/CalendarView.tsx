import { useMemo, useState } from 'react';
import { dayInfoMap } from '../engine/cycle';
import { addDays, toDay, weekday } from '../engine/dates';
import { fmtDateLong, fmtMonth, fmtWeekdayShort, localDigits } from '../i18n';
import { Card, PHASE_COLOR } from './common';
import { useApp } from './ctx';
import { Disclaimer, LogSummary } from './Today';
import { Icon } from './icons';

const monthStart = (iso: string) => iso.slice(0, 8) + '01';
function shiftMonth(iso: string, n: number) {
  let y = +iso.slice(0, 4), m = +iso.slice(5, 7) - 1 + n;
  y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
  return `${y}-${String(m + 1).padStart(2, '0')}-01`;
}

export function CalendarView() {
  const { t, lang, forecast: f, data, today, openLog, setLog, calEdit } = useApp();
  const [month, setMonth] = useState(monthStart(today));
  const [sel, setSel] = useState(today);
  const [edit, setEdit] = useState(calEdit);
  const info = useMemo(() => dayInfoMap(f, data.logs), [f, data.logs]);

  const firstDow = 0; // weeks start on Sunday
  const lead = (weekday(month) - firstDow + 7) % 7;
  const daysInMonth = toDay(shiftMonth(month, 1)) - toDay(month);
  const cells: (string | null)[] = [...Array(lead).fill(null)];
  for (let i = 0; i < daysInMonth; i++) cells.push(addDays(month, i));
  while (cells.length % 7) cells.push(null);
  const head = Array.from({ length: 7 }, (_, i) => fmtWeekdayShort(addDays('2026-11-01', (firstDow + i) % 7), lang)); // 2026-11-01 is a Sunday

  const tap = (iso: string) => {
    if (edit) {
      if (iso > today) return;
      const fl = data.logs[iso]?.flow;
      setLog(iso, { flow: fl && fl !== 'spotting' ? undefined : 'medium' });
      return;
    }
    setSel(iso);
  };

  const si = info.get(sel);
  return (
    <div className="screen">
      <header className="topbar">
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Previous month"><Icon n="left" /></button>
        <h1 className="tb-month">{fmtMonth(month, lang)}</h1>
        <button className="icon-btn" onClick={() => setMonth(shiftMonth(month, 1))} aria-label="Next month"><Icon n="right" /></button>
      </header>

      <Card className={'cal-card' + (edit ? ' editing' : '')}>
        <div className="cal-grid head">{head.map((h, i) => <div key={i}>{h}</div>)}</div>
        <div className="cal-grid">
          {cells.map((iso, i) => {
            if (!iso) return <div key={i} />;
            const d = info.get(iso);
            const fl = data.logs[iso]?.flow;
            const bleed = fl && fl !== 'spotting';
            const cls = ['day'];
            if (bleed) cls.push('bleed');
            if (fl === 'spotting') cls.push('spot');
            if (d?.predictedPeriod) cls.push('pred-period');
            if (d?.ovulation) cls.push('ov');
            if (iso === today) cls.push('today');
            if (iso === sel && !edit) cls.push('sel');
            if (iso > today) cls.push('future');
            const bg = d?.phase && !bleed ? `color-mix(in srgb, ${PHASE_COLOR[d.phase]} ${d.predicted ? 6 : 12}%, transparent)` : undefined;
            const hasLog = data.logs[iso] && Object.keys(data.logs[iso]).some((k) => k !== 'flow');
            return (
              <button key={iso} className={cls.join(' ')} style={{ background: bg }} onClick={() => tap(iso)}>
                <span className="num">{localDigits(+iso.slice(8), lang)}</span>
                <span className="marks">
                  {d?.fertile && !d.ovulation && <i className="m-fertile" />}
                  {hasLog && <i className="m-log" />}
                </span>
              </button>
            );
          })}
        </div>
        <div className="row between mt">
          <button className="btn soft sm" onClick={() => { setMonth(monthStart(today)); setSel(today); }}>{t('tab_today')}</button>
          <button className={'btn sm ' + (edit ? 'primary' : 'soft')} onClick={() => setEdit(!edit)}><Icon n={edit ? 'check' : 'drop'} size={16} />{edit ? t('done') : t('edit_periods')}</button>
        </div>
        {edit && <p className="muted small center">{t('edit_periods_hint')}</p>}
      </Card>

      <div className="legend">
        <span><i className="lg bleed" />{t('legend_period')}</span>
        <span><i className="lg pred" />{t('legend_predicted')}</span>
        <span><i className="lg fertile" />{t('legend_fertile')}</span>
        <span><i className="lg ov" />{t('legend_ovulation')}</span>
        <span><i className="lg log" />{t('legend_logged')}</span>
      </div>
      <div className="legend">
        {(['menstrual', 'follicular', 'ovulation', 'luteal'] as const).map((p) => (
          <span key={p}><i className="lg" style={{ background: PHASE_COLOR[p], opacity: 0.35 }} />{t('ph_' + p)}</span>
        ))}
      </div>

      {!edit && (
        <Card title={fmtDateLong(sel, lang)} right={sel <= today ? <button className="link" onClick={() => openLog(sel)}>{t('open_log')}<Icon n="right" size={16} /></button> : undefined}>
          {si?.phase && (
            <p>
              <span className="dot" style={{ background: PHASE_COLOR[si.phase] }} /> <b>{t('ph_' + si.phase)} {t('phase_suffix')}</b>
              {' · '}{t('day_n', { n: si.cycleDay! })}
              {si.predicted && <span className="muted"> · {t('predicted_label')}</span>}
            </p>
          )}
          <div className="tags">
            {si?.predictedPeriod && <span className="tag"><Icon n="drop" size={14} />{t('legend_predicted')}</span>}
            {si?.fertile && <span className="tag"><Icon n="sprout" size={14} />{t('legend_fertile')}</span>}
            {si?.ovulation && <span className="tag"><Icon n="egg" size={14} />{t('legend_ovulation')}</span>}
          </div>
          {sel <= today ? <LogSummary iso={sel} /> : <p className="muted small">{t('future_day')}</p>}
        </Card>
      )}
      <Disclaimer />
    </div>
  );
}
