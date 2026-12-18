import { describe, expect, it } from 'vitest';
import { addDays, diffDays } from './dates';
import { buildForecast, detectOvulation, detectPeriods, dayInfoMap, healthNotes } from './cycle';
import { defaultSettings, type DayLog, type ISO } from '../types';
import { toDay } from './dates';

const settings = defaultSettings();

/** Build logs with periods starting at `first` and the given cycle lengths. */
function history(first: ISO, lengths: number[], periodLen = 5): Record<ISO, DayLog> {
  const logs: Record<ISO, DayLog> = {};
  let s = first;
  const starts = [s];
  for (const l of lengths) { s = addDays(s, l); starts.push(s); }
  for (const st of starts) for (let i = 0; i < periodLen; i++) logs[addDays(st, i)] = { flow: i < 2 ? 'heavy' : 'light' };
  return logs;
}

describe('detectPeriods', () => {
  it('merges a 1-day gap, extends with trailing spotting, splits real gaps', () => {
    const logs: Record<ISO, DayLog> = {
      '2026-01-01': { flow: 'heavy' }, '2026-01-02': { flow: 'medium' },
      '2026-01-04': { flow: 'light' }, '2026-01-05': { flow: 'spotting' },
      '2026-01-29': { flow: 'medium' },
      '2026-01-15': { flow: 'spotting' }, // mid-cycle spotting alone is not a period
    };
    const p = detectPeriods(logs);
    expect(p).toEqual([
      { start: '2026-01-01', end: '2026-01-05', length: 5 },
      { start: '2026-01-29', end: '2026-01-29', length: 1 },
    ]);
  });
});

describe('regular 28-day cycles', () => {
  const logs = history('2026-05-01', [28, 28, 28, 28, 28, 28]); // last start 2026-10-16
  const today = '2026-10-25'; // cycle day 10
  const f = buildForecast(logs, settings, today);

  it('learns cycle stats', () => {
    expect(f.stats.n).toBe(6);
    expect(Math.round(f.stats.avgCycle)).toBe(28);
    expect(f.stats.avgPeriod).toBe(5);
    expect(f.stats.irregular).toBe(false);
    expect(f.stats.confidence).toBe('high');
  });

  it('predicts next period, ovulation and fertile window', () => {
    expect(f.nextPeriod!.date).toBe('2026-11-13');
    expect(f.nextPeriod!.plusMinus).toBe(1);
    expect(f.nextOvulation!.date).toBe('2026-10-30'); // 28 - 14 luteal
    expect(f.nextFertile!.range).toEqual({ start: '2026-10-25', end: '2026-10-31' });
    expect(f.nextOvulation!.confidence).toBe('medium'); // luteal length not learned yet
  });

  it('gives four contiguous phases covering the whole cycle', () => {
    const c = f.current!;
    expect(c.phases.menstrual).toEqual({ start: '2026-10-16', end: '2026-10-20' });
    expect(c.phases.follicular).toEqual({ start: '2026-10-21', end: '2026-10-28' });
    expect(c.phases.ovulation).toEqual({ start: '2026-10-29', end: '2026-10-31' });
    expect(c.phases.luteal).toEqual({ start: '2026-11-01', end: '2026-11-12' });
    expect(f.phaseToday).toBe('follicular');
    expect(f.cycleDay).toBe(10);
    for (const cyc of [c, ...f.future]) {
      const r = [cyc.phases.menstrual!, cyc.phases.follicular!, cyc.phases.ovulation!, cyc.phases.luteal!];
      for (let i = 1; i < r.length; i++) expect(diffDays(r[i].start, r[i - 1].end)).toBe(1);
      expect(r[0].start).toBe(cyc.start);
      expect(r[3].end).toBe(cyc.end);
    }
  });

  it('projects the next three cycles with widening uncertainty', () => {
    expect(f.future.map((c) => c.start)).toEqual(['2026-11-13', '2026-12-11', '2027-01-08']);
    expect(f.future[2].startPlusMinus).toBeGreaterThanOrEqual(f.future[0].startPlusMinus);
  });
});

describe('irregular cycles', () => {
  const logs = history('2026-01-01', [25, 38, 29, 41, 26, 34]);
  const f = buildForecast(logs, settings, addDays('2026-07-12', 3));
  it('flags irregularity, lowers confidence and widens the window', () => {
    expect(f.stats.irregular).toBe(true);
    expect(f.stats.confidence).toBe('low');
    expect(f.nextPeriod!.plusMinus).toBeGreaterThanOrEqual(5);
  });
});

describe('outlier cycle (forgot to log a period)', () => {
  const logs = history('2026-01-01', [29, 28, 57, 28, 29, 28]);
  const f = buildForecast(logs, settings, '2026-08-01');
  it('ignores the 57-day gap', () => {
    expect(f.stats.usedLengths).not.toContain(57);
    expect(Math.round(f.stats.avgCycle)).toBe(28);
  });
});

describe('personal luteal length from LH tests', () => {
  const logs = history('2026-01-01', [30, 30, 30, 30]);
  // positive LH on cycle day 17 -> ovulation day 18 -> luteal = 30 - 17 = 13 days
  for (let k = 0; k < 4; k++) logs[addDays('2026-01-01', k * 30 + 16)] = { ovulationTest: 'pos' };
  const lastStart = addDays('2026-01-01', 120);
  const f = buildForecast(logs, settings, addDays(lastStart, 5));
  it('learns luteal length and uses it for ovulation', () => {
    expect(f.stats.lutealLearned).toBe(true);
    expect(f.stats.luteal).toBe(13);
    expect(f.nextOvulation!.date).toBe(addDays(lastStart, 17));
  });
  it('re-anchors the next period when ovulation is confirmed this cycle', () => {
    const l2 = { ...logs, [addDays(lastStart, 19)]: { ovulationTest: 'pos' as const } };
    const g = buildForecast(l2, settings, addDays(lastStart, 22));
    expect(g.current!.ovSource).toBe('lh');
    expect(g.nextPeriod!.date).toBe(addDays(lastStart, 20 + 13));
    expect(g.nextPeriod!.confidence).toBe('high');
  });
});

