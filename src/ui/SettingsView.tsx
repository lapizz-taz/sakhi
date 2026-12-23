import { useEffect, useState, type ReactNode } from 'react';
import { localDigits } from '../i18n';
import type { Profile, Reminders, Settings } from '../types';
import { CONDITIONS, CONTRACEPTION, FLOWS_Q, PAIN_Q, REGULARITY, STAGES } from '../profileOptions';
import { sendTest } from '../reminders';
import * as vault from '../vault';
import { bioDisable, bioEnable, bioStatus } from '../biometric';
import { pickTextFile, shareFile } from '../files';
import type { AppData } from '../types';
import { Card, PinPad, PrivacyLink, Sheet, Stepper } from './common';
import { useApp } from './ctx';
import { Icon } from './icons';
import { TopBar } from './Today';
import { SharePartnerCard } from './Partner';

function Row({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="set-row">
      <div><div>{label}</div>{hint && <div className="muted tiny">{hint}</div>}</div>
      <div className="set-ctl">{children}</div>
    </div>
  );
}
function Sel<K extends string>({ value, opts, onChange }: { value?: K; opts: [K, string, string?][]; onChange: (v: K | undefined) => void }) {
  return (
    <select className="input" value={value ?? ''} onChange={(e) => onChange((e.target.value || undefined) as K | undefined)}>
      <option value="">Not set</option>
      {opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  );
}
function Switch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return <button type="button" role="switch" aria-checked={on} className={'switch' + (on ? ' on' : '')} onClick={() => onChange(!on)}><i /></button>;
}

