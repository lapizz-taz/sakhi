import { useEffect, useState, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { buildForecast, isHormonal } from '../engine/cycle';
import { addDays, todayISO } from '../engine/dates';
import { fmtDate, makeT } from '../i18n';
import { CONDITIONS, CONTRACEPTION, FLOWS_Q, GOALS, PAIN_Q, REGULARITY, SIGNS, STAGES, USUAL_MOODS, USUAL_SYMPTOMS } from '../profileOptions';
import { ensurePermission } from '../reminders';
import { defaultSettings, type AppData, type DayLog, type Lang, type Profile, type Reminders } from '../types';
import { Guide, Mascot, PinPad, Stepper, type MascotMood } from './common';
import { Icon } from './icons';

const CYCLES: [string, number][] = [
  ['21 to 24 days', 23], ['25 to 28 days', 28], ['29 to 32 days', 30], ['33 to 35 days', 34], ['Longer than 35 days', 40], ['Not sure', 28],
];

type Step = 'welcome' | 'privacy' | 'name' | 'age' | 'goal' | 'last' | 'history' | 'length' | 'regular' | 'flow' | 'pain'
  | 'bc' | 'stage' | 'cond' | 'symptoms' | 'signs' | 'notify' | 'pin' | 'pin2' | 'building' | 'ready';
const QUESTIONS: Step[] = ['name', 'age', 'goal', 'last', 'history', 'length', 'regular', 'flow', 'pain', 'bc', 'stage', 'cond', 'symptoms', 'signs', 'notify'];
const ORDER: Step[] = ['welcome', 'privacy', ...QUESTIONS, 'pin', 'pin2', 'building', 'ready'];

const SYM_LABEL: Record<string, string> = {
  cramps: 'Cramps', backache: 'Backache', headache: 'Headache', bloating: 'Bloating', tender_breasts: 'Tender breasts',
  acne: 'Acne', fatigue: 'Tiredness', cravings: 'Cravings', nausea: 'Nausea', insomnia: 'Poor sleep',
  mood_swings: 'Mood swings', irritable: 'Irritable', anxious: 'Anxious', sad: 'Low or sad',
};

function Check() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#b25fd8" />
      <path d="M7.5 12.5l3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
  );
}

/** Single-choice list: label plus an optional one-line explanation. */
function Pick<K extends string>({ opts, value, onPick }: { opts: [K, string, string?][]; value?: K; onPick: (k: K) => void }) {
  return (
    <div className="ob-opts">
      {opts.map(([k, label, sub]) => (
        <button key={k} className={'ob-opt' + (k === value ? ' on' : '')} aria-pressed={k === value} onClick={() => onPick(k)}>
          <span className="ob-opt-t"><span>{label}</span>{sub && <small>{sub}</small>}</span>{k === value && <Check />}
        </button>
      ))}
    </div>
  );
}

/** Multi-choice chips. */
function Multi<K extends string>({ opts, value, onChange }: { opts: [K, string][]; value: K[]; onChange: (v: K[]) => void }) {
  return (
    <div className="ob-chips">
      {opts.map(([k, label]) => {
        const on = value.includes(k);
        return <button key={k} className={'ob-chip' + (on ? ' on' : '')} aria-pressed={on}
          onClick={() => onChange(on ? value.filter((x) => x !== k) : [...value, k])}>{label}</button>;
      })}
    </div>
  );
}

