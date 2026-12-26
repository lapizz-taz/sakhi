import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { buildForecast } from './engine/cycle';
import { todayISO } from './engine/dates';
import { makeT } from './i18n';
import { cancelAll, reschedule } from './reminders';
import type { AppData, DayLog, ISO, Lang } from './types';
import { CalendarView } from './ui/CalendarView';
import { Mascot, PinPad, Sheet } from './ui/common';
import { AppCtx, cleanLog, type Ctx } from './ui/ctx';
import { Insights } from './ui/Insights';
import { Learn } from './ui/Learn';
import { Chat } from './ui/Chat';
import { UsScreen, useRoom } from './ui/Us';
import { LogSheet } from './ui/LogSheet';
import { Onboarding } from './ui/Onboarding';
import { SettingsView } from './ui/SettingsView';
import { Today } from './ui/Today';
import { Icon, type IconName } from './ui/icons';
import * as vault from './vault';
import { PartnerHome, PartnerJoin } from './ui/Partner';
import { buildStatus, getLink, parseInvite, pushShare, setLink } from './partner';
import { isStopped, rememberShare, unshareOnErase, watchPending } from './unshare';
import { bioDisable, bioStatus, bioUnlock } from './biometric';
import { picking } from './files';

/** Text fields save when they lose focus. Call this before closing a screen in a way that would skip that (Back button, leaving the app). */
const commitInput = () => (document.activeElement as HTMLElement | null)?.blur();

type State =
  | { k: 'loading' }
  | { k: 'onboard' }
  | { k: 'locked' }
  | { k: 'partnerJoin' }
  | { k: 'partner' }
  | { k: 'open'; session: vault.Session; data: AppData };

export default function Root() {
  const [st, setSt] = useState<State>({ k: 'loading' });
  const [lang, setLang] = useState<Lang>('en');

  useEffect(() => {
    (async () => {
      const meta = await vault.getMeta();
      setLang(meta.lang);
      const has = await vault.hasVault();
      // An invite link opened in the browser: #partner=<id>.<key>
      const inv = location.hash.includes('partner=') ? parseInvite(location.hash) : null;
      if (inv && !has) { await setLink(inv); history.replaceState(null, '', location.pathname); setSt({ k: 'partner' }); return; }
      if (!has && (await getLink())) { setSt({ k: 'partner' }); return; }
      setSt({ k: has ? 'locked' : 'onboard' });
    })();
  }, []);
  useEffect(() => watchPending(), []);
  const erase = async () => { await unshareOnErase(); await vault.eraseAll(); await cancelAll(); await bioDisable(); setSt({ k: 'onboard' }); };

  if (st.k === 'loading') return <div className="splash"><Mascot size={96} /></div>;
  if (st.k === 'partnerJoin') return <PartnerJoin onJoined={() => setSt({ k: 'partner' })} onBack={() => setSt({ k: 'onboard' })} />;
  if (st.k === 'partner') return <PartnerHome onLeave={() => setSt({ k: 'onboard' })} />;
  if (st.k === 'onboard') {
    return <Onboarding initialLang={lang} onPartner={() => setSt({ k: 'partnerJoin' })} onDone={async (data, pin) => {
      const session = await vault.createSession(pin);
      await vault.save(session, data);
      await vault.setMeta({ lang: data.settings.lang, failed: 0, lockedUntil: 0 });
      setLang(data.settings.lang);
      setSt({ k: 'open', session, data });
    }} />;
  }
  if (st.k === 'locked') {
    return <LockScreen lang={lang} onUnlock={(session, data) => { setLang(data.settings.lang); setSt({ k: 'open', session, data }); }}
      onErase={erase} />;
  }
  return <Main key="main" session={st.session} initial={st.data}
    onLock={() => setSt({ k: 'locked' })}
    onLangChange={setLang}
    onErase={erase} />;
}

