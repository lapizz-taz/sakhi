import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapApp } from '@capacitor/app';
import { LocalNotifications } from '@capacitor/local-notifications';
import { fmtDate } from '../i18n';
import {
  buildStatus, createShare, fetchStatus, getLink, headline, inviteLink, parseInvite, partnerNotify, setLink, setPartnerWidget,
  type PartnerLink, type PartnerShare, type SharedStatus,
} from '../partner';
import { shareText } from '../files';
import { flush, onPending, stopShare } from '../unshare';
import { Card, Mascot, PrivacyLink, Sheet } from './common';
import { useApp } from './ctx';
import { Icon } from './icons';
import { UsCard, UsScreen, useRoom } from './Us';

const PHASE: Record<string, { label: string; tip: string }> = {
  menstrual: { label: 'Period', tip: 'Cramps and tiredness are common. A heat pad, warm food and a little patience help.' },
  follicular: { label: 'Follicular', tip: 'Energy usually lifts in this phase. A good time for plans together.' },
  ovulation: { label: 'Ovulation', tip: 'Many people feel social and confident around now.' },
  luteal: { label: 'Luteal', tip: 'Mood can dip and cravings can rise before a period. Be gentle and check in.' },
};

/** Her side: a card in Settings to share a small status with one partner. */
export function SharePartnerCard() {
  const { data, update, forecast, toast } = useApp();
  const sh = data.settings.partner;
  const [busy, setBusy] = useState(false);
  const [stop, setStop] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [pending, setPending] = useState(0);
  useEffect(() => onPending(setPending), []);
  const [note, setNote] = useState(sh?.note ?? '');
  const setSh = (p: PartnerShare | undefined) => update((d) => ({ ...d, settings: { ...d.settings, partner: p } }));

  const start = async () => {
    setBusy(true);
    try {
      const base = { phase: true, fertile: false, mood: false, since: new Date().toISOString() };
      const creds = await createShare(buildStatus(data, forecast, { ...base, id: '', key: '', token: '' }));
      setSh({ ...base, ...creds });
    } catch { toast('Could not reach the server. Try again in a minute.'); }
    setBusy(false);
  };
  const invite = async () => {
    if (!sh) return;
    const link = inviteLink(sh);
    try { await shareText('Sakhi invite', `I'm sharing my cycle with you on Sakhi. Open this link, or paste it into the Sakhi app under "I'm a partner":\n${link}`); }
    catch { await navigator.clipboard?.writeText(link).catch(() => {}); toast('Invite link copied'); }
  };

  const doStop = async () => {
    if (!sh) return;
    setStopping(true);
    const done = await stopShare(sh);
    setSh(undefined); setStop(false); setStopping(false);
    toast(done ? 'Sharing stopped' : 'Waiting for internet to finish');
  };

  if (!sh) {
    return (
      <Card title="Share with partner">
        {pending > 0 && (
          <div className="share-wait" role="status">
            <p className="small"><b>Your old shared copy is not deleted yet.</b> Sakhi could not reach the server, so your partner may still see your last update. It is no longer updated, and Sakhi deletes it as soon as it is open with internet.</p>
            <button className="btn soft" onClick={() => flush()}>Try now</button>
          </div>
        )}
        <p className="small">Let your partner see when your period is coming, so they can plan and be there for you. They get a heads-up notification before it starts.</p>
        <p className="muted tiny">Your partner sees your name, whether your period is on, when the next one is due, and pregnancy mode if you use it. You choose anything more. You can stop any time.</p>
        <button className="btn primary mt" disabled={busy} onClick={start}><Icon n="link" size={18} />{busy ? 'Setting up…' : 'Start sharing'}</button>
      </Card>
    );
  }
  const T = ({ k, label, hint }: { k: 'phase' | 'fertile' | 'mood'; label: string; hint: string }) => (
    <div className="set-row">
      <div><div>{label}</div><div className="muted tiny">{hint}</div></div>
      <div className="set-ctl"><button type="button" role="switch" aria-checked={sh[k]} className={'switch' + (sh[k] ? ' on' : '')} onClick={() => setSh({ ...sh, [k]: !sh[k] })}><i /></button></div>
    </div>
  );
  return (
    <Card title="Share with partner">
      <div className="share-on"><span className="dot-live" />Sharing is on</div>
      <p className="muted tiny">Always shared: your name, whether your period is on, when the next one is due or late, and pregnancy mode if you use it.</p>
      <T k="phase" label="Cycle phase" hint="For example: luteal, day 22" />
      <T k="fertile" label="Fertile window" hint="Off by default" />
      <T k="mood" label="Today's mood" hint="From what you log" />
      <label className="muted tiny" htmlFor="pnote">Note for your partner</label>
      <div className="row gap">
        <input id="pnote" className="input" maxLength={140} placeholder="Craving chocolate…" value={note} onChange={(e) => setNote(e.target.value)} />
        <button className="btn soft" style={{ flex: 'none' }} onClick={() => { setSh({ ...sh, note }); toast(note.trim() ? 'Note sent' : 'Note cleared'); }}>Send</button>
      </div>
      <div className="row gap mt">
        <button className="btn primary" onClick={invite}><Icon n="arrow" size={18} />Send invite</button>
        <button className="btn danger" onClick={() => setStop(true)}>Stop sharing</button>
      </div>
      {stop && (
        <Sheet onClose={() => setStop(false)} title="Stop sharing?">
          <p className="small">Your status is deleted from the server and your partner stops seeing it. You can start again later with a new invite.</p>
          <div className="row gap mt">
            <button className="btn soft" disabled={stopping} onClick={() => setStop(false)}>Cancel</button>
            <button className="btn danger" disabled={stopping} onClick={doStop}>{stopping ? 'Stopping…' : 'Stop sharing'}</button>
          </div>
        </Sheet>
      )}
    </Card>
  );
}