/** One question screen: progress, title, explanation, answers, then Continue (and Skip when optional). */
function Q({ n, total, onBack, onNext, title, sub, children, skip = true, label, guide }: {
  guide?: [string, MascotMood?, string?]; n: number; total: number; onBack: () => void; onNext: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; skip?: boolean; label: string;
}) {
  return (
    <div className="ob-screen q">
      <div className="ob-top">
        <button className="ob-back" onClick={onBack} aria-label="Back"><Icon n="left" size={20} /></button>
        <div className="ob-prog" role="progressbar" aria-valuemin={1} aria-valuemax={total} aria-valuenow={n} aria-label={`Question ${n} of ${total}`}>
          <i style={{ width: `${(n / total) * 100}%` }} />
        </div>
        <span className="ob-count">{n}/{total}</span>
      </div>
      {guide && <Guide line={guide[0]} mood={guide[1]} beat={guide[2]} />}
      <h1>{title}</h1>
      {sub && <p className="ob-sub">{sub}</p>}
      {children}
      <div className="grow" />
      <div className="ob-foot">
        <button className="ob-btn dark" onClick={onNext}>{label}</button>
        {skip && <button className="ob-btn light" onClick={onNext}>Skip</button>}
      </div>
    </div>
  );
}

export function Onboarding({ initialLang, onDone, onPartner }: { initialLang: Lang; onDone: (data: AppData, pin: string) => Promise<void>; onPartner?: () => void }) {
  const lang = initialLang;
  const t = makeT(lang);
  const today = todayISO();
  const [step, setStep] = useState<Step>('welcome');
  const [name, setName] = useState('');
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [last, setLast] = useState<string | null>(addDays(today, -10));
  const [prev1, setPrev1] = useState('');
  const [prev2, setPrev2] = useState('');
  const [cyc, setCyc] = useState(1);
  const [period, setPeriod] = useState(5);
  const [p, setP] = useState<Profile>({});
  const [rem, setRem] = useState<Reminders>(defaultSettings(lang).reminders);
  const [pillTime, setPillTime] = useState('21:00');
  const [pillRemind, setPillRemind] = useState(true);
  const [perm, setPerm] = useState<'idle' | 'granted' | 'denied' | 'web'>('idle');
  const [pin1, setPin1] = useState('');
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState<AppData | null>(null);
  const [data, setData] = useState<AppData | null>(null);

  const setProf = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const onPill = p.contraception === 'pill' || p.contraception === 'minipill';

  // Real period starts the user gave, oldest first, each at least 15 days before the next.
  const history = (): string[] => {
    if (!last) return [];
    const out = [last];
    for (const d of [prev1, prev2]) if (d && d <= addDays(out[0], -15)) out.unshift(d);
    return out;
  };

  const build = (): AppData => {
    const base = defaultSettings(lang);
    const profile: Profile = { ...p, birthYear: birthYear ?? undefined };
    if (demo) return { ...demo, settings: { ...demo.settings, lang, name: name.trim() || undefined, profile } };
    const logs: Record<string, DayLog> = {};
    const heavy = p.flow === 'heavy' || p.flow === 'very_heavy';
    for (const start of history()) for (let i = 0; i < period; i++) {
      const d = addDays(start, i);
      if (d > today) break;
      logs[d] = { flow: i < 2 ? (heavy || i === 1 ? 'heavy' : 'medium') : i < period - 1 ? 'medium' : 'light' };
    }
    const meds = onPill ? [{ id: 'pill', name: p.contraception === 'minipill' ? 'Mini pill' : 'Birth control pill', remind: pillRemind, time: pillTime }] : [];
    return {
      version: 1, createdAt: new Date().toISOString(), logs, meds,
      settings: {
        ...base, name: name.trim() || undefined, cycleLength: CYCLES[cyc][1], periodLength: period,
        reminders: { ...rem, fertile: rem.fertile && p.goal === 'conceive' && !isHormonal(p) }, profile,
      },
    };
  };

  useEffect(() => {
    if (step !== 'building') return;
    const id = setTimeout(() => setStep('ready'), 1400);
    return () => clearTimeout(id);
  }, [step]);

  const idx = ORDER.indexOf(step);
  const next = () => { let n = ORDER[idx + 1]; if (n === 'history' && !last) n = 'length'; setStep(n); window.scrollTo(0, 0); };
  const prev = () => { let n = ORDER[idx - 1]; if (n === 'history' && !last) n = 'last'; setStep(n); };
  const who = name.trim();
  const say = (): [string, MascotMood?, string?] => {
    switch (step) {
      case 'name': return who ? [`Nice to meet you, ${who}`, 'wink', 'named'] : ["Hi, I'm Sakhi. I'll walk you through this"];
      case 'age': return birthYear ? ['Thanks. That helps me read your cycle'] : ['About two minutes left, I promise'];
      case 'goal': return p.goal === 'conceive' ? ["I'll put your fertile days up front", 'wow']
        : p.goal === 'symptoms' ? ["Let's find your patterns together"]
        : p.goal === 'condition' ? ["I'll keep a close eye on things with you"]
        : p.goal ? ["Good. I'll keep your dates clear"] : ['What would help you most?'];
      case 'last': return last ? ['This one matters most. Thank you'] : ["That's okay. I'll start when you log your next period", 'care'];
      case 'history': return prev2 ? ['Three dates. Now I can learn your real rhythm', 'wow']
        : prev1 ? ['Great, that already helps a lot'] : ['Optional, but every date sharpens my guess'];
      case 'length': return cyc === 5 ? ["No problem. I'll learn it as you log"]
        : cyc === 4 ? ["Long cycles are common. I'll widen my ranges"] : ['Most cycles are 21 to 35 days'];
      case 'regular': return p.regularity === 'irregular' ? ["Got it. I'll be honest about how sure I am", 'care']
        : p.regularity === 'very' ? ['Lucky you. My guesses can be tight', 'wink'] : ['Every body has its own rhythm'];
      case 'flow': return p.flow === 'very_heavy' ? ['Very heavy flow is worth telling a doctor about', 'care']
        : p.flow ? ['Noted. I can spot changes over time'] : ['Think of your heaviest day'];
      case 'pain': return p.pain === 'severe' ? ["I'm sorry. Pain like that deserves a check-up", 'care']
        : p.pain === 'none' ? ['That is good to hear', 'wink'] : p.pain ? ["I'll show you what can help"] : ["Be honest, I won't judge"];
      case 'bc': return p.contraception && !['none', 'condoms', 'iud_copper'].includes(p.contraception)
        ? ["I'll read your cycle with that in mind"] : p.contraception ? ['Thanks, noted'] : ['This changes how I read your cycle'];
      case 'stage': return p.stage && p.stage !== 'none' ? ["Cycles can wander for a while. I'll allow for it", 'care'] : ['Past halfway now'];
      case 'cond': return (p.conditions ?? []).length ? ['Thank you for trusting me. This stays on your phone', 'care'] : ['Only you will ever see this'];
      case 'symptoms': { const n = (p.usualSymptoms ?? []).length;
        return n ? [`I'll watch for ${n === 1 ? 'that one' : `these ${n}`} in your logs`] : ['Pick any you often feel']; }
      case 'signs': return (p.signs ?? []).length ? ['Body signs make me much more accurate', 'wow'] : ['Not tracking any yet is fine'];
      case 'notify': return ['Last one. I only nudge you, never anyone else', 'wink'];
      default: return [''];
    }
  };
  const qp = { n: QUESTIONS.indexOf(step) + 1, total: QUESTIONS.length, onBack: prev, onNext: next, label: t('continue'), guide: say() };

  const f = data ? buildForecast(data.logs, data.settings, today) : null;
  const year = Number(today.slice(0, 4));
  const allowNotify = async () => {
    if (!Capacitor.isNativePlatform()) { setPerm('web'); return; }
    setPerm((await ensurePermission()) ? 'granted' : 'denied');
  };
  const tog = (k: keyof Reminders, label: ReactNode, sub?: ReactNode) => (
    <label className="ob-tog"><span>{label}{sub && <small>{sub}</small>}</span>
      <input type="checkbox" checked={!!rem[k]} onChange={(e) => setRem({ ...rem, [k]: e.target.checked })} /></label>
  );

  return (
    <div className="onboard ob-peach">
      {step === 'welcome' && (
        <div className="ob-screen">
          <div className="ob-art" aria-hidden="true">
            <div className="ob-tile"><span className="ob-hello"><Mascot size={92} /></span></div>
            <span className="ob-orb o1"><Icon n="calendar" size={26} /></span>
            <span className="ob-orb o2"><Icon n="moon" size={30} /></span>
            <span className="ob-orb o3"><Icon n="lock" size={26} /></span>
            <span className="ob-orb o4"><Icon n="heart" size={26} /></span>
          </div>
          <h1>Your cycle, kept on your phone</h1>
          <p className="ob-sub">A few questions about your body let Sakhi predict your cycle from day one. Everything is encrypted on this device, with no account.</p>
          <button className="ob-btn dark" onClick={next}>Get started</button>
          <button className="ob-btn light" onClick={next}>How privacy works</button>
          {onPartner && <button className="link partner-entry" onClick={onPartner}>I'm a partner and have an invite</button>}
          {import.meta.env.DEV && (
            <button className="link tiny" onClick={async () => { const m = await import('../demo'); setDemo(m.demoData(lang)); setStep('pin'); }}>[dev] load demo history</button>
          )}
        </div>
      )}
      {step === 'privacy' && (
        <div className="ob-screen">
          <div className="ob-ball"><Icon n="shield" size={64} sw={1.6} /></div>
          <div className="grow" />
          <h1>Know your phase,<br />every day</h1>
          <p className="ob-sub">{t('disclaimer_full')}</p>
          <div className="ob-card">
            {[1, 2, 3].map((i) => <p key={i} className="check-line"><Icon n="check" size={15} />{t('privacy_' + i)}</p>)}
          </div>
          <button className="ob-btn dark" onClick={next}>{t('i_understand')}</button>
        </div>
      )}
      {step === 'name' && (
        <Q {...qp} title={<>What should Sakhi<br />call you?</>} sub="Shown in your greeting. It never leaves this phone.">
          <label htmlFor="ob-name" className="ob-label">Name or nickname</label>
          <input id="ob-name" className="ob-input" placeholder="For example, Mitu" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </Q>
      )}
      {step === 'age' && (
        <Q {...qp} title="What year were you born?" sub="Cycles change with age: often irregular in the first years, and again before menopause.">
          <div className="ob-card date">
            <label htmlFor="ob-year" className="ob-label">Birth year</label>
            <select id="ob-year" className="ob-input" value={birthYear ?? ''} onChange={(e) => setBirthYear(e.target.value ? +e.target.value : null)}>
              <option value="">Choose a year</option>
              {Array.from({ length: 50 }, (_, i) => year - 10 - i).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </Q>
      )}
      {step === 'goal' && (
        <Q {...qp} title="What do you want from Sakhi?" sub="This changes which dates and reminders Sakhi shows first.">
          <Pick opts={GOALS} value={p.goal} onPick={(goal) => setProf({ goal })} />
        </Q>
      )}
      {step === 'last' && (
        <Q {...qp} skip={false} title={<>When did your last<br />period start?</>} sub="The first day of bleeding, not spotting. Sakhi counts your cycle from here.">
          <div className="ob-card date">
            <label htmlFor="ob-date" className="ob-label">Start date</label>
            <input id="ob-date" type="date" className="ob-input" max={today} value={last ?? ''} disabled={last === null}
              onChange={(e) => setLast(e.target.value || null)} />
            <label className="check"><input type="checkbox" checked={last === null} onChange={(e) => setLast(e.target.checked ? null : addDays(today, -10))} /> {t('dont_remember')}</label>
          </div>
          <div className="ob-info"><Icon n="info" size={16} />Not sure? Pick your best guess. You can correct it in the calendar.</div>
        </Q>
      )}
      {step === 'history' && (
        <Q {...qp} title={<>Do you remember the<br />periods before that?</>}
          sub="Each real start date you add means Sakhi learns your own cycle length now, instead of guessing.">
          <div className="ob-card date">
            <label htmlFor="ob-p1" className="ob-label">The one before</label>
            <input id="ob-p1" type="date" className="ob-input" max={last ? addDays(last, -15) : today} value={prev1} onChange={(e) => setPrev1(e.target.value)} />
            <label htmlFor="ob-p2" className="ob-label">And the one before that</label>
            <input id="ob-p2" type="date" className="ob-input" max={prev1 ? addDays(prev1, -15) : today} value={prev2} disabled={!prev1} onChange={(e) => setPrev2(e.target.value)} />
          </div>
          <div className="ob-info"><Icon n="info" size={16} />Check an old calendar, diary or messages. Leave blank if you don't know.</div>
        </Q>
      )}
      {step === 'length' && (
        <Q {...qp} skip={false} title={<>How long is your<br />cycle, usually?</>} sub="From the first day of one period to the day before the next.">
          <Pick opts={CYCLES.map(([l], i) => [String(i), l] as [string, string])} value={String(cyc)} onPick={(k) => setCyc(+k)} />
          <div className="ob-row">
            <span>{t('period_len_q')}</span>
            <Stepper value={period} min={1} max={12} onChange={(v) => v && setPeriod(v)} format={(v) => t('days_n', { n: v })} />
          </div>
        </Q>
      )}
      {step === 'regular' && (
        <Q {...qp} title="How regular are your periods?" sub="Sakhi uses this to decide how wide its date ranges should be.">
          <Pick opts={REGULARITY} value={p.regularity} onPick={(regularity) => setProf({ regularity })} />
        </Q>
      )}
      {step === 'flow' && (
        <Q {...qp} title="How heavy is your flow?" sub="On your heaviest day.">
          <Pick opts={FLOWS_Q} value={p.flow} onPick={(flow) => setProf({ flow })} />
        </Q>
      )}
      {step === 'pain' && (
        <Q {...qp} title="How painful are your periods?" sub="Period pain is common, but pain that stops your day is worth checking.">
          <Pick opts={PAIN_Q} value={p.pain} onPick={(pain) => setProf({ pain })} />
        </Q>
      )}
      {step === 'bc' && (
        <Q {...qp} title="Do you use birth control?" sub="Hormonal methods change bleeding and ovulation, so Sakhi reads your cycle differently.">
          <Pick opts={CONTRACEPTION} value={p.contraception} onPick={(contraception) => setProf({ contraception })} />
        </Q>
      )}
      {step === 'stage' && (
        <Q {...qp} title="Does any of this apply to you now?" sub="Each of these can make cycles less predictable for a while.">
          <Pick opts={STAGES} value={p.stage} onPick={(stage) => setProf({ stage })} />
        </Q>
      )}
      {step === 'cond' && (
        <Q {...qp} title="Have you been diagnosed with any of these?" sub="Choose all that apply. Only you can see this.">
          <Multi opts={CONDITIONS} value={p.conditions ?? []} onChange={(conditions) => setProf({ conditions })} />
        </Q>
      )}
      {step === 'symptoms' && (
        <Q {...qp} title="What do you usually feel around your period?" sub="Choose all that apply. Sakhi will look for these patterns in your logs.">
          <Multi opts={[...USUAL_SYMPTOMS, ...USUAL_MOODS].map((k) => [k, SYM_LABEL[k]] as [string, string])}
            value={p.usualSymptoms ?? []} onChange={(usualSymptoms) => setProf({ usualSymptoms })} />
        </Q>
      )}
      {step === 'signs' && (
        <Q {...qp} title="Do you track any body signs?" sub="These let Sakhi confirm ovulation from your own data, which makes the next period date much more accurate.">
          <Multi opts={SIGNS.map(([k, l]) => [k, l] as [typeof k, string])} value={p.signs ?? []} onChange={(signs) => setProf({ signs })} />
          <p className="ob-note">None yet? That's fine. You can log them any day from the + button.</p>
        </Q>
      )}
      {step === 'notify' && (
        <Q {...qp} skip={false} title="Which reminders do you want?" sub="Reminders are made on this phone. Nothing is sent over the internet.">
          <div className="ob-card toggles">
            {tog('periodBefore', 'Before my period', `${rem.periodDaysBefore} days before`)}
            {tog('pms', 'PMS heads-up', 'A few days before, when PMS often starts')}
            {tog('periodDay', 'On the expected day')}
            {p.goal === 'conceive' && !isHormonal(p) && tog('fertile', 'Fertile window')}
            {tog('dailyLog', 'Daily log nudge', `At ${rem.dailyTime}`)}
            {onPill && (
              <label className="ob-tog"><span>Pill reminder<small>Every day</small></span>
                <span className="row gap center-v">
                  <input type="time" className="ob-time" value={pillTime} onChange={(e) => e.target.value && setPillTime(e.target.value)} aria-label="Pill time" />
                  <input type="checkbox" checked={pillRemind} onChange={(e) => setPillRemind(e.target.checked)} aria-label="Pill reminder" />
                </span></label>
            )}
            {tog('discreet', 'Discreet text', 'Lock screen shows only "You have a reminder"')}
          </div>
          {perm === 'idle' && <button className="ob-btn light" onClick={allowNotify}><Icon n="bell" size={18} />Allow notifications</button>}
          {perm === 'granted' && <p className="ob-note">Notifications are on.</p>}
          {perm === 'denied' && <p className="ob-note">Notifications are blocked. You can turn them on later in Android settings.</p>}
          {perm === 'web' && <p className="ob-note">Notifications work in the Android app.</p>}
        </Q>
      )}
      {step === 'pin' && (
        <PinPad lang={lang} key="p1" title="Lock Sakhi with a PIN" hint={t('pin_hint')} error={err}
          onSubmit={(x) => { setPin1(x); setErr(''); setStep('pin2'); }} />
      )}
      {step === 'pin2' && (
        <PinPad lang={lang} key="p2" title={t('confirm_pin')} error=""
          onSubmit={(x) => { if (x === pin1) { setPin(x); setData(build()); setStep('building'); } else { setErr(t('pin_mismatch')); setStep('pin'); } }} />
      )}
      {step === 'building' && (
        <div className="ob-screen center">
          <div className="ob-think"><Mascot size={84} mood="sleepy" /></div>
          <h1>Building your forecast</h1>
          <p className="ob-sub">Working out your phases, next period and fertile window from your answers.</p>
        </div>
      )}
      {step === 'ready' && data && (
        <div className="ob-screen">
          <div className="ob-mascot-done"><Mascot size={84} mood="wow" /></div>
          <h1 className="center-t">Your forecast is ready</h1>
          <p className="ob-sub center-t">
            {f && !f.empty && f.phaseToday && f.nextPeriod
              ? `Day ${f.cycleDay} of your cycle, in the ${t('ph_' + f.phaseToday).toLowerCase()} phase. Next period around ${fmtDate(f.nextPeriod.date, lang)}, give or take ${f.nextPeriod.plusMinus} ${f.nextPeriod.plusMinus === 1 ? "day" : "days"}.`
              : 'Log your next period and Sakhi starts predicting.'}
          </p>
          {f && f.stats.n > 0 && !demo && <p className="ob-note center-t">Learned from the {f.stats.n + 1} period dates you gave.</p>}
          <ol className="ob-card steps">
            <li><b>Log today</b><span>Flow, symptoms and mood in a few taps</span></li>
            <li><b>See your phase</b><span>Start and end dates for this cycle and the next three</span></li>
            <li><b>Read the guides</b><span>Plain answers on pain, heavy periods, PCOS and more</span></li>
          </ol>
          <div className="grow" />
          <p className="ob-fine">Predictions are estimates. Not for birth control or diagnosis.</p>
          <button className="ob-btn dark" disabled={busy} onClick={async () => { setBusy(true); await onDone(data, pin); }}>
            {busy ? t('unlocking') : 'Open Sakhi'}
          </button>
        </div>
      )}
    </div>
  );
}
