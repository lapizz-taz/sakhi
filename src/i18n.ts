import type { Lang } from './types';

type Dict = Record<string, string>;

const en: Dict = {
  app_name: 'Sakhi',
  hi_morning: 'Hi, Good Morning', hi_afternoon: 'Hi, Good Afternoon', hi_evening: 'Hi, Good Evening',
  your_name: 'Your name', name_ph: 'What should Sakhi call you?', friend: 'Friend',
  period_day_n: 'Period Day {n}', cycle_day_n: 'Cycle Day {n}', edit_period: 'Edit Period', ring_period: 'Period day', of_n_days: 'of {n} days',
  cycle_tile: 'Period', ov_tile: 'Ovulation', n_day: '{n}day', period_lengths: 'Period length by month', menu: 'Menu', profile: 'Profile',
  tagline: 'Your private cycle companion',
  // tabs
  tab_today: 'Cycle', tab_calendar: 'Calendar', tab_log: 'Log', tab_insights: 'Reports', tab_settings: 'Settings',
  // phases
  ph_menstrual: 'Menstrual', ph_follicular: 'Follicular', ph_ovulation: 'Ovulation', ph_luteal: 'Luteal',
  phase_suffix: 'phase',
  phd_menstrual: 'The uterine lining sheds. Energy often dips. Rest, warmth and iron-rich food help.',
  phd_follicular: 'Oestrogen climbs as follicles mature. Energy and mood usually lift.',
  phd_ovulation: 'An egg is likely released around now. Discharge often turns clear and stretchy.',
  phd_luteal: 'Progesterone rises. Bloating, cravings or mood shifts can show up near the end.',
  // today
  cycle_day: 'Cycle day', day_n: 'Day {n}',
  period_in: 'Period in {n} days', period_tomorrow: 'Period expected tomorrow', period_today: 'Period expected today',
  period_late: 'Period {n} days late', period_late_1: 'Period 1 day late',
  period_day: 'Period · day {n}',
  next_period: 'Next period', ovulation: 'Ovulation', fertile_window: 'Fertile window',
  confirmed_lh: 'Confirmed by your LH test', confirmed_bbt: 'Confirmed by your temperature shift',
  conf_high: 'High confidence', conf_medium: 'Medium confidence', conf_low: 'Low confidence',
  plus_minus: '± {n} days', plus_minus_1: '± 1 day',
  conf_explain_0: 'Based on the cycle length you entered. Each period you log makes it more accurate.',
  conf_explain: 'Based on your last {n} cycles, which vary by about {sd}.',
  conf_explain_irregular: 'Your cycles vary a lot, so the window is wide.',
  luteal_learned: 'Ovulation uses your own {n}-day luteal phase, learned from your LH tests and temperature.',
  luteal_default: 'Ovulation assumes a {n}-day luteal phase. Log LH tests or morning temperature to make it yours.',
  phases_title: 'Phase dates', this_cycle: 'This cycle', next_cycle: 'Next cycle', cycle_plus: 'Cycle +{n}',
  days_n: '{n} days', day_1: '1 day',
  now: 'Now',
  log_today: 'Log today', period_started: 'Period started', period_ended: 'Period ended?',
  edit_today: 'Edit today',
  todays_log: "Today's log", nothing_logged: 'Nothing logged yet today.',
  empty_title: 'Log your period to begin',
  empty_body: 'Mark the day your last period started. Predictions start straight away and sharpen with each cycle you log.',
  start_period_today: 'My period started today',
  preg_pos: 'You logged a positive pregnancy test this cycle. Cycle predictions may not apply. Talk to a health professional.',
  late_hint: 'Stress, illness, travel and pregnancy can all delay a period. If you could be pregnant, take a test.',
  disclaimer_short: 'Predictions are estimates from your own data. Not for birth control or diagnosis.',
  // log
  log_title: 'Log', flow: 'Period flow', none: 'None',
  fl_spotting: 'Spotting', fl_light: 'Light', fl_medium: 'Medium', fl_heavy: 'Heavy',
  symptoms: 'Symptoms', mood: 'Mood', discharge: 'Discharge', temperature: 'Basal temperature', sleep: 'Sleep',
  energy: 'Energy', sex: 'Sex & drive', tests: 'Tests', medication: 'Medication', notes: 'Notes',
  hours: 'h',
  temp_hint: 'Take it on waking, before getting up.',
  lv_1: 'Low', lv_2: 'Medium', lv_3: 'High',
  sex_protected: 'Protected sex', sex_unprotected: 'Unprotected sex', sex_drive: 'Sex drive',
  test_ovulation: 'Ovulation (LH) test', test_pregnancy: 'Pregnancy test', pos: 'Positive', neg: 'Negative',
  no_meds: 'No medications yet.', add_med: 'Add medication', med_name: 'Medication name',
  notes_ph: 'Anything else about today…',
  future_day: 'You can log this day when it arrives.',
  clear_day: 'Clear this day',
  saved: 'Saved',
  // symptoms
  sy_cramps: 'Cramps', sy_headache: 'Headache', sy_backache: 'Backache', sy_bloating: 'Bloating',
  sy_tender_breasts: 'Tender breasts', sy_acne: 'Acne', sy_fatigue: 'Fatigue', sy_nausea: 'Nausea',
  sy_cravings: 'Cravings', sy_constipation: 'Constipation', sy_diarrhea: 'Diarrhoea', sy_dizziness: 'Dizziness',
  sy_insomnia: 'Insomnia', sy_ovulation_pain: 'Ovulation pain', sy_hot_flashes: 'Hot flashes', sy_joint_pain: 'Joint pain',
  // moods
  md_happy: 'Happy', md_calm: 'Calm', md_energetic: 'Energetic', md_sensitive: 'Sensitive', md_irritable: 'Irritable',
  md_anxious: 'Anxious', md_sad: 'Sad', md_mood_swings: 'Mood swings', md_stressed: 'Stressed', md_low_focus: 'Low focus',
  // discharge
  dc_dry: 'Dry / none', dc_sticky: 'Sticky', dc_creamy: 'Creamy', dc_watery: 'Watery', dc_eggwhite: 'Egg white',
  dc_unusual: 'Unusual (colour/odour)',
  // calendar
  legend_period: 'Period', legend_predicted: 'Predicted period', legend_fertile: 'Fertile window',
  legend_ovulation: 'Ovulation', legend_logged: 'Has log',
  edit_periods: 'Edit period days', done: 'Done', edit_periods_hint: 'Tap days to mark or unmark bleeding.',
  selected_day: 'Selected day', open_log: 'Open log',
  predicted_label: 'Predicted',
  // insights
  avg_cycle: 'Average cycle', avg_period: 'Average period', variation: 'Cycle range', cycles_logged: 'Cycles logged',
  luteal_len: 'Luteal phase', learned: 'learned', default_v: 'default',
  regular_msg: 'Your cycles look regular.', irregular_msg: 'Your cycle length varies by {n} days, which counts as irregular.',
  cycle_history: 'Cycle length history', temp_chart: 'Temperature this cycle', no_temps: 'Log your waking temperature daily to see your chart.',
  patterns: 'Your patterns by phase', no_patterns: 'Log symptoms and mood for a cycle to see your patterns.',
  past_cycles: 'Past cycles', ovulation_short: 'Ov.', avg_sleep: 'Sleep', avg_energy: 'Energy',
  need_two: 'Log at least two periods to see cycle history.',
  health_notes: 'Worth knowing',
  note_short: 'Your cycles average {n} days. Cycles shorter than 21 days are worth mentioning to a doctor.',
  note_long: 'Your cycles average {n} days. Cycles longer than 35 days are worth mentioning to a doctor.',
  note_period_long: 'Your periods average {n} days. Periods longer than 7 days are worth mentioning to a doctor.',
  note_irregular: 'Irregular cycles are common, but if this is new for you or worries you, talk to a doctor.',
  note_missed: 'No period for 60+ days. If you are not pregnant, consider talking to a doctor.',
  not_diagnosis: 'These notes are not a diagnosis.',
  // settings
  language: 'Language', cycle_setup: 'Cycle settings', typical_cycle: 'Typical cycle length', typical_period: 'Typical period length',
  default_luteal: 'Default luteal phase', setup_hint: 'Used until Sakhi learns from your logged cycles.',
  temp_unit: 'Temperature unit', reminders: 'Reminders', rem_period: 'Upcoming period', rem_days_before: '{n} days before',
  rem_fertile: 'Fertile window & ovulation', rem_late: 'Late period check-in', rem_daily: 'Daily log reminder',
  rem_discreet: 'Discreet notification text', rem_discreet_hint: 'Notifications only say "You have a reminder".',
  rem_permission: 'Allow notifications in Android to receive reminders.',
  med_reminder: 'Daily reminder',
  medications: 'Medications', remove: 'Remove',
  security: 'Privacy & security', change_pin: 'Change PIN', auto_lock: 'Lock after leaving the app',
  lock_now: 'Lock now', immediately: 'Immediately', after_1m: 'After 1 minute', after_5m: 'After 5 minutes',
  privacy_title: 'How your data is protected',
  privacy_1: 'Your logs are kept on this phone. Parts of them leave it only if you use partner sharing or Ask Sakhi. There is no account and no analytics.',
  privacy_2: 'What you share with a partner is encrypted on your phone, so our server cannot read it. Ask Sakhi sends your question and a summary with your name, cycle and health answers to an AI company, which may keep them for a limited time.',
  privacy_3: 'Your data is encrypted with AES-256 using a key made from your PIN. Without the PIN it cannot be read.',
  privacy_4: 'Cloud backup is turned off for this app.',
  delete_all: 'Delete all data', delete_confirm: 'Every log and setting on this phone will be erased for good. If you share with a partner, the shared copy on the server is deleted too. If you are offline, that happens the next time you open Sakhi with internet. Type DELETE to confirm.',
  about: 'About', disclaimer_title: 'Important',
  disclaimer_full: 'Sakhi is not a medical device and does not diagnose, treat, cure or prevent any medical condition. It estimates your phases, fertile window and next period from the data you log. These are estimates, not facts. Do not use Sakhi as birth control or to prevent pregnancy, and do not use it to diagnose or treat any condition. For medical concerns, talk to a qualified health professional.',
  version: 'Version',
  // lock / onboarding
  enter_pin: 'Enter your PIN', wrong_pin: 'Wrong PIN', try_again_in: 'Too many attempts. Try again in {n} s.',
  create_pin: 'Create a PIN', confirm_pin: 'Confirm your PIN', pin_hint: '4 to 8 digits. It encrypts your data and cannot be recovered if you forget it.',
  pin_mismatch: 'PINs did not match. Try again.', new_pin: 'New PIN', current_pin: 'Current PIN',
  forgot_pin: 'Forgot PIN?', forgot_body: 'Your PIN is the key to your data. Without it nothing can be recovered, but you can erase everything and start again.',
  erase_start: 'Erase & start over', cancel: 'Cancel', continue: 'Continue', back: 'Back', save: 'Save',
  welcome: 'Welcome to Sakhi', welcome_body: 'Log your cycle, symptoms and moods. Your logs are kept on this phone.',
  choose_lang: 'Choose your language',
  i_understand: 'I understand',
  last_period_q: 'When did your last period start?', dont_remember: "I don't remember",
  cycle_len_q: 'How long is your cycle usually?', cycle_len_hint: 'First day of one period to the first day of the next. Not sure? Leave it at 28.',
  period_len_q: 'How many days does your period usually last?',
  unlocking: 'Unlocking…',
  pin_changed: 'PIN changed',
  note_bleed_now: "You have been bleeding for {n} days. A period longer than 7 days is worth checking with a doctor.",
  note_between: "You logged bleeding or spotting on {n} days between periods recently. Bleeding between periods is worth checking with a doctor.",
  note_heavy_logged: "Your last period had {n} heavy days. If you change pads every 1 to 2 hours or feel tired and breathless, see a doctor; heavy periods can cause anaemia.",
  caveats_title: 'Why these dates are less certain',
  cv_hormonal: 'You use hormonal birth control. Bleeding on it is usually a withdrawal bleed, and you may not ovulate, so ovulation and fertile dates are rough guides only.',
  cv_postpartum: 'After birth and while breastfeeding, periods can take months to come back and are often irregular at first.',
  cv_stopped: 'After stopping hormonal birth control, cycles can take a few months to settle.',
  cv_peri: 'Around perimenopause, cycles often get shorter, longer or skip months.',
  cv_pcos: 'With PCOS, cycles are often long or irregular, so ranges are wider.',
  cv_teen: 'In the first years after periods start, cycles are often irregular. This is common.',
  cv_irregular: 'You said your cycles are irregular, so Sakhi shows wider ranges until it learns your pattern.',
  note_heavy: 'You said your flow is very heavy. Soaking a pad or tampon every hour or two, or passing large clots, is worth checking with a doctor, as it can cause anaemia.',
  note_pain: 'You said your period pain is severe. Pain that stops you doing daily things is worth checking with a doctor; it can have treatable causes such as endometriosis.',
  rem_pms: 'PMS heads-up', rem_period_day: 'On the expected day',
  rem_test: 'Send a test notification', rem_test_sent: 'Test notification sent',
  rem_blocked: 'Notifications are blocked. Turn them on for Sakhi in Android settings.',
  n_pms: 'Your period may start in about {n} days. Some people feel PMS around now: be gentle with yourself.',
  n_period_day: 'Your period may start today. Tap to log it when it does.',
  n_daily: 'How was today? Tap to log.',
  n_late: 'Did your period start? Remember to log it.',
  n_test: 'Notifications are working.',
  learn: 'Read', learn_sub: 'Plain guides on periods and health, written from trusted medical sources.',
  read_min: '{n} min read', sources: 'Sources', not_advice: 'For information only, not medical advice. If something worries you, see a doctor.',
  health_profile: 'Your health profile',
};



