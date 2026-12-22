import { useState } from 'react';
import { AskCard } from './Chat';
import { UsCard } from './Us';
import { PHASES, type CyclePlan } from '../engine/cycle';
import { addDays, diffDays } from '../engine/dates';
import { fmtDate, fmtDateLong, fmtRange, localDigits } from '../i18n';
import { ConfChip, Mascot, PHASE_COLOR, Sheet } from './common';
import { useApp } from './ctx';
import { Icon, type IconName } from './icons';

/** Filled drop pair, as in the reference's period icon tile. */
function Drops({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M13 4c0 0-8 8.6-8 13.8a8 8 0 0 0 16 0C21 12.6 13 4 13 4z" fill="#F2667F" />
      <path d="M23 15c0 0-4.5 4.8-4.5 7.7a4.5 4.5 0 0 0 9 0c0-2.9-4.5-7.7-4.5-7.7z" fill="#F58AA0" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}

/** Period length for the last six periods, latest highlighted with a tooltip. */
function PeriodBars() {
  const { t, forecast: f } = useApp();
  const ps = f.periods.slice(-6);
  if (!ps.length) return null;
  const max = Math.max(...ps.map((p) => p.length));
  const min = Math.min(...ps.map((p) => p.length)) - 1;
  const month = (iso: string) => new Intl.DateTimeFormat("en-US", { month: "short", timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));
  return (
    <div className="pbars" role="img" aria-label={t("period_lengths")}>
      {ps.map((p, i) => {
        const last = i === ps.length - 1;
        const label = t("n_day", { n: p.length });
        return (
          <div key={p.start} className="pbar-col">
            <div className="pbar-area">
              <div className={"pbar" + (last ? " on" : "")} style={{ height: `${38 + ((p.length - min) / Math.max(1, max - min)) * 62}%` }}>
                {last ? <span className="pbar-tip">{label}</span> : <span className="pbar-lbl">{label}</span>}
              </div>
            </div>
            <div className="pbar-m">{month(p.start)}</div>
          </div>
        );
      })}
    </div>
  );
}

function Leaf() {
  return (
    <svg className="t2-leaf" viewBox="0 0 120 120" aria-hidden="true">
      <g fill="currentColor">
        <path d="M60 116C53 84 54 44 60 6c6 38 7 78 0 110z" />
        <path d="M58 112C46 86 28 66 4 50c30 4 50 26 54 62z" />
        <path d="M62 112c4-36 24-58 54-62-24 16-42 36-54 62z" />
        <path d="M58 116C40 104 22 100 2 100c22-8 44-4 56 16z" />
        <path d="M62 116c12-20 34-24 56-16-20 0-38 4-56 16z" />
      </g>
    </svg>
  );
}

function CycleBar({ c, label, now }: { c: CyclePlan; label: string; now?: number }) {
  const { t, lang } = useApp();
  return (
    <div className="cbar">
      <div className="cbar-h">
        <b>{label}</b>
        <span className="muted">{fmtRange(c.start, c.end, lang)}</span>
        {c.offset > 0 && <ConfChip c={c.startConfidence} t={t} />}
      </div>
      <div className="cbar-track">
        {PHASES.map((p) => {
          const r = c.phases[p];
          if (!r) return null;
          return <span key={p} style={{ flexGrow: diffDays(r.end, r.start) + 1, background: PHASE_COLOR[p] }} title={t('ph_' + p)} />;
        })}
        {now != null && <i className="cbar-now" style={{ left: `${((now - 0.5) / c.length) * 100}%` }} />}
      </div>
      <div className="cbar-legend">
        {PHASES.map((p) => {
          const r = c.phases[p];
          if (!r) return null;
          return (
            <div key={p}>
              <span className="dot" style={{ background: PHASE_COLOR[p] }} />
              <span className="cl-name">{t('ph_' + p)}</span>
              <span className="cl-date">{fmtRange(r.start, r.end, lang)}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Stat({ icon, label, value, sub, children }: { icon: IconName; label: string; value: string; sub?: string; children?: React.ReactNode }) {
  return (
    <div className="stat">
      <div className="stat-l"><Icon n={icon} size={16} />{label}</div>
      <div className="stat-v">{value}</div>
      {sub && <div className="stat-s">{sub}</div>}
      {children}
    </div>
  );
}

function Greeting() {
  const { t, data, go, lock } = useApp();
  const [menu, setMenu] = useState(false);
  const h = new Date().getHours();
  const hi = h < 12 ? t("hi_morning") : h < 17 ? t("hi_afternoon") : t("hi_evening");
  return (
    <header className="greet">
      <div>
        <div className="greet-hi">{hi}</div>
        <h1 className="greet-name">{data.settings.name?.trim() || t("friend")} <span aria-hidden="true">👋</span></h1>
      </div>
      <div className="greet-btns">
        <button className="round-btn" onClick={() => go('settings')} aria-label={t('profile')}><Icon n="user" size={22} /></button>
        <button className="round-btn" onClick={() => setMenu(true)} aria-label={t('menu')}><Icon n="menu" size={22} /></button>
      </div>
      {menu && (
        <Sheet onClose={() => setMenu(false)} title={t('menu')}>
          <div className="menu-list">
            <button onClick={() => { setMenu(false); go('calendar'); }}><Icon n="calendar" />{t('tab_calendar')}</button>
            <button onClick={() => { setMenu(false); go('insights'); }}><Icon n="chart" />{t('tab_insights')}</button>
            <button onClick={() => { setMenu(false); go('settings'); }}><Icon n="gear" />{t('tab_settings')}</button>
            <button onClick={() => { setMenu(false); go('learn'); }}><Icon n="book" />{t('learn')}</button>
            <button onClick={() => { setMenu(false); lock(); }}><Icon n="lock" />{t('lock_now')}</button>
          </div>
        </Sheet>
      )}
    </header>
  );
}

export function Today() {
  const { t, lang, forecast: f, today, data, openLog, setLog, go, update, room } = useApp();
  if (data.settings.pregnancy) return <PregnancyToday />;

  if (f.empty) {
    return (
      <div className="screen">
        <Greeting />
        <section className="glass empty">
          <Mascot size={96} />
          <h2>{t('empty_title')}</h2>
          <p className="muted">{t('empty_body')}</p>
          <button className="btn primary" onClick={() => setLog(today, { flow: 'medium' })}><Icon n="drop" />{t('start_period_today')}</button>
        </section>
        <Disclaimer />
      </div>
    );
  }

  const c = f.current!;
  const ph = f.phaseToday!;
  const r = c.phases[ph]!;
  const s = f.stats;
  const np = f.nextPeriod!, no = f.nextOvulation!, nf = f.nextFertile!;
  const pm = (n: number) => (n === 1 ? t('plus_minus_1') : t('plus_minus', { n }));
  const confText = s.n === 0 ? t('conf_explain_0') : s.irregular ? t('conf_explain_irregular')
    : t('conf_explain', { n: s.n, sd: pm(Math.max(1, Math.round(s.sdCycle))) });
  const inPeriod = ph === 'menstrual' && f.periodOngoing;
  let line: string;
  if (f.lateDays > 0) line = f.lateDays === 1 ? t('period_late_1') : t('period_late', { n: f.lateDays });
  else if (np.inDays === 0) line = t('period_today');
  else if (np.inDays === 1) line = t('period_tomorrow');
  else line = t('period_in', { n: np.inDays });

  const unread = room?.unread ?? 0;
  const conf = (c: string) => <span className={'d-pill ' + (c === 'high' ? 'ok' : c === 'medium' ? 'mid' : 'low')}>{t('conf_' + c)}</span>;
  const cycles = [{ c, label: t('this_cycle'), now: f.cycleDay, tag: 'Current' }, ...f.future.map((fc, i) => ({ c: fc, label: i === 0 ? t('next_cycle') : t('cycle_plus', { n: i + 1 }), now: undefined, tag: i === 0 ? 'Next' : 'Planned' }))];

  return (
    <div className="screen dash">
      <Greeting />

      <section className="glass main-card">
        <div className="mc-head">
          <div className="icon-tile"><Drops /></div>
          <div>
            <h2 className="mc-title">{inPeriod ? t("period_day_n", { n: f.cycleDay! }) : t("cycle_day_n", { n: f.cycleDay! })}</h2>
            <div className="mc-sub">{fmtDate(today, lang)} · {t("ph_" + ph)}</div>
          </div>
        </div>
        <PeriodBars />
        <div className="mc-actions">
          <button className="btn outline" onClick={() => go("calendar", { editPeriods: true })}>{t("edit_period")}</button>
          <button className="btn outline square" onClick={() => openLog(today)} aria-label={t("log_today")}><Icon n="pen" /></button>
        </div>
      </section>

      <div className="tiles2">
        <button className="tile2 mint" onClick={() => go("calendar")} aria-label={`${t("cycle_tile")} ${fmtDate(np.date, lang)}`}>
          <span className="t2-head"><span className="icon-tile sm"><Icon n="drop" size={22} sw={2.2} /></span>
            <span><span className="t2-l">{t("cycle_tile")}</span><span className="t2-v">{fmtDate(np.date, lang)}</span></span></span>
          <Leaf />
          <span className="t2-go" aria-hidden="true"><Icon n="arrow" size={16} sw={2} /></span>
        </button>
        <button className="tile2 lilac" onClick={() => go("calendar")} aria-label={`${t("ov_tile")} ${fmtDate(no.date, lang)}`}>
          <span className="t2-head"><span className="icon-tile sm"><Icon n="egg" size={22} sw={2.2} /></span>
            <span><span className="t2-l">{t("ov_tile")}</span><span className="t2-v">{fmtDate(no.date, lang)}</span></span></span>
          <Leaf />
          <span className="t2-go" aria-hidden="true"><Icon n="arrow" size={16} sw={2} /></span>
        </button>
      </div>

      {f.positivePregnancyTest && (
        <div className="banner info col"><span className="row gap"><Icon n="info" />{t('preg_pos')}</span>
          <button className="btn soft sm" onClick={() => update((d) => ({ ...d, settings: { ...d.settings, pregnancy: { lmp: c.start } } }))}>Turn on pregnancy mode</button></div>
      )}
      {f.lateDays > 0 && <div className="banner warn"><Icon n="alert" />{t('late_hint')}</div>}

      <section className="d-card">
        <div className="d-phase">
          <span className="d-sq lg" style={{ background: PHASE_COLOR[ph] }} />
          <div><h2>{t('ph_' + ph)} {t('phase_suffix')}</h2><div className="d-sub">{fmtRange(r.start, r.end, lang)} · {line}</div></div>
        </div>
        <p className="d-body">{t('phd_' + ph)}</p>
        {!f.periodOngoing && <button className="d-btn mt" onClick={() => setLog(today, { flow: 'medium' })}><Icon n="drop" size={16} />{t('period_started')}</button>}
      </section>

      <section className="d-card">
        <div className="d-head"><h2>Upcoming</h2><button className="d-link" onClick={() => go('calendar')}>View all</button></div>
        <div className="d-table" role="table">
          <div className="d-tr d-th" role="row"><span role="columnheader">Event</span><span role="columnheader">Date</span><span role="columnheader">Confidence</span></div>
          <button className="d-tr" role="row" onClick={() => go('calendar')}>
            <span className="d-ev"><i className="d-sq" style={{ background: PHASE_COLOR.menstrual }} />{t('next_period')}</span>
            <span><b>{fmtDate(np.date, lang)}</b><small>{pm(np.plusMinus)}</small></span>{conf(np.confidence)}
          </button>
          <button className="d-tr" role="row" onClick={() => go('calendar')}>
            <span className="d-ev"><i className="d-sq" style={{ background: PHASE_COLOR.ovulation }} />{t('ovulation')}</span>
            <span><b>{fmtDate(no.date, lang)}</b><small>{no.source === 'predicted' ? pm(no.plusMinus) : 'Confirmed'}</small></span>{conf(no.confidence)}
          </button>
          <button className="d-tr" role="row" onClick={() => go('calendar')}>
            <span className="d-ev"><i className="d-sq" style={{ background: PHASE_COLOR.follicular }} />{t('fertile_window')}</span>
            <span><b>{fmtRange(nf.range.start, nf.range.end, lang)}</b></span>{conf(nf.confidence)}
          </button>
        </div>
        <p className="d-foot">{confText} {s.lutealLearned ? t('luteal_learned', { n: s.luteal }) : t('luteal_default', { n: s.luteal })}</p>
        {f.caveats.length > 0 && <div className="d-caveats">{f.caveats.map((k) => <p key={k}><Icon n="info" size={14} />{t(k)}</p>)}</div>}
      </section>

      <section className="d-card d-carousel-card">
        <div className="d-head"><h2>{t('phases_title')}</h2></div>
        <div className="d-carousel">
          {cycles.map((x) => (
            <div key={x.c.start} className="d-cyc">
              <div className="d-cyc-top">
                <span className={'d-tag' + (x.tag === 'Current' ? ' on' : '')}>{x.tag}</span>
                <div className="d-track">
                  {PHASES.map((p) => { const pr = x.c.phases[p]; return pr ? <span key={p} style={{ flexGrow: diffDays(pr.end, pr.start) + 1, background: PHASE_COLOR[p] }} /> : null; })}
                  {x.now != null && <i style={{ left: `${((x.now - 0.5) / x.c.length) * 100}%` }} />}
                </div>
              </div>
              <b className="d-cyc-t">{x.label}</b>
              <span className="d-cyc-s">{fmtRange(x.c.start, x.c.end, lang)} · {x.c.length} days</span>
              <div className="d-cyc-legend">
                {PHASES.map((p) => { const pr = x.c.phases[p]; return pr ? <span key={p}><i style={{ background: PHASE_COLOR[p] }} />{t('ph_' + p)}<em>{fmtRange(pr.start, pr.end, lang)}</em></span> : null; })}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="d-card d-list">
        {room && (
          <button className="d-row" onClick={() => go('us')}>
            <span className="d-ico"><Icon n="heart" size={16} /></span><span className="d-row-t">You and your partner<small>Notes, doodles and games</small></span>
            {unread > 0 && <span className="d-pill ok">{unread} new</span>}<Icon n="right" size={16} />
          </button>
        )}
        <button className="d-row" onClick={() => go('chat')}>
          <span className="d-ico"><Icon n="chat" size={16} /></span><span className="d-row-t">Ask Sakhi<small>Questions about your period</small></span><Icon n="right" size={16} />
        </button>
        <button className="d-row" onClick={() => go('learn')}>
          <span className="d-ico"><Icon n="book" size={16} /></span><span className="d-row-t">{t('learn')}<small>{t('learn_sub')}</small></span><Icon n="right" size={16} />
        </button>
      </section>

      <section className="d-card">
        <div className="d-head"><h2>{t('todays_log')}</h2><button className="d-link" onClick={() => openLog(today)}>{t('open_log')}</button></div>
        <LogSummary iso={today} />
      </section>
      <Disclaimer />
    </div>
  );
}

/** Pregnancy mode: weeks counted from the first day of the last period (due date = +280 days). */
function PregnancyToday() {
  const { data, today, lang, openLog, update } = useApp();
  const lmp = data.settings.pregnancy!.lmp;
  const days = diffDays(today, lmp);
  const due = addDays(lmp, 280);
  const left = diffDays(due, today);
  const week = Math.floor(days / 7), day = days % 7;
  const tri = week < 14 ? "First trimester" : week < 28 ? "Second trimester" : "Third trimester";
  const pct = Math.max(0, Math.min(100, (days / 280) * 100));
  return (
    <div className="screen">
      <Greeting />
      <section className="glass main-card preg">
        <div className="mc-head">
          <div className="icon-tile"><Icon n="heart" /></div>
          <div>
            <h2 className="mc-title">{days < 0 ? "Pregnancy mode" : `Week ${week}, day ${day}`}</h2>
            <div className="mc-sub">{tri} · Due around {fmtDate(due, lang)}</div>
          </div>
        </div>
        <div className="preg-bar" role="progressbar" aria-valuemin={0} aria-valuemax={40} aria-valuenow={week} aria-label={`Week ${week} of 40`}><i style={{ width: pct + "%" }} /></div>
        <div className="preg-row"><span>Week 0</span><span>{left > 0 ? `${left} days to go` : "Due date reached"}</span><span>Week 40</span></div>
        <div className="mc-actions">
          <button className="btn outline" onClick={() => openLog(today)}>Log today</button>
        </div>
      </section>
      <section className="glass">
        <h2 className="glass-h">About these dates</h2>
        <p className="muted small">Weeks are counted from the first day of your last period, the way doctors usually date a pregnancy. The due date is 40 weeks from that day; most babies arrive within about two weeks either side. Your doctor or midwife may change it after a scan.</p>
        <p className="muted small">Period predictions and period reminders are paused while pregnancy mode is on.</p>
        <button className="btn soft mt" onClick={() => update((d) => ({ ...d, settings: { ...d.settings, pregnancy: undefined } }))}>Turn off pregnancy mode</button>
      </section>
      <section className="glass">
        <div className="sec-h"><h2>Today's log</h2><button className="link" onClick={() => openLog(today)}>Open<Icon n="right" size={16} /></button></div>
        <LogSummary iso={today} />
      </section>
      <Disclaimer />
    </div>
  );
}

export function Disclaimer() {
  const { t } = useApp();
  return <p className="disclaimer"><Icon n="info" size={14} />{t('disclaimer_short')}</p>;
}

export function TopBar({ title, left, right }: { title?: string; left?: React.ReactNode; right?: React.ReactNode }) {
  const { t, lang, today } = useApp();
  return (
    <header className="topbar">
      {left}
      <div className="tb-title">
        <h1>{title ?? t('app_name')}</h1>
        {!title && <div className="muted small">{fmtDateLong(today, lang)}</div>}
      </div>
      {right}
    </header>
  );
}

export function LogSummary({ iso }: { iso: string }) {
  const { t, data, lang } = useApp();
  const l = data.logs[iso];
  if (!l) return <p className="muted small">{t('nothing_logged')}</p>;
  const items: [IconName | null, string][] = [];
  if (l.flow) items.push(['drop', t('fl_' + l.flow)]);
  l.symptoms?.forEach((s) => items.push([null, t('sy_' + s)]));
  l.moods?.forEach((s) => items.push(['face', t('md_' + s)]));
  if (l.discharge) items.push(['wave', t('dc_' + l.discharge)]);
  if (l.temp != null) items.push(['temp', localDigits(data.settings.tempUnit === 'F' ? (l.temp * 9 / 5 + 32).toFixed(2) + '°F' : l.temp.toFixed(2) + '°C', lang)]);
  if (l.sleep != null) items.push(['moon', localDigits(l.sleep, lang) + ' ' + t('hours')]);
  if (l.energy) items.push(['bolt', t('lv_' + l.energy)]);
  if (l.weight != null) items.push(['body', l.weight + ' kg']);
  if (l.water) items.push(['glass', l.water + (l.water === 1 ? ' glass' : ' glasses')]);
  if (l.exercise) items.push(['bolt', l.exercise + ' min exercise']);
  if (l.sex) items.push(['heart', t('sex_' + l.sex)]);
  if (l.ovulationTest) items.push(['flask', 'LH ' + t(l.ovulationTest)]);
  if (l.pregnancyTest) items.push(['flask', t('test_pregnancy') + ' ' + t(l.pregnancyTest)]);
  l.meds?.forEach((id) => { const m = data.meds.find((x) => x.id === id); if (m) items.push(['pill', m.name]); });
  return (
    <div>
      <div className="tags">{items.map(([ic, x], i) => <span key={i} className="tag">{ic && <Icon n={ic} size={14} />}{x}</span>)}</div>
      {l.notes && <p className="note-text">{l.notes}</p>}
    </div>
  );
}
