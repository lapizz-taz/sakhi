/** Setup questions and their answer labels, shared by onboarding and Settings. */
import type { Condition, Contraception, Goal, LifeStage, Profile, Regularity } from './types';

export const GOALS: [Goal, string, string][] = [
  ['track', 'Know my cycle', 'Period dates, phases and what to expect'],
  ['conceive', 'Trying to get pregnant', 'Fertile window and ovulation signs'],
  ['symptoms', 'Understand my symptoms', 'Pain, mood and energy across the month'],
  ['condition', 'Manage a health condition', 'Such as PCOS or endometriosis'],
];

export const REGULARITY: [Regularity, string, string][] = [
  ['very', 'Very regular', 'Comes within a day or two of when I expect'],
  ['somewhat', 'Mostly regular', 'Can move by up to about a week'],
  ['irregular', 'Irregular', 'Hard to guess, or I sometimes skip months'],
  ['unknown', 'I don\u2019t know', 'Sakhi will learn it as you log'],
];

export const FLOWS_Q: [NonNullable<Profile['flow']>, string, string][] = [
  ['light', 'Light', 'A few pads or liners a day'],
  ['medium', 'Medium', 'Change every 3 to 5 hours'],
  ['heavy', 'Heavy', 'Change every 2 to 3 hours'],
  ['very_heavy', 'Very heavy', 'Soak through every hour or two, or large clots'],
];

export const PAIN_Q: [NonNullable<Profile['pain']>, string, string][] = [
  ['none', 'None or barely', ''],
  ['mild', 'Mild', 'Uncomfortable, I can carry on as normal'],
  ['moderate', 'Moderate', 'I need a painkiller or a hot water bottle'],
  ['severe', 'Severe', 'It stops me working, studying or sleeping'],
];

export const CONTRACEPTION: [Contraception, string][] = [
  ['none', 'None'],
  ['pill', 'Combined pill'],
  ['minipill', 'Progestogen-only pill (mini pill)'],
  ['iud_hormonal', 'Hormonal IUD (coil)'],
  ['iud_copper', 'Copper IUD (coil)'],
  ['implant', 'Implant'],
  ['injection', 'Injection'],
  ['patch_ring', 'Patch or ring'],
  ['condoms', 'Condoms only'],
  ['other', 'Something else'],
];

export const STAGES: [LifeStage, string][] = [
  ['none', 'None of these'],
  ['postpartum', 'I gave birth in the last year'],
  ['breastfeeding', 'I am breastfeeding'],
  ['stopped_hormonal', 'I stopped hormonal birth control recently'],
  ['perimenopause', 'I think I am near menopause'],
];

export const CONDITIONS: [Condition, string][] = [
  ['pcos', 'PCOS'],
  ['endometriosis', 'Endometriosis'],
  ['thyroid', 'Thyroid condition'],
  ['fibroids', 'Fibroids'],
  ['anaemia', 'Anaemia (low iron)'],
];

export const USUAL_SYMPTOMS = ['cramps', 'backache', 'headache', 'bloating', 'tender_breasts', 'acne', 'fatigue', 'cravings', 'nausea', 'insomnia'];
export const USUAL_MOODS = ['mood_swings', 'irritable', 'anxious', 'sad'];

export const SIGNS: ['bbt' | 'lh' | 'mucus', string, string][] = [
  ['bbt', 'Morning temperature', 'Taken before getting up, with a basal thermometer'],
  ['lh', 'Ovulation tests', 'LH strips from a pharmacy'],
  ['mucus', 'Cervical mucus', 'Noticing discharge changes through the month'],
];

/** Sakhi is for ages 13 and up. Keep in step with public/privacy.html. */
export const MIN_AGE = 13;
export const birthYears = (year: number): number[] => Array.from({ length: 50 }, (_, i) => year - MIN_AGE - i);
