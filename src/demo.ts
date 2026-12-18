/** Development-only: realistic sample history for demos. Not included in production builds' UI. */
import { addDays, todayISO } from './engine/dates';
import { defaultSettings, type AppData, type DayLog, type Lang } from './types';

export function demoData(lang: Lang): AppData {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
  const lengths = [29, 27, 30, 28, 31, 28, 29, 28];
  const today = todayISO();
  // Current cycle started 11 days ago.
  const starts: string[] = [addDays(today, -11)];
  for (let i = lengths.length - 1; i >= 0; i--) starts.unshift(addDays(starts[0], -lengths[i]));
  const logs: Record<string, DayLog> = {};
  const med = { id: 'iron', name: 'Iron tablet', remind: true, time: '09:00' };

  starts.forEach((s, ci) => {
    const len = ci < lengths.length ? lengths[ci] : 40;
    const ov = len - 13; // cycle-day index of ovulation (0-based)
    const pLen = 5 + (ci % 2);
    for (let d = 0; d < len; d++) {
      const iso = addDays(s, d);
      if (iso > today) break;
      const l: DayLog = {};
      if (d < pLen) l.flow = d < 2 ? 'heavy' : d < pLen - 1 ? 'medium' : 'light';
      if (d < 2) { l.symptoms = ['cramps', pick(['fatigue', 'backache', 'headache'])]; l.moods = [pick(['sensitive', 'sad', 'calm'])]; l.energy = 1; }
      else if (d >= ov - 1 && d <= ov + 1) { l.discharge = 'eggwhite'; l.moods = [pick(['happy', 'energetic'])]; l.energy = 3; if (d === ov && rnd() > 0.4) l.symptoms = ['ovulation_pain']; }
      else if (d >= len - 5) { l.symptoms = [pick(['bloating', 'tender_breasts', 'cravings']), pick(['acne', 'bloating', 'headache'])]; l.moods = [pick(['irritable', 'mood_swings', 'anxious'])]; l.energy = 2; }
      else if (d > pLen && d < ov - 1) { l.discharge = d < ov - 4 ? 'sticky' : 'creamy'; if (rnd() > 0.5) l.moods = [pick(['calm', 'happy', 'energetic'])]; l.energy = pick([2, 3]); }
      else if (rnd() > 0.5) { l.discharge = 'creamy'; l.energy = 2; }
      if (rnd() > 0.15) l.sleep = Math.round((6 + rnd() * 2.5) * 2) / 2;
      // Temperatures for the last 3 cycles, with a post-ovulation rise.
      if (ci >= starts.length - 4 && rnd() > 0.08) l.temp = +((d > ov ? 36.72 : 36.38) + (rnd() - 0.5) * 0.12).toFixed(2);
      if (ci >= starts.length - 4 && d >= ov - 3 && d <= ov) l.ovulationTest = d === ov - 1 ? 'pos' : 'neg';
      if (rnd() > 0.3) l.meds = ['iron'];
      if (ci === starts.length - 1 && d === 2) l.notes = 'Hot water bottle helped a lot.';
      if (d === ov && ci % 3 === 0) l.sex = 'protected';
      if (Object.keys(l).length) logs[iso] = l;
    }
  });
  return { version: 1, createdAt: new Date().toISOString(), logs, meds: [med], settings: { ...defaultSettings(lang), cycleLength: 28, periodLength: 5 } };
}