describe('BBT shift detection', () => {
  it('finds ovulation with the 3-over-6 rule', () => {
    const logs: Record<ISO, DayLog> = {};
    const s = '2026-03-01';
    const temps = [36.4, 36.35, 36.45, 36.4, 36.3, 36.42, 36.38, 36.4, 36.44, 36.36, 36.41, 36.39, 36.43, 36.4,
      36.7, 36.75, 36.8, 36.78];
    temps.forEach((t, i) => (logs[addDays(s, i)] = { temp: t }));
    const ov = detectOvulation(logs, toDay(s), toDay(s) + 30);
    expect(ov?.source).toBe('bbt');
    expect(ov?.day).toBe(toDay(s) + 13);
  });
});

describe('late period', () => {
  const logs = history('2026-01-01', [28, 28, 28, 28]);
  const lastStart = addDays('2026-01-01', 112);
  const f = buildForecast(logs, settings, addDays(lastStart, 32));
  it('reports days late and stays in luteal', () => {
    expect(f.lateDays).toBe(4);
    expect(f.phaseToday).toBe('luteal');
    expect(f.nextPeriod!.inDays).toBe(1);
    expect(f.nextPeriod!.confidence).toBe('low');
  });
});

describe('new user with one logged period', () => {
  const logs = history('2026-12-01', [], 4);
  const f = buildForecast(logs, { ...settings, cycleLength: 31 }, '2026-12-18');
  it('falls back to the typical cycle length entered at setup, with low confidence', () => {
    expect(f.nextPeriod!.date).toBe('2027-01-01');
    expect(f.nextPeriod!.confidence).toBe('low');
    expect(f.current!.phases.menstrual).toEqual({ start: '2026-12-01', end: '2026-12-04' });
  });
  it('maps calendar days', () => {
    const m = dayInfoMap(f, logs);
    expect(m.get('2026-12-01')!.loggedFlow).toBe('heavy');
    expect(m.get('2027-01-01')!.predictedPeriod).toBe(true);
    expect(m.get(f.current!.ovulation)!.ovulation).toBe(true);
  });
});

describe('no data', () => {
  it('is empty', () => expect(buildForecast({}, settings, '2026-12-18').empty).toBe(true));
});

describe('setup answers', () => {
  const logs = history('2026-11-15', [], 5);
  const today = '2026-12-18';
  it('a very regular user with no history gets a narrower range than the default', () => {
    const plain = buildForecast(logs, settings, today);
    const regular = buildForecast(logs, { ...settings, profile: { regularity: 'very' } }, today);
    expect(regular.nextPeriod!.plusMinus).toBeLessThan(plain.nextPeriod!.plusMinus);
  });
  it('irregular cycles, PCOS or breastfeeding widen the range and add a reason', () => {
    for (const profile of [{ regularity: 'irregular' as const }, { conditions: ['pcos' as const] }, { stage: 'breastfeeding' as const }]) {
      const f = buildForecast(logs, { ...settings, profile }, today);
      expect(f.nextPeriod!.plusMinus).toBeGreaterThanOrEqual(7);
      expect(f.nextPeriod!.confidence).toBe('low');
      expect(f.caveats.length).toBe(1);
    }
  });
  it('hormonal birth control is flagged', () => {
    const f = buildForecast(logs, { ...settings, profile: { contraception: 'pill' } }, today);
    expect(f.hormonal).toBe(true);
    expect(f.caveats).toContain('cv_hormonal');
    expect(buildForecast(logs, { ...settings, profile: { contraception: 'iud_copper' } }, today).hormonal).toBe(false);
  });
  it('age sets teen and perimenopause notes', () => {
    expect(buildForecast(logs, { ...settings, profile: { birthYear: 2011 } }, today).caveats).toContain('cv_teen');
    expect(buildForecast(logs, { ...settings, profile: { birthYear: 1978 } }, today).caveats).toContain('cv_peri');
  });
  it('period dates given at setup become real history', () => {
    const three = history('2026-10-20', [29, 29], 5); // starts 10-20, 11-18, 12-17
    const f = buildForecast(three, settings, today);
    expect(f.stats.n).toBe(2);
    expect(f.nextPeriod!.date).toBe('2027-01-15');
  });
});

describe('health checks from logs', () => {
  it('flags bleeding between periods and many heavy days', () => {
    const logs = history('2026-10-01', [28, 28], 5);
    for (let i = 0; i < 4; i++) logs[addDays('2026-10-29', i)] = { flow: 'heavy' };
    logs['2026-11-12'] = { flow: 'spotting' };
    logs['2026-11-14'] = { flow: 'spotting' };
    const f = buildForecast(logs, settings, '2026-11-20');
    const keys = healthNotes(f, undefined, logs).map((n) => n.key);
    expect(keys).toContain('note_between');
    expect(keys).toContain('note_heavy_logged');
  });
  it('flags a period lasting more than 7 days', () => {
    const logs: Record<ISO, DayLog> = {};
    for (let i = 0; i < 9; i++) logs[addDays('2026-12-01', i)] = { flow: 'medium' };
    const f = buildForecast(logs, settings, '2026-12-09');
    expect(healthNotes(f, undefined, logs).map((n) => n.key)).toContain('note_bleed_now');
  });
});
