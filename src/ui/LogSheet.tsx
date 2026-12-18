import { useEffect, useState, type ReactNode } from 'react';
import { addDays } from '../engine/dates';
import { DISCHARGES, FLOWS, MOODS, SYMPTOMS, fmtDateLong, localDigits } from '../i18n';
import type { DayLog, Level } from '../types';
import { Chip, Stepper } from './common';
import { useApp } from './ctx';
import { Icon, type IconName } from './icons';

const toggle = (arr: string[] | undefined, v: string) => (arr?.includes(v) ? arr.filter((x) => x !== v) : [...(arr ?? []), v]);

function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <div className="log-sec">
      <h4><Icon n={icon} size={18} />{title}</h4>
      {children}
    </div>
  );
}

export function LogSheet({ iso: initial, onClose }: { iso: string; onClose: () => void }) {
  const { t, lang, data, setLog, today, update } = useApp();
  const [iso, setIso] = useState(initial);
  const l: DayLog = data.logs[iso] ?? {};
  const set = (patch: Partial<DayLog>) => setLog(iso, patch);
  const unitF = data.settings.tempUnit === 'F';
  const [tempText, setTempText] = useState('');
  const [newMed, setNewMed] = useState('');

  useEffect(() => {
    const v = data.logs[iso]?.temp;
    setTempText(v == null ? '' : (unitF ? v * 9 / 5 + 32 : v).toFixed(2));
  }, [iso]); // eslint-disable-line react-hooks/exhaustive-deps

  const commitTemp = (txt: string) => {
    const n = parseFloat(txt.replace(',', '.'));
    if (!txt.trim()) return set({ temp: undefined });
    if (isNaN(n)) return;
    const c = unitF ? (n - 32) * 5 / 9 : n;
    if (c > 34 && c < 39) set({ temp: Math.round(c * 100) / 100 });
  };

  const lvl = (key: 'energy' | 'drive') => (
    <div className="chips">
      {([1, 2, 3] as Level[]).map((v) => (
        <Chip key={v} on={l[key] === v} onClick={() => set({ [key]: l[key] === v ? undefined : v })}>{t('lv_' + v)}</Chip>
      ))}
    </div>
  );

  const addMed = () => {
    const name = newMed.trim();
    if (!name) return;
    const id = Math.random().toString(36).slice(2, 9);
    update((d) => ({ ...d, meds: [...d.meds, { id, name, remind: false, time: '09:00' }] }));
    set({ meds: [...(l.meds ?? []), id] });
    setNewMed('');
  };

  const future = iso > today;

  return (
    <div className="logsheet" role="dialog">
      <div className="ls-head">
        <button className="icon-btn" onClick={() => setIso(addDays(iso, -1))} aria-label="Previous day"><Icon n="left" /></button>
        <div className="center">
          <div className="muted small">{t('log_title')}</div>
          <div className="ls-date">{fmtDateLong(iso, lang)}</div>
        </div>
        <button className="icon-btn" disabled={iso >= today} onClick={() => setIso(addDays(iso, 1))} aria-label="Next day"><Icon n="right" /></button>
      </div>

      <div className="ls-body">
        {future ? <p className="muted center">{t('future_day')}</p> : (
          <>
            <Section icon="drop" title={t('flow')}>
              <div className="chips">
                {FLOWS.map((fl) => (
                  <Chip key={fl} on={l.flow === fl} color="var(--menstrual)" onClick={() => set({ flow: l.flow === fl ? undefined : fl })}>
                    <span className={'drops d-' + fl} />{t('fl_' + fl)}
                  </Chip>
                ))}
              </div>
            </Section>

            <Section icon="spark" title={t('symptoms')}>
              <div className="chips">
                {SYMPTOMS.map((s) => <Chip key={s} on={!!l.symptoms?.includes(s)} onClick={() => set({ symptoms: toggle(l.symptoms, s) })}>{t('sy_' + s)}</Chip>)}
              </div>
            </Section>

            <Section icon="face" title={t('mood')}>
              <div className="chips">
                {MOODS.map((s) => <Chip key={s} on={!!l.moods?.includes(s)} color="var(--luteal)" onClick={() => set({ moods: toggle(l.moods, s) })}>{t('md_' + s)}</Chip>)}
              </div>
            </Section>

            <Section icon="wave" title={t('discharge')}>
              <div className="chips">
                {DISCHARGES.map((s) => <Chip key={s} on={l.discharge === s} color="var(--ovulation)" onClick={() => set({ discharge: l.discharge === s ? undefined : s })}>{t('dc_' + s)}</Chip>)}
              </div>
            </Section>

            <Section icon="temp" title={t('temperature')}>
              <div className="row gap center-v">
                <input className="input temp" inputMode="decimal" placeholder={unitF ? '97.70' : '36.50'} value={tempText}
                  onChange={(e) => setTempText(e.target.value)} onBlur={(e) => commitTemp(e.target.value)} />
                <span className="muted">°{data.settings.tempUnit}</span>
              </div>
              <p className="muted tiny">{t('temp_hint')}</p>
            </Section>

            <div className="two-col">
              <Section icon="moon" title={t('sleep')}>
                <Stepper value={l.sleep} min={0} max={14} step={0.5} onChange={(v) => set({ sleep: v })} format={(v) => localDigits(v, lang) + ' ' + t('hours')} />
              </Section>
              <Section icon="bolt" title={t('energy')}>{lvl('energy')}</Section>
            </div>

            <Section icon="body" title="Body">
              <div className="body-grid">
                <label className="body-f"><span>Weight</span>
                  <span className="row gap center-v"><input className="input num" inputMode="decimal" placeholder="kg" key={"w" + iso} defaultValue={l.weight ?? ""}
                    onBlur={(e) => { const n = parseFloat(e.target.value.replace(",", ".")); set({ weight: e.target.value.trim() && n > 20 && n < 300 ? Math.round(n * 10) / 10 : undefined }); }} /><span className="muted small">kg</span></span></label>
                <div className="body-f"><span>Water</span><Stepper value={l.water} min={0} max={20} start={1} onChange={(v) => set({ water: v || undefined })} format={(v) => v + (v === 1 ? " glass" : " glasses")} /></div>
                <div className="body-f"><span>Exercise</span><Stepper value={l.exercise} min={0} max={300} step={10} start={10} onChange={(v) => set({ exercise: v || undefined })} format={(v) => v + " min"} /></div>
              </div>
            </Section>

            <Section icon="heart" title={t('sex')}>
              <div className="chips">
                {(['protected', 'unprotected'] as const).map((s) => <Chip key={s} on={l.sex === s} color="var(--menstrual)" onClick={() => set({ sex: l.sex === s ? undefined : s })}>{t('sex_' + s)}</Chip>)}
              </div>
              <div className="muted small mt">{t('sex_drive')}</div>
              {lvl('drive')}
            </Section>

            <Section icon="flask" title={t('tests')}>
              {(['ovulationTest', 'pregnancyTest'] as const).map((k) => (
                <div key={k} className="test-row">
                  <span>{t(k === 'ovulationTest' ? 'test_ovulation' : 'test_pregnancy')}</span>
                  <div className="chips">
                    {(['pos', 'neg'] as const).map((v) => <Chip key={v} on={l[k] === v} onClick={() => set({ [k]: l[k] === v ? undefined : v })}>{t(v)}</Chip>)}
                  </div>
                </div>
              ))}
            </Section>

            <Section icon="pill" title={t('medication')}>
              <div className="chips">
                {data.meds.length === 0 && <span className="muted small">{t('no_meds')}</span>}
                {data.meds.map((m) => <Chip key={m.id} on={!!l.meds?.includes(m.id)} onClick={() => set({ meds: toggle(l.meds, m.id) })}>{m.name}</Chip>)}
              </div>
              <div className="row gap mt">
                <input className="input" placeholder={t('med_name')} value={newMed} onChange={(e) => setNewMed(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addMed()} />
                <button className="btn soft sm" onClick={addMed}>+ {t('add_med')}</button>
              </div>
            </Section>

            <Section icon="note" title={t('notes')}>
              <textarea className="input" rows={3} placeholder={t('notes_ph')} defaultValue={l.notes ?? ''} key={iso}
                onBlur={(e) => set({ notes: e.target.value.trim() || undefined })} />
            </Section>

            {data.logs[iso] && <button className="btn danger-link" onClick={() => setLog(iso, null)}>{t('clear_day')}</button>}
          </>
        )}
      </div>
      <div className="ls-foot">
        <button className="btn primary wide" onClick={(e) => { (e.currentTarget as HTMLButtonElement).focus(); onClose(); }}><Icon n="check" />{t('done')}</button>
      </div>
    </div>
  );
}
