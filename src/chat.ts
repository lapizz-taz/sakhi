/** "Ask Sakhi": AI answers about periods, personalised with a short summary of her cycle.
 *  The conversation is kept in the encrypted vault on the phone. Only the recent messages and
 *  the summary built here are sent, and the server keeps neither. */
import type { Forecast } from './engine/cycle';
import { addDays, diffDays } from './engine/dates';
import { API } from './partner';
import { CONDITIONS, CONTRACEPTION, FLOWS_Q, GOALS, PAIN_Q, REGULARITY, STAGES } from './profileOptions';
import type { AppData, ISO } from './types';

export interface ChatMsg { role: 'user' | 'assistant'; text: string; at: string; reported?: boolean }
/** shareCycle is kept for older saved data; answers are now always personalised. */
export interface AiSettings { consent: boolean; shareCycle?: boolean }

const KEEP = 60; // messages kept on the phone
const SEND = 16; // messages sent with each question

const label = <K extends string>(opts: [K, string, ...unknown[]][], k?: K) => opts.find((o) => o[0] === k)?.[1];
const nice = (iso: ISO) => new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const words = (xs?: string[]) => (xs ?? []).map((x) => x.replace(/_/g, ' ')).join(', ');
const PHASE: Record<string, string> = { menstrual: 'menstrual (period)', follicular: 'follicular', ovulation: 'ovulation (fertile window)', luteal: 'luteal' };

/** The summary the AI sees. Shown to her word for word before anything is sent. Notes are never included. */
export function buildContext(data: AppData, f: Forecast, today: ISO): string {
  const s = data.settings, p = s.profile ?? {};
  const L: string[] = [`Today is ${nice(today)}.`];
  if (s.name) L.push(`Name: ${s.name}.`);
  if (p.birthYear) L.push(`Age: about ${Number(today.slice(0, 4)) - p.birthYear}.`);
  if (s.pregnancy) {
    const d = diffDays(today, s.pregnancy.lmp);
    L.push(`Pregnancy mode is on: about ${Math.floor(d / 7)} weeks ${d % 7} days pregnant, counted from the last period on ${nice(s.pregnancy.lmp)}. Due around ${nice(addDays(s.pregnancy.lmp, 280))}.`);
  } else if (f.empty) {
    L.push('No periods logged yet, so there are no predictions.');
  } else {
    if (f.cycleDay && f.phaseToday) L.push(`Cycle day ${f.cycleDay}, ${PHASE[f.phaseToday]} phase${f.periodOngoing ? ', period is ongoing' : ''}.`);
    if (f.lateDays > 0) L.push(`Period is ${f.lateDays} day${f.lateDays === 1 ? '' : 's'} later than expected.`);
    else if (f.nextPeriod) L.push(`Next period expected around ${nice(f.nextPeriod.date)} (in ${f.nextPeriod.inDays} days, give or take ${f.nextPeriod.plusMinus}, ${f.nextPeriod.confidence} confidence).`);
    if (f.nextFertile && !f.hormonal) L.push(`Estimated fertile window: ${nice(f.nextFertile.range.start)} to ${nice(f.nextFertile.range.end)}.`);
    const st = f.stats;
    L.push(st.n > 0
      ? `Average cycle ${Math.round(st.avgCycle)} days (range ${st.minCycle}-${st.maxCycle}) and period ${Math.round(st.avgPeriod)} days, from ${st.n} logged cycle${st.n === 1 ? '' : 's'}${st.irregular ? '; cycles look irregular' : ''}.`
      : `Typical cycle about ${s.cycleLength} days and period about ${s.periodLength} days (her own estimate).`);
    if (f.positivePregnancyTest) L.push('She logged a positive pregnancy test recently.');
  }
  const prof = [
    label(GOALS, p.goal) && `goal: ${label(GOALS, p.goal)!.toLowerCase()}`,
    label(REGULARITY, p.regularity) && `regularity: ${label(REGULARITY, p.regularity)!.toLowerCase()}`,
    label(FLOWS_Q, p.flow) && `usual flow: ${label(FLOWS_Q, p.flow)!.toLowerCase()}`,
    label(PAIN_Q, p.pain) && `usual period pain: ${label(PAIN_Q, p.pain)!.toLowerCase()}`,
    label(CONTRACEPTION, p.contraception) && `birth control: ${label(CONTRACEPTION, p.contraception)!.toLowerCase()}`,
    p.stage && p.stage !== 'none' && label(STAGES, p.stage)?.toLowerCase(),
    p.conditions?.length && `diagnosed with: ${p.conditions.map((c) => label(CONDITIONS, c)).join(', ')}`,
    p.usualSymptoms?.length && `usually feels: ${words(p.usualSymptoms)}`,
  ].filter(Boolean);
  if (prof.length) L.push(`From her setup answers: ${prof.join('; ')}.`);
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const iso = addDays(today, -i), l = data.logs[iso];
    if (!l) continue;
    const bits = [l.flow && `${l.flow} flow`, l.symptoms?.length && words(l.symptoms), l.moods?.length && `mood ${words(l.moods)}`,
      l.energy && `energy ${['low', 'medium', 'high'][l.energy - 1]}`, l.sleep && `slept ${l.sleep}h`, l.pregnancyTest && `pregnancy test ${l.pregnancyTest === 'pos' ? 'positive' : 'negative'}`].filter(Boolean);
    if (bits.length) days.push(`${i === 0 ? 'today' : i === 1 ? 'yesterday' : `${i} days ago`}: ${bits.join(', ')}`);
  }
  if (days.length) L.push(`Logged in the last week: ${days.join('; ')}.`);
  return L.join('\n');
}

