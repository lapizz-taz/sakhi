/**
 * Cycle engine: turns the user's own day logs into periods, cycle statistics,
 * phase date ranges and predictions with an explicit confidence level.
 *
 * Everything here is pure and deterministic (no I/O) so it can be unit-tested.
 */
import type { DayLog, ISO, Profile, Settings } from '../types';
import { fromDay, toDay } from './dates';

export type Phase = 'menstrual' | 'follicular' | 'ovulation' | 'luteal';
export const PHASES: Phase[] = ['menstrual', 'follicular', 'ovulation', 'luteal'];
export type Confidence = 'high' | 'medium' | 'low';
export type OvSource = 'lh' | 'bbt' | 'predicted';

export interface Range { start: ISO; end: ISO }
export interface Period { start: ISO; end: ISO; length: number }

export interface CyclePlan {
  /** -n = past, 0 = current, 1.. = future */
  offset: number;
  start: ISO;
  /** Last day of the cycle (day before next period). For a late current cycle this is today. */
  end: ISO;
  length: number;
  periodEnd: ISO;
  phases: Record<Phase, Range | null>;
  ovulation: ISO;
  ovSource: OvSource;
  fertile: Range;
  /** ± days around `start` (0 for observed starts) */
  startPlusMinus: number;
  /** ± days around `ovulation` */
  ovPlusMinus: number;
  startConfidence: Confidence;
  ovConfidence: Confidence;
}

export interface Stats {
  cycleLengths: number[]; // completed, plausible cycles, oldest first
  usedLengths: number[]; // after outlier removal, used for prediction
  avgCycle: number;
  sdCycle: number;
  minCycle: number | null;
  maxCycle: number | null;
  avgPeriod: number;
  periodLengths: number[];
  luteal: number;
  lutealLearned: boolean;
  lutealSamples: number;
  n: number;
  irregular: boolean;
  confidence: Confidence;
  plusMinus: number;
}

export interface Forecast {
  empty: boolean;
  today: ISO;
  periods: Period[];
  stats: Stats;
  current?: CyclePlan;
  future: CyclePlan[];
  past: CyclePlan[];
  cycleDay?: number;
  phaseToday?: Phase;
  /** days past the expected period start (0 if not late) */
  lateDays: number;
  periodOngoing: boolean;
  nextPeriod?: { date: ISO; plusMinus: number; confidence: Confidence; inDays: number };
  /** Next (or current) ovulation & fertile window that hasn't fully passed */
  nextOvulation?: { date: ISO; plusMinus: number; confidence: Confidence; source: OvSource; inDays: number };
  nextFertile?: { range: Range; confidence: Confidence };
  positivePregnancyTest: boolean;
  /** Hormonal birth control: bleeds are usually withdrawal bleeds and ovulation may not happen. */
  hormonal: boolean;
  /** Reasons, from the user's own answers, why predictions are less certain (i18n keys). */
  caveats: string[];
}

const HORMONAL = new Set(['pill', 'minipill', 'iud_hormonal', 'implant', 'injection', 'patch_ring']);
export const isHormonal = (p?: Profile) => !!p?.contraception && HORMONAL.has(p.contraception);

/** Things in the user's answers that make cycles harder to predict. */
export function profileCaveats(p: Profile | undefined, today: ISO): string[] {
  if (!p) return [];
  const out: string[] = [];
  const age = p.birthYear ? Number(today.slice(0, 4)) - p.birthYear : null;
  if (isHormonal(p)) out.push('cv_hormonal');
  if (p.stage === 'postpartum' || p.stage === 'breastfeeding') out.push('cv_postpartum');
  if (p.stage === 'stopped_hormonal') out.push('cv_stopped');
  if (p.stage === 'perimenopause' || (age != null && age >= 45)) out.push('cv_peri');
  if (p.conditions?.includes('pcos')) out.push('cv_pcos');
  if (age != null && age < 18) out.push('cv_teen');
  if (p.regularity === 'irregular') out.push('cv_irregular');
  return out;
}

const BLEED = new Set(['light', 'medium', 'heavy']);
const MIN_CYCLE = 15;
const MAX_CYCLE = 90;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const stdev = (xs: number[]) => {
  if (xs.length < 2) return NaN;
  const m = mean(xs);
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / (xs.length - 1));
};
/** Recency-weighted mean: the latest cycle counts most. */
const weightedMean = (xs: number[]) => {
  let w = 0, s = 0;
  xs.forEach((x, i) => { const wi = i + 1; w += wi; s += x * wi; });
  return s / w;
};
const lower = (c: Confidence): Confidence => (c === 'high' ? 'medium' : 'low');