/** Partner side: enter the invite. */
export function PartnerJoin({ onJoined, onBack }: { onJoined: () => void; onBack: () => void }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const join = async () => {
    const inv = parseInvite(text);
    if (!inv) { setErr('That does not look like a Sakhi invite. Paste the whole link.'); return; }
    setBusy(true); setErr('');
    const r = await fetchStatus(inv);
    setBusy(false);
    if (!r.ok) { setErr(r.reason === 'stopped' ? 'This invite is no longer active.' : 'Could not connect. Check your internet and try again.'); return; }
    await setLink({ ...inv, last: r.status, lastFetch: new Date().toISOString() });
    onJoined();
  };
  return (
    <div className="onboard ob-peach">
      <div className="ob-screen q">
      <div className="ob-top"><button className="ob-back" onClick={onBack} aria-label="Back"><Icon n="left" size={20} /></button></div>
      <h1>Join as a partner</h1>
      <p className="ob-sub">Paste the invite link she sent you. You'll see when her period is coming and get a heads-up before it starts.</p>
      <textarea className="ob-input partner-paste" rows={4} placeholder="https://sakhi…/#partner=…" value={text} onChange={(e) => setText(e.target.value)} />
      {err && <p className="err">{err}</p>}
      <p className="ob-note">You only see what she chooses to share. She can stop sharing at any time.</p>
      <div style={{ flex: 1 }} />
      <div className="ob-foot">
        <button className="ob-btn dark" disabled={busy} onClick={join}>{busy ? 'Connecting…' : 'Connect'}</button>
      </div>
      </div>
    </div>
  );
}

