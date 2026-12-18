/** Doctor summary: the last few cycles, flow, pain and symptoms, in a form a clinician can read quickly. */
import { healthNotes, type Forecast } from './engine/cycle';
import { addDays, diffDays, toDay } from './engine/dates';
import { CONDITIONS, CONTRACEPTION, FLOWS_Q, PAIN_Q, REGULARITY, STAGES } from './profileOptions';
import { fmtDate, makeT } from './i18n';
import type { AppData } from './types';

export interface ReportRow { start: string; cycle: string; bleed: string; heavy: number; pain: number }
export interface Report {
  made: string;
  name?: string;
  summary: [string, string][];
  rows: ReportRow[];
  symptoms: [string, number][];
  profile: [string, string][];
  notes: string[];
  diary: [string, string][];
}

const label = <K extends string>(opts: [K, string, string?][], k?: K) => opts.find(([x]) => x === k)?.[1];

export function buildReport(data: AppData, f: Forecast): Report {
  const t = makeT('en');
  const lang = data.settings.lang;
  const s = f.stats;
  const periods = f.periods.slice(-7);
  const rows: ReportRow[] = periods.map((p, i) => {
    const next = periods[i + 1];
    let heavy = 0, pain = 0;
    const end = next ? toDay(next.start) - 1 : toDay(f.today);
    for (let d = toDay(p.start); d <= end; d++) {
      const iso = addDays(p.start, d - toDay(p.start));
      const l = data.logs[iso];
      if (l?.flow === 'heavy') heavy++;
      if (l?.symptoms?.includes('cramps')) pain++;
    }
    return { start: fmtDate(p.start, lang), cycle: next ? `${diffDays(next.start, p.start)} days` : 'current', bleed: `${p.length} days`, heavy, pain };
  }).reverse();

  const since = addDays(f.today, -180);
  const counts = new Map<string, number>();
  const diary: [string, string][] = [];
  for (const [iso, l] of Object.entries(data.logs)) {
    if (iso < since || iso > f.today) continue;
    l.symptoms?.forEach((x) => counts.set(t('sy_' + x), (counts.get(t('sy_' + x)) ?? 0) + 1));
    l.moods?.forEach((x) => counts.set(t('md_' + x), (counts.get(t('md_' + x)) ?? 0) + 1));
    if (l.notes) diary.push([fmtDate(iso, lang), l.notes]);
  }
  const weights = Object.entries(data.logs).filter(([iso, l]) => l.weight != null && iso >= since).sort();

  const summary: [string, string][] = [
    ['Average cycle', `${Math.round(s.avgCycle)} days${s.minCycle != null ? ` (range ${s.minCycle} to ${s.maxCycle})` : ''}`],
    ['Average period', `${s.avgPeriod} days`],
    ['Cycles recorded', String(s.cycleLengths.length)],
    ['Pattern', s.n >= 3 ? (s.irregular ? 'Irregular (spread of 9 days or more, or high variation)' : 'Regular') : 'Not enough cycles yet'],
  ];
  if (f.nextPeriod) summary.push(['Next period expected', `${fmtDate(f.nextPeriod.date, lang)} ± ${f.nextPeriod.plusMinus} days`]);
  if (weights.length) summary.push(['Weight (latest)', `${weights[weights.length - 1][1].weight} kg`]);

  const p = data.settings.profile ?? {};
  const profile: [string, string][] = [];
  if (p.birthYear) profile.push(['Born', String(p.birthYear)]);
  const add = (k: string, v?: string) => v && profile.push([k, v]);
  add('Usual regularity', label(REGULARITY, p.regularity));
  add('Usual flow', label(FLOWS_Q, p.flow));
  add('Usual pain', label(PAIN_Q, p.pain));
  add('Contraception', label(CONTRACEPTION, p.contraception));
  add('Current situation', p.stage && p.stage !== 'none' ? label(STAGES, p.stage) : undefined);
  if (p.conditions?.length) profile.push(['Diagnosed', p.conditions.map((c) => label(CONDITIONS, c)).join(', ')]);
  if (data.meds.length) profile.push(['Medicines logged', data.meds.map((m) => m.name).join(', ')]);

  return {
    made: fmtDate(f.today, lang) + ' ' + f.today.slice(0, 4),
    name: data.settings.name,
    summary, rows,
    symptoms: [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10),
    profile,
    notes: healthNotes(f, data.settings.profile, data.logs).map((n) => t(n.key, n.params)),
    diary: diary.sort().slice(-10),
  };
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export function reportHtml(r: Report): string {
  const kv = (rows: [string, string][]) => rows.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cycle summary${r.name ? ' – ' + esc(r.name) : ''}</title>
<style>body{font:14px/1.5 system-ui,sans-serif;color:#1d1a24;max-width:760px;margin:24px auto;padding:0 16px}h1{font-size:22px;margin:0}h2{font-size:16px;margin:22px 0 6px}
table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #e6e0ea;vertical-align:top}th{font-weight:600;width:40%}
.cy th{width:auto}.muted{color:#6a6472;font-size:12px}</style></head><body>
<h1>Menstrual cycle summary${r.name ? ': ' + esc(r.name) : ''}</h1>
<p class="muted">Made with Sakhi on ${esc(r.made)} from the user's own logs. Predictions are estimates, not a diagnosis.</p>
<h2>Overview</h2><table>${kv(r.summary)}</table>
${r.profile.length ? `<h2>Background (self-reported)</h2><table>${kv(r.profile)}</table>` : ''}
<h2>Recent cycles</h2><table class="cy"><tr><th>Period started</th><th>Cycle length</th><th>Bleeding</th><th>Heavy days</th><th>Days with cramps</th></tr>
${r.rows.map((x) => `<tr><td>${esc(x.start)}</td><td>${esc(x.cycle)}</td><td>${esc(x.bleed)}</td><td>${x.heavy}</td><td>${x.pain}</td></tr>`).join('')}</table>
${r.symptoms.length ? `<h2>Most logged symptoms and moods (last 6 months)</h2><table>${kv(r.symptoms.map(([k, n]) => [k, `${n} days`]))}</table>` : ''}
${r.notes.length ? `<h2>Flags</h2><ul>${r.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
${r.diary.length ? `<h2>Recent notes</h2><table>${kv(r.diary)}</table>` : ''}
</body></html>`;
}