/** Group bleeding days into periods. Gaps of ≤1 empty day stay in one period; trailing spotting extends it. */
export function detectPeriods(logs: Record<ISO, DayLog>, upTo?: ISO): Period[] {
  const limit = upTo ? toDay(upTo) : Infinity;
  const days = Object.keys(logs)
    .filter((d) => logs[d].flow && BLEED.has(logs[d].flow!))
    .map(toDay)
    .filter((d) => d <= limit)
    .sort((a, b) => a - b);
  const groups: number[][] = [];
  for (const d of days) {
    const g = groups[groups.length - 1];
    if (g && d - g[g.length - 1] <= 2) g.push(d);
    else groups.push([d]);
  }
  return groups.map((g) => {
    let end = g[g.length - 1];
    while (end + 1 <= limit && logs[fromDay(end + 1)]?.flow === 'spotting') end++;
    return { start: fromDay(g[0]), end: fromDay(end), length: end - g[0] + 1 };
  });
}

/**
 * Detect ovulation inside [startDay, endDay] from the user's own signs.
 * 1) Positive LH (ovulation) test: ovulation ≈ the day after the first positive.
 * 2) Basal body temperature: "3 over 6" rule — three readings above the highest of the
 *    previous six, the third ≥0.2°C above it. Ovulation ≈ the day before the first high reading.
 */
export function detectOvulation(
  logs: Record<ISO, DayLog>, startDay: number, endDay: number,
): { day: number; source: 'lh' | 'bbt' } | null {
  for (let d = startDay + 5; d <= endDay; d++) {
    if (logs[fromDay(d)]?.ovulationTest === 'pos') return { day: d + 1, source: 'lh' };
  }
  const temps: { d: number; t: number }[] = [];
  for (let d = startDay; d <= endDay; d++) {
    const t = logs[fromDay(d)]?.temp;
    if (typeof t === 'number' && t > 34 && t < 39) temps.push({ d, t });
  }
  for (let i = 6; i + 2 < temps.length; i++) {
    const cover = Math.max(...temps.slice(i - 6, i).map((x) => x.t));
    const [a, b, c] = [temps[i], temps[i + 1], temps[i + 2]];
    if (a.t > cover && b.t > cover && c.t >= cover + 0.2 && c.d - a.d <= 4) {
      return { day: a.d - 1, source: 'bbt' };
    }
  }
  return null;
}

export function computeStats(periods: Period[], logs: Record<ISO, DayLog>, settings: Settings, today: ISO): Stats {
  const starts = periods.map((p) => toDay(p.start));
  const cycleLengths: number[] = [];
  const lutealSamples: number[] = [];
  for (let i = 0; i + 1 < starts.length; i++) {
    const len = starts[i + 1] - starts[i];
    if (len < MIN_CYCLE || len > MAX_CYCLE) continue;
    cycleLengths.push(len);
    const ov = detectOvulation(logs, starts[i], starts[i + 1] - 1);
    if (ov) {
      const lut = starts[i + 1] - ov.day;
      if (lut >= 8 && lut <= 18) lutealSamples.push(lut);
    }
  }

  // Use the 12 most recent cycles; drop clear outliers (e.g. a month the user forgot to log).
  const recent = cycleLengths.slice(-12);
  let used = recent;
  if (recent.length >= 4) {
    const med = median(recent);
    const mad = median(recent.map((x) => Math.abs(x - med))) * 1.4826;
    const tol = Math.max(6, 3 * mad);
    used = recent.filter((x) => Math.abs(x - med) <= tol);
  }
  const n = used.length;
  const prior = settings.cycleLength;
  // Few cycles: shrink toward the typical length the user told us.
  const avgCycle = n === 0 ? prior : n < 3 ? (weightedMean(used) * n + prior) / (n + 1) : weightedMean(used);
  // Before there is enough history, how sure we are depends on what the user told us.
  const unsure = profileCaveats(settings.profile, today).length > 0 || settings.profile?.regularity === 'unknown';
  const veryRegular = settings.profile?.regularity === 'very' && !unsure;
  const sd = n >= 3 ? stdev(used)
    : n === 2 ? Math.max(stdev(used), unsure ? 4 : 2)
    : n === 1 ? (unsure ? 5 : veryRegular ? 2.5 : 3)
    : unsure ? 7 : veryRegular ? 3 : 4;

  const last6 = used.slice(-6);
  const minCycle = cycleLengths.length ? Math.min(...cycleLengths.slice(-6)) : null;
  const maxCycle = cycleLengths.length ? Math.max(...cycleLengths.slice(-6)) : null;
  // FIGO: a shortest-to-longest spread of 9+ days counts as irregular.
  const spread = last6.length ? Math.max(...last6) - Math.min(...last6) : 0;
  const irregular = last6.length >= 3 && (spread >= 9 || sd > 4.5);

  // Period length: completed periods only (exclude one that may still be ongoing).
  const T = toDay(today);
  const done = periods.filter((p) => toDay(p.end) < T - 1).map((p) => p.length).filter((l) => l <= 12);
  const periodLengths = done.slice(-6);
  const avgPeriod = periodLengths.length ? clamp(Math.round(mean(periodLengths)), 2, 10) : settings.periodLength;

  const lut = lutealSamples.slice(-6);
  const luteal = lut.length ? Math.round(mean(lut)) : settings.lutealLength;

  let confidence: Confidence;
  if (n >= 6 && sd <= 2.5) confidence = 'high';
  else if (n >= 3 && sd <= 4) confidence = 'medium';
  else confidence = 'low';
  if (irregular) confidence = 'low';
  if (unsure && n < 6) confidence = 'low';

  const plusMinus = clamp(Math.round(n === 0 ? sd : n < 3 ? Math.max(sd, 2) : sd), 1, 14);

  return {
    cycleLengths, usedLengths: used, avgCycle, sdCycle: sd, minCycle, maxCycle,
    avgPeriod, periodLengths, luteal, lutealLearned: lut.length > 0, lutealSamples: lut.length,
    n, irregular, confidence, plusMinus,
  };
}