function LockScreen({ lang, onUnlock, onErase }: { lang: Lang; onUnlock: (s: vault.Session, d: AppData) => void; onErase: () => void }) {
  const t = makeT(lang);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [until, setUntil] = useState(0);
  useEffect(() => { vault.getMeta().then((m) => setUntil(m.lockedUntil)); }, []);
  useEffect(() => { if (until > now) { const id = setTimeout(() => setNow(Date.now()), 1000); return () => clearTimeout(id); } }, [until, now]);
  const waiting = until > now ? Math.ceil((until - now) / 1000) : 0;
  const [bio, setBio] = useState(false);
  const tryBio = async () => {
    try {
      const pin = await bioUnlock();
      if (!pin) return;
      setBusy(true); setErr('');
      const res = await vault.unlock(pin);
      setBusy(false);
      if (res) { await vault.setMeta({ failed: 0, lockedUntil: 0 }); onUnlock(res.session, res.data); }
      else { await bioDisable(); setBio(false); setErr('Fingerprint unlock was turned off. Use your PIN.'); }
    } catch (e) {
      setBusy(false);
      if ((e as { code?: string }).code === 'INVALIDATED') { setBio(false); setErr('A new fingerprint was added. Use your PIN.'); }
    }
  };
  useEffect(() => { bioStatus().then((s) => { if (s.enabled) { setBio(true); tryBio(); } }); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (pin: string) => {
    if (waiting) return;
    setBusy(true); setErr('');
    const res = await vault.unlock(pin);
    setBusy(false);
    if (res) { await vault.setMeta({ failed: 0, lockedUntil: 0 }); onUnlock(res.session, res.data); return; }
    const m = await vault.getMeta();
    const failed = m.failed + 1;
    const lock = vault.lockoutSeconds(failed);
    const lu = lock ? Date.now() + lock * 1000 : 0;
    await vault.setMeta({ failed, lockedUntil: lu });
    setUntil(lu); setNow(Date.now());
    setErr(t('wrong_pin'));
  };

  return (
    <div className="lock">
      <div className="lock-top">
        <div className="lock-badge"><Mascot size={88} mood="sleepy" /></div>
        <div className="lock-name"><Icon n="lock" size={14} />{t('app_name')}</div>
      </div>
      <PinPad lang={lang} title={t('enter_pin')} hint="Your data is locked on this device" busy={busy || waiting > 0}
        error={waiting ? t('try_again_in', { n: waiting }) : busy ? t('unlocking') : err} onSubmit={submit}
        footer={<div className="lock-foot">
          {bio && <button className="bio-btn" onClick={tryBio} aria-label="Unlock with fingerprint"><Icon n="finger" size={22} />Use fingerprint</button>}
          <button className="link" onClick={() => setForgot(true)}>{t('forgot_pin')}</button>
        </div>} />
      {forgot && (
        <Sheet onClose={() => setForgot(false)} title={t('forgot_pin')}>
          <p className="small">{t('forgot_body')}</p>
          <div className="row gap mt">
            <button className="btn soft" onClick={() => setForgot(false)}>{t('cancel')}</button>
            <button className="btn danger" onClick={onErase}>{t('erase_start')}</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}

type Tab = 'today' | 'calendar' | 'insights' | 'settings' | 'learn' | 'chat' | 'us';

function Main({ session: initialSession, initial, onLock, onErase, onLangChange }: {
  session: vault.Session; initial: AppData; onLock: () => void; onErase: () => void; onLangChange: (l: Lang) => void;
}) {
  const [data, setData] = useState(initial);
  const [session, setSession] = useState(initialSession);
  const [tab, setTab] = useState<Tab>('today');
  const [logDay, setLogDay] = useState<ISO | null>(null);
  const [today, setToday] = useState(todayISO());
  const [toastMsg, setToastMsg] = useState('');
  const [calEdit, setCalEdit] = useState(false);
  const lang = data.settings.lang;
  const t = useMemo(() => makeT(lang), [lang]);
  const forecast = useMemo(() => buildForecast(data.logs, data.settings, today, 3), [data.logs, data.settings, today]);

  // Persist (encrypted) shortly after every change.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    const id = setTimeout(() => { vault.save(session, data); }, 250);
    return () => clearTimeout(id);
  }, [data, session]);

  // Reminders follow the latest predictions.
  useEffect(() => {
    const id = setTimeout(() => reschedule(data, forecast), 1200);
    return () => clearTimeout(id);
  }, [forecast, data.meds, data.settings]); // eslint-disable-line react-hooks/exhaustive-deps

  // Home-screen widget: only the last period start and next predicted start, and only when turned on.
  const s = data.settings;
  const widgetData = !s.widget ? null
    : s.pregnancy ? { mode: "pregnancy", lmp: s.pregnancy.lmp }
    : forecast.current && forecast.nextPeriod ? { mode: "cycle", start: forecast.current.start, next: forecast.nextPeriod.date, discreet: s.reminders.discreet } : null;
  const widgetKey = JSON.stringify(widgetData);
  useEffect(() => { vault.setWidget(widgetData); }, [widgetKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Partner sharing: send the chosen status whenever it changes.
  const shareSt = s.partner ? buildStatus(data, forecast, s.partner) : null;
  const shareKey = shareSt ? JSON.stringify({ ...shareSt, updated: '' }) : '';
  const shareId = s.partner?.id;
  useEffect(() => {
    const sh = s.partner;
    if (!sh) return;
    isStopped(sh.id).then((stopped) => {
      if (stopped) setData((d) => (d.settings.partner?.id === sh.id ? { ...d, settings: { ...d.settings, partner: undefined } } : d));
      else rememberShare(sh);
    });
  }, [shareId]); // eslint-disable-line react-hooks/exhaustive-deps
  const lastSent = useRef('');
  useEffect(() => {
    if (!s.partner || !shareSt || shareKey === lastSent.current) return;
    const sh = s.partner;
    const id = setTimeout(async () => { if (await pushShare(sh, shareSt).catch(() => false)) lastSent.current = shareKey; }, 1500);
    return () => clearTimeout(id);
  }, [shareKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // The couple's room (notes, doodles, games) lives on the partner share.
  const roomCreds = useMemo(() => (s.partner ? { id: s.partner.id, key: s.partner.key } : null), [s.partner?.id, s.partner?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const room = useRoom(roomCreds, 'her', s.name, tab === 'us', !!s.partner?.noteWidget);

  useEffect(() => { onLangChange(lang); vault.setMeta({ lang }); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps


  // Auto-lock after leaving the app; refresh "today" when returning.
  const hiddenAt = useRef<number | null>(null);
  const lockRef = useRef(onLock);
  lockRef.current = async () => { await vault.save(session, data); onLock(); };
  useEffect(() => {
    const onHide = () => { commitInput(); hiddenAt.current = Date.now(); };
    const onShow = () => {
      setToday(todayISO());
      const fromPicker = Date.now() < picking.until;
      picking.until = 0;
      if (!fromPicker && hiddenAt.current != null && Date.now() - hiddenAt.current >= Math.max(1500, data.settings.autoLockSec * 1000)) lockRef.current();
      hiddenAt.current = null;
    };
    const vis = () => (document.hidden ? onHide() : onShow());
    if (Capacitor.isNativePlatform()) {
      const h = CapApp.addListener('appStateChange', ({ isActive }) => (isActive ? onShow() : onHide()));
      return () => { h.then((x) => x.remove()); };
    }
    document.addEventListener('visibilitychange', vis);
    return () => document.removeEventListener('visibilitychange', vis);
  }, [data.settings.autoLockSec]);

  // Android back button: close sheet → go to Today → exit.
  const backRef = useRef<() => void>(() => {});
  backRef.current = () => {
    commitInput();
    if (logDay) setLogDay(null);
    else if (tab !== 'today') setTab('today');
    else CapApp.exitApp();
  };
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const h = CapApp.addListener('backButton', () => backRef.current());
    return () => { h.then((x) => x.remove()); };
  }, []);

  const update = useCallback((fn: (d: AppData) => AppData) => setData(fn), []);
  const setLog = useCallback((iso: ISO, patch: Partial<DayLog> | null) => {
    setData((d) => {
      const logs = { ...d.logs };
      const merged = patch === null ? null : cleanLog({ ...(logs[iso] ?? {}), ...patch });
      if (merged) logs[iso] = merged; else delete logs[iso];
      return { ...d, logs };
    });
  }, []);
  const toast = useCallback((m: string) => { setToastMsg(m); setTimeout(() => setToastMsg(''), 2000); }, []);

  const ctx: Ctx = {
    data, update, setLog, t, lang, today, forecast, toast,
    openLog: (iso) => setLogDay(iso),
    go: (k, o) => { setCalEdit(!!o?.editPeriods); setTab(k); window.scrollTo(0, 0); },
    calEdit,
    lock: () => lockRef.current(),
    room: s.partner ? room : null,
  };

  const FILLED: Record<string, string> = {
    today: 'M12 2a10 10 0 1 1 0 20a10 10 0 0 1 0-20zm0 3.2a6.8 6.8 0 1 0 0 13.6a6.8 6.8 0 0 0 0-13.6zm0 3.3a3.5 3.5 0 1 1 0 7a3.5 3.5 0 0 1 0-7z',
    calendar: 'M7 2.5a1 1 0 0 1 1 1V5h8V3.5a1 1 0 1 1 2 0V5h.5A2.5 2.5 0 0 1 21 7.5v11a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18.5v-11A2.5 2.5 0 0 1 5.5 5H6V3.5a1 1 0 0 1 1-1zM5 10v8.5c0 .3.2.5.5.5h13c.3 0 .5-.2.5-.5V10H5z',
    insights: 'M5 20a1.5 1.5 0 0 1-1.5-1.5v-6a1.5 1.5 0 0 1 3 0v6A1.5 1.5 0 0 1 5 20zm7 0a1.5 1.5 0 0 1-1.5-1.5v-13a1.5 1.5 0 0 1 3 0v13A1.5 1.5 0 0 1 12 20zm7 0a1.5 1.5 0 0 1-1.5-1.5v-9a1.5 1.5 0 0 1 3 0v9A1.5 1.5 0 0 1 19 20z',
    learn: 'M3.5 5.5A2 2 0 0 1 5.5 3.5H11v17H5.5a2 2 0 0 1-2-2zM13 3.5h5.5a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H13z',
  };
  const tabs: { k: Tab | 'log'; label: string }[] = [
    { k: 'today', label: t('tab_today') },
    { k: 'calendar', label: t('tab_calendar') },
    { k: 'log', label: t('log_today') },
    { k: 'insights', label: t('tab_insights') },
    { k: 'learn', label: t('learn') },
  ];

  return (
    <AppCtx.Provider value={ctx}>
      <main className={'app' + (tab === 'chat' || tab === 'us' ? ' chat-open' : '')}>
        {tab === 'today' && <Today />}
        {tab === 'calendar' && <CalendarView />}
        {tab === 'insights' && <Insights />}
        {tab === 'learn' && <Learn />}
        {tab === 'chat' && <Chat />}
        {tab === 'us' && s.partner && (
          <UsScreen room={room} me="her" myName={s.name} onBack={() => setTab('today')} widget={!!s.partner.noteWidget}
            onWidget={(on) => update((d) => ({ ...d, settings: { ...d.settings, partner: d.settings.partner && { ...d.settings.partner, noteWidget: on } } }))} />
        )}
        {tab === 'settings' && (
          <SettingsView onDeleteAll={onErase} onChangePin={async (oldPin, newPin) => {
            const ok = await vault.unlock(oldPin);
            if (!ok) return false;
            const s = await vault.createSession(newPin);
            await vault.save(s, data);
            setSession(s);
            return true;
          }} />
        )}
      </main>
      {tab !== 'chat' && tab !== 'us' && <nav className="tabbar">
        {tabs.map((x) => x.k === 'log' ? (
          <button key="log" className="tab-plus" onClick={() => setLogDay(today)} aria-label={x.label}><Icon n="plus" size={22} sw={2} /></button>
        ) : (
          <button key={x.k} className={'tab' + (tab === x.k ? ' on' : '')} aria-current={tab === x.k ? 'page' : undefined} onClick={() => { setTab(x.k as Tab); window.scrollTo(0, 0); }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true"><path d={FILLED[x.k]} /></svg><span className="tab-l">{x.label}</span>
          </button>
        ))}
      </nav>}
      {logDay && <LogSheet iso={logDay} onClose={() => setLogDay(null)} />}
      {toastMsg && <div className="toast">{toastMsg}</div>}
    </AppCtx.Provider>
  );
}
