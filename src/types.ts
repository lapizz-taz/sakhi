export type ISO = string; // YYYY-MM-DD (local calendar date)

export type Flow = 'spotting' | 'light' | 'medium' | 'heavy';
export type Discharge = 'dry' | 'sticky' | 'creamy' | 'watery' | 'eggwhite' | 'unusual';
export type Level = 1 | 2 | 3; // low / medium / high
export type SexLog = 'protected' | 'unprotected';
export type TestResult = 'pos' | 'neg';

export interface DayLog {
  flow?: Flow;
  symptoms?: string[];
  moods?: string[];
  discharge?: Discharge;
  temp?: number; // always stored in °C
  sleep?: number; // hours
  weight?: number; // kg
  water?: number; // glasses
  exercise?: number; // minutes
  energy?: Level;
  sex?: SexLog;
  drive?: Level;
  ovulationTest?: TestResult;
  pregnancyTest?: TestResult;
  meds?: string[]; // medication ids taken that day
  notes?: string;
}

export interface Medication {
  id: string;
  name: string;
  remind: boolean;
  time: string; // HH:MM
}

export interface Reminders {
  periodBefore: boolean;
  periodDaysBefore: number;
  fertile: boolean;
  late: boolean;
  dailyLog: boolean;
  dailyTime: string; // HH:MM
  discreet: boolean;
  /** Heads-up a few days before the period, when PMS often starts */
  pms: boolean;
  /** On the day the period is expected */
  periodDay: boolean;
}

export type Regularity = 'very' | 'somewhat' | 'irregular' | 'unknown';
export type Contraception = 'none' | 'pill' | 'minipill' | 'iud_hormonal' | 'iud_copper' | 'implant' | 'injection' | 'patch_ring' | 'condoms' | 'other';
export type LifeStage = 'none' | 'postpartum' | 'breastfeeding' | 'stopped_hormonal' | 'perimenopause';
export type Condition = 'pcos' | 'endometriosis' | 'thyroid' | 'fibroids' | 'anaemia';
export type Goal = 'track' | 'conceive' | 'symptoms' | 'condition';

/** Answers from setup. All optional: every question can be skipped. */
export interface Profile {
  birthYear?: number;
  goal?: Goal;
  regularity?: Regularity;
  flow?: 'light' | 'medium' | 'heavy' | 'very_heavy';
  pain?: 'none' | 'mild' | 'moderate' | 'severe';
  contraception?: Contraception;
  stage?: LifeStage;
  conditions?: Condition[];
  usualSymptoms?: string[];
  signs?: ('bbt' | 'lh' | 'mucus')[];
}

export type Lang = 'en';

export interface Settings {
  lang: Lang;
  name?: string;
  cycleLength: number; // user's typical cycle length (used until history exists)
  periodLength: number;
  lutealLength: number; // default luteal phase, replaced by learned value when available
  tempUnit: 'C' | 'F';
  autoLockSec: number;
  reminders: Reminders;
  profile?: Profile;
  /** Pregnancy mode: first day of the last period before pregnancy. */
  pregnancy?: { lmp: ISO };
  /** Show cycle day on the Android home-screen widget (stored unencrypted). */
  widget?: boolean;
  /** Sharing a small status with a partner. Holds the invite key, so it stays inside the encrypted vault. */
  partner?: import("./partner").PartnerShare;
  /** Ask Sakhi (AI chat): her consent, and whether her cycle summary is sent with questions. */
  ai?: import("./chat").AiSettings;
}

export interface AppData {
  version: 1;
  createdAt: string;
  logs: Record<ISO, DayLog>;
  meds: Medication[];
  settings: Settings;
  /** Ask Sakhi conversation, kept only in the encrypted vault. */
  chat?: import("./chat").ChatMsg[];
}

export const defaultSettings = (lang: Lang = 'en'): Settings => ({
  lang,
  cycleLength: 28,
  periodLength: 5,
  lutealLength: 14,
  tempUnit: 'C',
  autoLockSec: 60,
  reminders: {
    periodBefore: true,
    periodDaysBefore: 2,
    fertile: true,
    late: true,
    dailyLog: false,
    dailyTime: '21:00',
    discreet: true,
    pms: true,
    periodDay: true,
  },
});