export function SettingsView({ onChangePin, onDeleteAll }: {
  onChangePin: (oldPin: string, newPin: string) => Promise<boolean>; onDeleteAll: () => void;
}) {
  const { t, lang, data, update, lock, toast, go } = useApp();
  const s = data.settings;
  const setS = (patch: Partial<Settings>) => update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
  const setR = (patch: Partial<Reminders>) => setS({ reminders: { ...s.reminders, ...patch } });
  const days = (v: number) => t('days_n', { n: v });
  const [pinStep, setPinStep] = useState<null | 'old' | 'new' | 'confirm' | 'bio'>(null);
  const [bio, setBio] = useState<{ available: boolean; enrolled: boolean; enabled: boolean } | null>(null);
  useEffect(() => { bioStatus().then(setBio); }, []);
  const [pins, setPins] = useState<{ old?: string; neu?: string }>({});
  const [pinErr, setPinErr] = useState('');
  const [del, setDel] = useState(false);
  const [delText, setDelText] = useState('');
  const [restoreRaw, setRestoreRaw] = useState<string | null>(null);
  const [restoreData, setRestoreData] = useState<AppData | null>(null);
  const [restoreErr, setRestoreErr] = useState('');
  const { forecast, today } = useApp();
  const pf = s.profile ?? {};
  const setP = (patch: Partial<Profile>) => setS({ profile: { ...pf, ...patch } });
  const year = new Date().getFullYear();
  const test = async () => {
    const r = await sendTest(lang);
    toast(r === 'granted' ? t('rem_test_sent') : r === 'denied' ? t('rem_blocked') : 'Notifications work in the Android app');
  };

  const pinSubmit = async (p: string) => {
    if (pinStep === 'bio') {
      if (!(await vault.unlock(p))) { setPinErr(t('wrong_pin')); return; }
      setPinStep(null);
      try { await bioEnable(p); setBio({ ...bio!, enabled: true }); toast('Fingerprint unlock is on'); }
      catch { toast('Fingerprint unlock was not turned on'); }
      return;
    }
    if (pinStep === 'old') { setPins({ old: p }); setPinStep('new'); setPinErr(''); }
    else if (pinStep === 'new') { setPins({ ...pins, neu: p }); setPinStep('confirm'); }
    else if (pinStep === 'confirm') {
      if (p !== pins.neu) { setPinErr(t('pin_mismatch')); setPinStep('new'); return; }
      const ok = await onChangePin(pins.old!, p);
      if (ok) {
        setPinStep(null); setPins({});
        if (bio?.enabled) { await bioDisable(); setBio({ ...bio, enabled: false }); toast('PIN changed. Turn fingerprint unlock on again.'); }
        else toast(t('pin_changed'));
      }
      else { setPinErr(t('wrong_pin')); setPinStep('old'); }
    }
  };

  return (
    <div className="screen">
      <TopBar title={t('tab_settings')} />

      <Card title={t('your_name')}>
        <input id="set-name" className="input" placeholder={t('name_ph')} defaultValue={s.name ?? ''} maxLength={40}
          onBlur={(e) => setS({ name: e.target.value.trim() || undefined })} />
      </Card>


      <Card title={t('cycle_setup')}>
        <Row label={t('typical_cycle')}><Stepper value={s.cycleLength} min={18} max={60} onChange={(v) => v && setS({ cycleLength: v })} format={days} /></Row>
        <Row label={t('typical_period')}><Stepper value={s.periodLength} min={1} max={12} onChange={(v) => v && setS({ periodLength: v })} format={days} /></Row>
        <Row label={t('default_luteal')}><Stepper value={s.lutealLength} min={9} max={17} onChange={(v) => v && setS({ lutealLength: v })} format={days} /></Row>
        <p className="muted tiny">{t('setup_hint')}</p>
        <Row label={t('temp_unit')}>
          <div className="seg small">{(['C', 'F'] as const).map((u) => <button key={u} className={s.tempUnit === u ? 'on' : ''} onClick={() => setS({ tempUnit: u })}>°{u}</button>)}</div>
        </Row>
      </Card>

      <Card title={t('reminders')}>
        <Row label={t('rem_period')} hint={s.reminders.periodBefore ? t('rem_days_before', { n: s.reminders.periodDaysBefore }) : undefined}>
          {s.reminders.periodBefore && <Stepper value={s.reminders.periodDaysBefore} min={1} max={7} onChange={(v) => v && setR({ periodDaysBefore: v })} format={(v) => localDigits(v, lang)} />}
          <Switch on={s.reminders.periodBefore} onChange={(v) => setR({ periodBefore: v })} />
        </Row>
        <Row label={t('rem_pms')}><Switch on={s.reminders.pms !== false} onChange={(v) => setR({ pms: v })} /></Row>
        <Row label={t('rem_period_day')}><Switch on={s.reminders.periodDay !== false} onChange={(v) => setR({ periodDay: v })} /></Row>
        <Row label={t('rem_fertile')}><Switch on={s.reminders.fertile} onChange={(v) => setR({ fertile: v })} /></Row>
        <Row label={t('rem_late')}><Switch on={s.reminders.late} onChange={(v) => setR({ late: v })} /></Row>
        <Row label={t('rem_daily')}>
          {s.reminders.dailyLog && <input type="time" className="input time" value={s.reminders.dailyTime} onChange={(e) => e.target.value && setR({ dailyTime: e.target.value })} />}
          <Switch on={s.reminders.dailyLog} onChange={(v) => setR({ dailyLog: v })} />
        </Row>
        <Row label={t('rem_discreet')} hint={t('rem_discreet_hint')}><Switch on={s.reminders.discreet} onChange={(v) => setR({ discreet: v })} /></Row>
        <p className="muted tiny">{t('rem_permission')}</p>
        <button className="btn soft mt" onClick={test}><Icon n="bell" size={18} />{t('rem_test')}</button>
      </Card>

      <Card title={t('health_profile')}>
        <p className="muted tiny">Sakhi uses these answers to set how wide its prediction ranges are. They are also in the summary Ask Sakhi sends, if you use it.</p>
        <Row label="Birth year">
          <select className="input" value={pf.birthYear ?? ''} onChange={(e) => setP({ birthYear: e.target.value ? +e.target.value : undefined })}>
            <option value="">Not set</option>
            {Array.from({ length: 50 }, (_, i) => year - 10 - i).map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </Row>
        <Row label="How regular"><Sel value={pf.regularity} opts={REGULARITY} onChange={(regularity) => setP({ regularity })} /></Row>
        <Row label="Flow"><Sel value={pf.flow} opts={FLOWS_Q} onChange={(flow) => setP({ flow })} /></Row>
        <Row label="Period pain"><Sel value={pf.pain} opts={PAIN_Q} onChange={(pain) => setP({ pain })} /></Row>
        <Row label="Birth control"><Sel value={pf.contraception} opts={CONTRACEPTION} onChange={(contraception) => setP({ contraception })} /></Row>
        <Row label="Right now"><Sel value={pf.stage} opts={STAGES} onChange={(stage) => setP({ stage })} /></Row>
        <div className="set-row col">
          <div>Diagnosed conditions</div>
          <div className="chips">
            {CONDITIONS.map(([k, l]) => {
              const on = !!pf.conditions?.includes(k);
              return <button key={k} type="button" className={'chip' + (on ? ' on' : '')} aria-pressed={on}
                onClick={() => setP({ conditions: on ? pf.conditions!.filter((x) => x !== k) : [...(pf.conditions ?? []), k] })}>{l}</button>;
            })}
          </div>
        </div>
      </Card>

      <Card title={t('medications')}>
        {data.meds.length === 0 && <p className="muted small">{t('no_meds')}</p>}
        {data.meds.map((m) => (
          <div key={m.id} className="med-row">
            <b className="row gap center-v"><Icon n="pill" size={16} />{m.name}</b>
            <div className="row gap center-v">
              <span className="muted tiny">{t('med_reminder')}</span>
              {m.remind && <input type="time" className="input time" value={m.time}
                onChange={(e) => e.target.value && update((d) => ({ ...d, meds: d.meds.map((x) => x.id === m.id ? { ...x, time: e.target.value } : x) }))} />}
              <Switch on={m.remind} onChange={(v) => update((d) => ({ ...d, meds: d.meds.map((x) => x.id === m.id ? { ...x, remind: v } : x) }))} />
              <button className="link danger" onClick={() => update((d) => ({ ...d, meds: d.meds.filter((x) => x.id !== m.id) }))}>{t('remove')}</button>
            </div>
          </div>
        ))}
        <p className="muted tiny">{t('add_med')}: {t('tab_log')} → {t('medication')}</p>
      </Card>

      <Card title="Pregnancy mode">
        <Row label="I am pregnant" hint={s.pregnancy ? "Weeks and due date show on the Cycle screen. Period reminders are paused." : "Shows pregnancy weeks and a due date instead of period predictions."}>
          <Switch on={!!s.pregnancy} onChange={(v) => setS({ pregnancy: v ? { lmp: forecast.current?.start ?? today } : undefined })} />
        </Row>
        {s.pregnancy && (
          <Row label="First day of last period">
            <input type="date" className="input" max={today} value={s.pregnancy.lmp} onChange={(e) => e.target.value && setS({ pregnancy: { lmp: e.target.value } })} />
          </Row>
        )}
      </Card>

      <Card title="Home screen widget">
        <Row label="Show on home screen" hint="Shows your cycle day and next period on the Android home screen. This small summary is stored without encryption so the widget can read it.">
          <Switch on={!!s.widget} onChange={(v) => setS({ widget: v })} />
        </Row>
      </Card>

      <Card title="Backup">
        <p className="muted tiny">A backup file holds all your data, still encrypted with your PIN. Keep it somewhere safe, such as your Drive or email to yourself. You need the PIN you had when you made it to restore it.</p>
        <div className="row gap mt">
          <button className="btn soft" onClick={async () => {
            const rec = await vault.exportRecord();
            if (!rec) return;
            try { await shareFile(`sakhi-backup-${today}.sakhi`, JSON.stringify({ app: "sakhi", made: today, vault: JSON.parse(rec) }), "application/json", "Sakhi backup"); }
            catch { toast("Could not save the backup"); }
          }}><Icon n="arrow" size={18} />Back up</button>
          <button className="btn soft" onClick={async () => { const raw = await pickTextFile(".sakhi,application/json,text/plain"); if (raw) { setRestoreErr(""); setRestoreRaw(raw); } }}>
            <Icon n="back" size={18} />Restore</button>
        </div>
      </Card>

      <SharePartnerCard />

      <Card title="Ask Sakhi">
        <Row label="Allow AI answers" hint={s.ai?.consent
          ? 'Your questions and a short health summary are sent to an AI company. Turn this off to stop sending anything.'
          : 'Off. Nothing is sent to an AI. Turning it on shows you what is sent first.'}>
          <Switch on={!!s.ai?.consent} onChange={(v) => { if (v) go('chat'); else { setS({ ai: { ...s.ai, consent: false } }); toast('Ask Sakhi is off'); } }} />
        </Row>
        {!!data.chat?.length && (
          <button className="btn soft mt" onClick={() => { update((d) => ({ ...d, chat: [] })); toast('Conversation deleted'); }}><Icon n="trash" size={18} />Delete conversation</button>
        )}
      </Card>

      <Card title={t('security')}>
        <Row label={t('auto_lock')}>
          <select className="input" value={s.autoLockSec} onChange={(e) => setS({ autoLockSec: +e.target.value })}>
            <option value={0}>{t('immediately')}</option>
            <option value={60}>{t('after_1m')}</option>
            <option value={300}>{t('after_5m')}</option>
          </select>
        </Row>
        {bio?.available && (
          <Row label="Fingerprint unlock" hint="Open Sakhi with your fingerprint or face. Your PIN still works.">
            <Switch on={bio.enabled} onChange={async (v) => {
              if (v) { setPinErr(''); setPinStep('bio'); }
              else { await bioDisable(); setBio({ ...bio, enabled: false }); toast('Fingerprint unlock is off'); }
            }} />
          </Row>
        )}
        {bio && !bio.available && !bio.enrolled && (
          <Row label="Fingerprint unlock" hint="Add a fingerprint in your phone's settings to use it here."><span className="muted tiny">Not set up</span></Row>
        )}
        <div className="row gap mt">
          <button className="btn soft" onClick={() => { setPinErr(''); setPinStep('old'); }}><Icon n="key" size={18} />{t('change_pin')}</button>
          <button className="btn soft" onClick={lock}><Icon n="lock" size={18} />{t('lock_now')}</button>
        </div>
        <div className="privacy">
          <h4 className="row gap center-v"><Icon n="shield" size={18} />{t('privacy_title')}</h4>
          {[1, 2, 3, 4].map((i) => <p key={i} className="small check-line"><Icon n="check" size={15} />{t('privacy_' + i)}</p>)}
        </div>
        <button className="btn danger mt" onClick={() => { setDel(true); setDelText(''); }}><Icon n="trash" size={18} />{t('delete_all')}</button>
      </Card>

      <Card title={t('about')}>
        <h4 className="row gap center-v"><Icon n="alert" size={18} />{t('disclaimer_title')}</h4>
        <p className="small">{t('disclaimer_full')}</p>
        <PrivacyLink />
        <p className="muted tiny">{t('app_name')} · {t('version')} {localDigits('1.0.0', lang)}</p>
      </Card>

      {pinStep && (
        <Sheet onClose={() => setPinStep(null)}>
          <PinPad lang={lang} key={pinStep}
            title={pinStep === 'bio' ? 'Enter your PIN' : pinStep === 'old' ? t('current_pin') : pinStep === 'new' ? t('new_pin') : t('confirm_pin')}
            hint={pinStep === 'new' ? t('pin_hint') : pinStep === 'bio' ? 'Then confirm with your fingerprint.' : undefined} error={pinErr} onSubmit={pinSubmit}
            footer={<button className="link" onClick={() => setPinStep(null)}>{t('cancel')}</button>} />
        </Sheet>
      )}
      {restoreRaw && !restoreData && (
        <Sheet onClose={() => setRestoreRaw(null)}>
          <PinPad lang={lang} key="restore" title="PIN of the backup" hint="The PIN you used when the backup was made." error={restoreErr}
            onSubmit={async (p) => { const d = await vault.openBackup(restoreRaw, p); if (d) setRestoreData(d); else setRestoreErr("Wrong PIN, or this is not a Sakhi backup."); }}
            footer={<button className="link" onClick={() => setRestoreRaw(null)}>{t('cancel')}</button>} />
        </Sheet>
      )}
      {restoreData && (
        <Sheet onClose={() => { setRestoreData(null); setRestoreRaw(null); }} title="Replace your data?">
          <p className="small">The backup has {Object.keys(restoreData.logs).length} logged days. Restoring replaces everything in Sakhi now. Your current PIN stays the same.</p>
          <div className="row gap mt">
            <button className="btn soft" onClick={() => { setRestoreData(null); setRestoreRaw(null); }}>{t('cancel')}</button>
            <button className="btn primary" onClick={() => { update((d) => ({ ...restoreData, settings: { ...restoreData.settings, partner: d.settings.partner ?? restoreData.settings.partner } })); setRestoreData(null); setRestoreRaw(null); toast("Backup restored"); }}>Restore</button>
          </div>
        </Sheet>
      )}
      {del && (
        <Sheet onClose={() => setDel(false)} title={t('delete_all')}>
          <p className="small">{t('delete_confirm')}</p>
          <input className="input" value={delText} onChange={(e) => setDelText(e.target.value)} placeholder="DELETE" autoCapitalize="characters" />
          <div className="row gap mt">
            <button className="btn soft" onClick={() => setDel(false)}>{t('cancel')}</button>
            <button className="btn danger" disabled={delText.trim().toUpperCase() !== 'DELETE'} onClick={onDeleteAll}>{t('delete_all')}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