function mkRange(a: number, b: number): Range | null {
  return a <= b ? { start: fromDay(a), end: fromDay(b) } : null;
}

/** Split one cycle into four non-overlapping phases. Ovulation phase = ovulation day ±1. */
export function splitPhases(S: number, periodEnd: number, ov: number, E: number): Record<Phase, Range | null> {
  const pEnd = Math.min(periodEnd, E);
  const ovS = clamp(ov - 1, pEnd + 1, E + 1);
  const ovE = clamp(ov + 1, ovS - 1, E);
  return {
    menstrual: mkRange(S, pEnd),
    follicular: mkRange(pEnd + 1, ovS - 1),
    ovulation: mkRange(ovS, ovE),
    luteal: mkRange(Math.max(ovE + 1, pEnd + 1), E),
  };
}

function plan(
  offset: number, S: number, periodEnd: number, ov: number, E: number, ovSource: OvSource,
  startPM: number, ovPM: number, startC: Confidence, ovC: Confidence,
): CyclePlan {
  return {
    offset, start: fromDay(S), end: fromDay(E), length: E - S + 1, periodEnd: fromDay(Math.min(periodEnd, E)),
    phases: splitPhases(S, periodEnd, ov, E),
    ovulation: fromDay(ov), ovSource,
    fertile: { start: fromDay(ov - 5), end: fromDay(ov + 1) },
    startPlusMinus: startPM, ovPlusMinus: ovPM, startConfidence: startC, ovConfidence: ovC,
  };
}