/** Partner side: the status screen. */
export function PartnerHome({ onLeave }: { onLeave: () => void }) {
  const [link, setL] = useState<PartnerLink | null>(null);
  const [state, setState] = useState<'idle' | 'loading' | 'offline' | 'stopped'>('loading');
  const [leave, setLeave] = useState(false);
  const [notif, setNotif] = useState<string>('granted');
  const [us, setUs] = useState(false);
  const creds = useMemo(() => (link ? { id: link.id, key: link.key } : null), [link?.id, link?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  const room = useRoom(state === 'stopped' ? null : creds, 'partner', link?.myName, us, link?.noteWidget !== false);
  if (link?.last?.name && !room.names.her) room.names.her = link.last.name;
  const saveLink = async (patch: Partial<PartnerLink>) => { const l = await getLink(); if (!l) return; const nl = { ...l, ...patch }; await setLink(nl); setL(nl); };
  const usRef = useRef(us);
  usRef.current = us;
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const h = CapApp.addListener('backButton', () => { if (usRef.current) setUs(false); else CapApp.exitApp(); });
    return () => { h.then((x) => x.remove()); };
  }, []);

  const refresh = async () => {
    const l = await getLink();
    if (!l) return onLeave();
    setL(l); setState('loading');
    const r = await fetchStatus(l);
    if (r.ok) {
      await partnerNotify(l.last, r.status);
      const nl = { ...l, last: r.status, lastFetch: new Date().toISOString() };
      await setLink(nl); setL(nl); setState('idle');
      await setPartnerWidget(r.status);
    } else setState(r.reason);
  };
  useEffect(() => {
    refresh();
    if (Capacitor.isNativePlatform()) {
      LocalNotifications.checkPermissions().then((p) => setNotif(p.display));
      const h = CapApp.addListener('resume', () => refresh());
      return () => { h.then((x) => x.remove()); };
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const s: SharedStatus | undefined = link?.last;
  if (us && creds) {
    return (
      <main className="app partner chat-open">
        <UsScreen room={room} me="partner" myName={link?.myName} onBack={() => setUs(false)}
          onName={(n) => saveLink({ myName: n })}
          widget={link?.noteWidget !== false} onWidget={(on) => saveLink({ noteWidget: on })} />
      </main>
    );
  }
  const h = s ? headline(s) : null;
  const ph = s?.phase ? PHASE[s.phase] : null;

  return (
    <main className="app partner">
      <div className="greet">
        <div><div className="muted small">Partner view</div><h1 className="greet-name">Sakhi</h1></div>
        <div className="greet-btns"><button className="round-btn" onClick={refresh} aria-label="Refresh"><Icon n="wave" size={18} /></button></div>
      </div>

      {state === 'stopped' ? (
        <Card><h3>Sharing has stopped</h3><p className="small">She turned off sharing, so there's nothing to show. If she shares again, she'll send you a new invite.</p>
          <button className="btn primary mt" onClick={async () => { await setLink(null); onLeave(); }}>Enter a new invite</button></Card>
      ) : !s ? (
        <Card><div className="center"><Mascot size={64} /></div><p className="small center">Loading…</p></Card>
      ) : (
        <>
          <div className="card partner-hero">
            <Mascot size={72} mood={s.periodNow ? 'sleepy' : 'happy'} />
            <h2>{h!.big}</h2>
            <p className="small">{h!.small}</p>
            {s.next && !s.periodNow && <p className="muted tiny">Predictions are estimates, not certainties.</p>}
          </div>
          <UsCard room={room} me="partner" onOpen={() => setUs(true)} />
          {s.note && <Card title="Her note"><p className="partner-note">“{s.note}”</p></Card>}
          {(ph || s.mood) && (
            <Card title="Today">
              {ph && <p className="small"><b>{ph.label} phase</b>{s.cycleDay ? ` · day ${s.cycleDay}` : ''}</p>}
              {ph && <p className="small">{ph.tip}</p>}
              {s.mood && <p className="small"><b>Mood:</b> {s.mood}</p>}
            </Card>
          )}
          {s.fertile && <Card title="Fertile window"><p className="small">{fmtDate(s.fertile.start, 'en')} – {fmtDate(s.fertile.end, 'en')}</p><p className="muted tiny">Not reliable as birth control.</p></Card>}
          <Card title="How to help">
            <p className="small check-line"><Icon n="check" size={15} />Ask how she feels, and listen</p>
            <p className="small check-line"><Icon n="check" size={15} />Keep pads, painkillers or a heat pad at home</p>
            <p className="small check-line"><Icon n="check" size={15} />Take on a chore or two in the first days</p>
          </Card>
        </>
      )}
      {state === 'offline' && <p className="muted tiny center">Offline. Showing the last update{link?.lastFetch ? ` from ${new Date(link.lastFetch).toLocaleString()}` : ''}.</p>}
      {Capacitor.isNativePlatform() && notif !== 'granted' && (
        <Card><p className="small">Turn on notifications to get a heads-up before her period.</p>
          <button className="btn primary mt" onClick={async () => { const p = await LocalNotifications.requestPermissions(); setNotif(p.display); refresh(); }}><Icon n="bell" size={18} />Turn on notifications</button></Card>
      )}
      {!Capacitor.isNativePlatform() && <p className="muted tiny center">Install the Sakhi app to get notifications.</p>}
      <button className="link center-block mt" onClick={() => setLeave(true)}>Disconnect</button>
      <p className="center"><PrivacyLink /></p>
      {leave && (
        <Sheet onClose={() => setLeave(false)} title="Disconnect?">
          <p className="small">You'll stop seeing her updates on this phone. She'd need to send you the invite again.</p>
          <div className="row gap mt">
            <button className="btn soft" onClick={() => setLeave(false)}>Cancel</button>
            <button className="btn danger" onClick={async () => { await setLink(null); onLeave(); }}>Disconnect</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}