export const localDigits = (s: string | number, _lang?: Lang) => String(s);

export function makeT(_lang?: Lang) {
  const d = en;
  return (key: string, params?: Record<string, string | number>) => {
    let s = d[key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) s = s.replace(`{${k}}`, String(v));
    return s;
  };
}
export type T = ReturnType<typeof makeT>;

const locale = (_lang: Lang) => 'en-GB';
const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(lang: Lang, opts: Intl.DateTimeFormatOptions) {
  const k = lang + JSON.stringify(opts);
  if (!fmtCache.has(k)) fmtCache.set(k, new Intl.DateTimeFormat(locale(lang), { timeZone: 'UTC', ...opts }));
  return fmtCache.get(k)!;
}
const d = (iso: string) => new Date(iso + 'T00:00:00Z');

export const fmtDate = (iso: string, lang: Lang) => localDigits(fmt(lang, { day: 'numeric', month: 'short' }).format(d(iso)), lang);
export const fmtDateLong = (iso: string, lang: Lang) =>
  localDigits(fmt(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(d(iso)), lang);
export const fmtMonth = (iso: string, lang: Lang) => localDigits(fmt(lang, { month: 'long', year: 'numeric' }).format(d(iso)), lang);
export const fmtWeekdayShort = (iso: string, lang: Lang) => fmt(lang, { weekday: 'narrow' }).format(d(iso));
export const fmtRange = (a: string, b: string, lang: Lang) => (a === b ? fmtDate(a, lang) : `${fmtDate(a, lang)} – ${fmtDate(b, lang)}`);

export const SYMPTOMS = ['cramps', 'headache', 'backache', 'bloating', 'tender_breasts', 'acne', 'fatigue', 'nausea', 'cravings',
  'constipation', 'diarrhea', 'dizziness', 'insomnia', 'ovulation_pain', 'hot_flashes', 'joint_pain'];
export const MOODS = ['happy', 'calm', 'energetic', 'sensitive', 'irritable', 'anxious', 'sad', 'mood_swings', 'stressed', 'low_focus'];
export const DISCHARGES = ['dry', 'sticky', 'creamy', 'watery', 'eggwhite', 'unusual'] as const;
export const FLOWS = ['spotting', 'light', 'medium', 'heavy'] as const;