export function buildForecast(logs: Record<ISO, DayLog>, settings: Settings, today: ISO, futureCount = 3): Forecast {
  const periods = detectPeriods(logs, today);
  const stats = computeStats(periods, logs, settings, today);
  const base: Forecast = {
    empty: true, today, periods, stats, future: [], past: [], lateDays: 0, periodOngoing: false,
    positivePregnancyTest: false,
    hormonal: isHormonal(settings.profile), caveats: profileCaveats(settings.profile, today),
  };
  if (!periods.length) return base;

  const T = toDay(today);
  const L = Math.max(MIN_CYCLE, Math.round(stats.avgCycle));
  const P = stats.avgPeriod;
  const lut = stats.luteal;
  const ovPMbase = (pm: number) => clamp(Math.round(Math.sqrt(pm ** 2 + (stats.lutealLearned ? 1 : 2) ** 2)), 1, 14);
  const ovCbase = stats.lutealLearned ? stats.confidence : stats.confidence === 'high' ? 'medium' : stats.confidence;

  // ---- Past cycles (observed) ----
  const past: CyclePlan[] = [];
  for (let i = 0; i + 1 < periods.length; i++) {
    const S = toDay(periods[i].start);
    const N = toDay(periods[i + 1].start);
    const det = detectOvulation(logs, S, N - 1);
    const ov = det ? det.day : N - lut;
    past.push(plan(i - (periods.length - 1), S, toDay(periods[i].end), ov, N - 1, det?.source ?? 'predicted', 0, det ? 0 : 2, 'high', det ? 'high' : 'medium'));
  }

  // ---- Current cycle ----
  const last = periods[periods.length - 1];
  const S = toDay(last.start);
  const loggedEnd = toDay(last.end);
  const periodOngoing = loggedEnd >= T - 1 && T - S < 10;
  const periodEnd = periodOngoing ? Math.max(loggedEnd, S + P - 1) : loggedEnd;

  const det = detectOvulation(logs, S, T);
  let ov: number, nextStart: number, startPM: number, startC: Confidence, ovPM: number, ovC: Confidence;
  if (det) {
    // Confirmed ovulation this cycle: next period ≈ ovulation + the user's luteal length.
    ov = det.day;
    nextStart = ov + lut;
    startPM = stats.lutealLearned ? 1 : 2;
    startC = stats.lutealLearned ? 'high' : 'medium';
    ovPM = 1;
    ovC = 'high';
  } else {
    nextStart = S + L;
    ov = nextStart - lut;
    startPM = stats.plusMinus;
    startC = stats.confidence;
    ovPM = ovPMbase(startPM);
    ovC = ovCbase;
  }
  if (ov <= periodEnd + 1) ov = periodEnd + 2; // very short cycles
  const lateDays = T > nextStart ? T - nextStart : 0;
  const curEnd = lateDays > 0 ? T : nextStart - 1;
  const current = plan(0, S, periodEnd, ov, curEnd, det?.source ?? 'predicted', 0, ovPM, 'high', ovC);

  // ---- Future cycles ----
  const future: CyclePlan[] = [];
  const firstFuture = lateDays > 0 ? T + 1 : nextStart;
  for (let k = 1; k <= futureCount; k++) {
    const fS = firstFuture + (k - 1) * L;
    const pm = clamp(Math.round(startPM * Math.sqrt(k)) + (lateDays > 0 ? 2 : 0), 1, 21);
    const conf: Confidence = k === 1 ? (lateDays > 0 ? 'low' : startC) : k === 2 ? startC : lower(startC);
    const fOv = Math.max(fS + L - lut, fS + P + 1);
    future.push(plan(k, fS, fS + P - 1, fOv, fS + L - 1, 'predicted', pm, ovPMbase(pm), conf,
      k === 1 && lateDays === 0 ? ovCbase : lower(ovCbase)));
  }

  // ---- Today ----
  let phaseToday: Phase | undefined;
  for (const ph of PHASES) {
    const r = current.phases[ph];
    if (r && toDay(r.start) <= T && T <= toDay(r.end)) phaseToday = ph;
  }

  const nf = future[0];
  const nextPeriod = { date: nf.start, plusMinus: nf.startPlusMinus, confidence: nf.startConfidence, inDays: toDay(nf.start) - T };

  // Next ovulation/fertile window that has not fully passed.
  const target = toDay(current.fertile.end) >= T ? current : nf;
  const nextOvulation = {
    date: target.ovulation, plusMinus: target.ovPlusMinus, confidence: target.ovConfidence,
    source: target.ovSource, inDays: toDay(target.ovulation) - T,
  };

  let positivePregnancyTest = false;
  for (let d = S; d <= T; d++) if (logs[fromDay(d)]?.pregnancyTest === 'pos') positivePregnancyTest = true;

  return {
    ...base, empty: false, current, future, past, cycleDay: T - S + 1, phaseToday, lateDays, periodOngoing,
    nextPeriod, nextOvulation, nextFertile: { range: target.fertile, confidence: target.ovConfidence },
    positivePregnancyTest,
  };
}

export interface DayInfo {
  phase?: Phase;
  cycleDay?: number;
  loggedFlow?: DayLog['flow'];
  predictedPeriod: boolean;
  fertile: boolean;
  ovulation: boolean;
  predicted: boolean; // is this day in a predicted (future) cycle
}

/** Per-day lookup for the calendar, covering past, current and future cycles. */
export function dayInfoMap(f: Forecast, logs: Record<ISO, DayLog>): Map<ISO, DayInfo> {
  const map = new Map<ISO, DayInfo>();
  if (f.empty) return map;
  const T = toDay(f.today);
  const all = [...f.past, f.current!, ...f.future];
  for (const c of all) {
    const S = toDay(c.start), E = toDay(c.end);
    const fs = toDay(c.fertile.start), fe = toDay(c.fertile.end), ov = toDay(c.ovulation);
    const pe = toDay(c.periodEnd);
    for (let d = S; d <= E; d++) {
      const iso = fromDay(d);
      let phase: Phase | undefined;
      for (const ph of PHASES) {
        const r = c.phases[ph];
        if (r && toDay(r.start) <= d && d <= toDay(r.end)) phase = ph;
      }
      const future = d > T;
      map.set(iso, {
        phase, cycleDay: d - S + 1, loggedFlow: logs[iso]?.flow,
        predictedPeriod: future && d <= pe && !logs[iso]?.flow,
        fertile: d >= fs && d <= fe, ovulation: d === ov,
        predicted: c.offset > 0 || future,
      });
    }
  }
  return map;
}