export const trimHistory = (msgs: ChatMsg[]) => msgs.slice(-KEEP);

export type AskError = 'offline' | 'hour' | 'day' | 'unavailable' | 'refused' | 'busy';

/** Sends the conversation and calls onText with each piece of the reply as it arrives. */
export async function ask(history: ChatMsg[], context: string, onText: (t: string) => void, signal?: AbortSignal): Promise<AskError | null> {
  let msgs = history.slice(-SEND);
  while (msgs.length && msgs[0].role !== 'user') msgs = msgs.slice(1);
  let res: Response;
  try {
    res = await fetch(`${API}/api/chat`, {
      method: 'POST', signal, headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: msgs.map((m) => ({ role: m.role, content: m.text })), context }),
    });
  } catch { return signal?.aborted ? null : 'offline'; }
  if (res.status === 429) { const b = await res.json().catch(() => ({})); return b.error === 'day' ? 'day' : 'hour'; }
  if (!res.ok || !res.body) return 'unavailable';
  const reader = res.body.getReader(), dec = new TextDecoder();
  let buf = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const line = buf.slice(0, i).replace(/^data: /, ''); buf = buf.slice(i + 2);
        let ev: { t?: string; done?: boolean; error?: AskError };
        try { ev = JSON.parse(line); } catch { continue; }
        if (ev.t) onText(ev.t);
        if (ev.error) return ev.error;
        if (ev.done) return null;
      }
    }
  } catch { return signal?.aborted ? null : 'offline'; }
  return null;
}

export type ReportReason = 'wrong' | 'offensive' | 'sexual' | 'other';
export const REPORT_REASONS: [ReportReason, string][] = [
  ['wrong', 'Wrong or unsafe advice'], ['offensive', 'Offensive or hurtful'], ['sexual', 'Sexual content'], ['other', 'Something else'],
];
/** Sends one AI answer to the Sakhi team for review. The question is included only if she chooses to. */
export async function reportAnswer(r: { reason: ReportReason; answer: string; question?: string; details?: string }): Promise<boolean> {
  try {
    const res = await fetch(`${API}/api/report`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(r) });
    return res.ok;
  } catch { return false; }
}

export const ERR_TEXT: Record<AskError, string> = {
  offline: "Couldn't reach Sakhi. Check your internet and try again.",
  hour: "You've asked a lot this hour. Please try again a little later.",
  day: 'Ask Sakhi is very busy today. Please try again tomorrow.',
  unavailable: 'Ask Sakhi is not available right now. Please try again later.',
  refused: "I can't help with that one. Try asking it another way.",
  busy: 'Ask Sakhi is busy. Please try again in a minute.',
};

/** Starter questions that fit where she is in her cycle. */
export function suggestions(f: Forecast, data: AppData): string[] {
  if (data.settings.pregnancy) return ['What should I avoid eating in pregnancy?', 'Is cramping normal in early pregnancy?', 'When should I call my doctor?'];
  const ph = f.phaseToday, p = data.settings.profile ?? {};
  const out: string[] = [];
  if (ph === 'menstrual') out.push('What helps period cramps fast?', 'How much bleeding is too much?');
  else if (ph === 'luteal') out.push('Why do I feel moody before my period?', 'How can I ease PMS this week?');
  else if (ph === 'ovulation') out.push('What are signs I am ovulating?', 'Why do I have more discharge now?');
  else out.push('Why do I have more energy this week?', 'What is the follicular phase?');
  if (f.lateDays > 2) out.unshift('My period is late. What could cause it?');
  if (p.goal === 'conceive') out.push('When is my best time to try for a baby?');
  if (p.conditions?.includes('pcos')) out.push('How does PCOS affect my cycle?');
  else out.push('Is my cycle length normal?');
  return out.slice(0, 4);
}