export interface PhasePattern {
  phase: Phase;
  days: number;
  symptoms: [string, number][];
  moods: [string, number][];
  avgSleep: number | null;
  avgEnergy: number | null;
}

/** What tends to happen in each phase, from the user's own past logs. */
export function phasePatterns(f: Forecast, logs: Record<ISO, DayLog>): PhasePattern[] {
  const info = dayInfoMap(f, logs);
  const acc = new Map<Phase, { days: number; s: Map<string, number>; m: Map<string, number>; sleep: number[]; energy: number[] }>();
  for (const ph of PHASES) acc.set(ph, { days: 0, s: new Map(), m: new Map(), sleep: [], energy: [] });
  for (const [iso, log] of Object.entries(logs)) {
    const ph = info.get(iso)?.phase;
    if (!ph || toDay(iso) > toDay(f.today)) continue;
    const a = acc.get(ph)!;
    a.days++;
    log.symptoms?.forEach((s) => a.s.set(s, (a.s.get(s) ?? 0) + 1));
    log.moods?.forEach((s) => a.m.set(s, (a.m.get(s) ?? 0) + 1));
    if (log.sleep != null) a.sleep.push(log.sleep);
    if (log.energy != null) a.energy.push(log.energy);
  }
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  return PHASES.map((phase) => {
    const a = acc.get(phase)!;
    return {
      phase, days: a.days, symptoms: top(a.s), moods: top(a.m),
      avgSleep: a.sleep.length ? mean(a.sleep) : null,
      avgEnergy: a.energy.length ? mean(a.energy) : null,
    };
  });
}

export interface HealthNote { key: string; params?: Record<string, number> }

/** Gentle, non-diagnostic prompts to talk to a health professional. */
export function healthNotes(f: Forecast, profile?: Profile, logs: Record<ISO, DayLog> = {}): HealthNote[] {
  const notes: HealthNote[] = [];
  const T = toDay(f.today);
  // Bleeding right now for more than 7 days.
  if (f.periodOngoing && f.current) {
    const len = T - toDay(f.current.start) + 1;
    if (len > 7) notes.push({ key: "note_bleed_now", params: { n: len } });
  }
  // Bleeding or spotting between periods in the last 90 days.
  const inPeriod = (d: number) => f.periods.some((p) => d >= toDay(p.start) - 2 && d <= toDay(p.end) + 2);
  const between = Object.keys(logs).filter((iso) => {
    const d = toDay(iso);
    return logs[iso].flow && d <= T && d > T - 90 && !inPeriod(d);
  }).length;
  if (between >= 2) notes.push({ key: "note_between", params: { n: between } });
  // Several heavy days in the last finished period.
  const done = f.periods.filter((p) => toDay(p.end) < T - 1);
  const lastDone = done[done.length - 1];
  if (lastDone) {
    let heavy = 0;
    for (let d = toDay(lastDone.start); d <= toDay(lastDone.end); d++) if (logs[fromDay(d)]?.flow === "heavy") heavy++;
    if (heavy >= 4 && profile?.flow !== "very_heavy") notes.push({ key: "note_heavy_logged", params: { n: heavy } });
  }
  if (profile?.flow === 'very_heavy') notes.push({ key: 'note_heavy' });
  if (profile?.pain === 'severe') notes.push({ key: 'note_pain' });
  const s = f.stats;
  if (s.n >= 3 && s.avgCycle < 21) notes.push({ key: 'note_short', params: { n: Math.round(s.avgCycle) } });
  if (s.n >= 3 && s.avgCycle > 35) notes.push({ key: 'note_long', params: { n: Math.round(s.avgCycle) } });
  if (s.periodLengths.length >= 2 && s.avgPeriod > 7) notes.push({ key: 'note_period_long', params: { n: s.avgPeriod } });
  if (s.irregular) notes.push({ key: 'note_irregular' });
  if (f.lateDays >= 60) notes.push({ key: 'note_missed' });
  return notes;
}
