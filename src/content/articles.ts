/**
 * Blog posts bundled with the app (works offline, nothing is fetched).
 * Written in plain English from NHS, WHO, US Office on Women's Health, CDC, Cleveland Clinic and FDA pages,
 * read in December 2026. Paraphrased, not copied. Figures appear only where a source states them.
 */
export interface Section { h?: string; p?: string[]; list?: string[]; kind?: 'warn' | 'tip' }
export interface Article {
  id: string; title: string; summary: string; tag: string; minutes: number; updated: string;
  sections: Section[]; sources: { name: string; url: string }[];
}

const NHS = (path: string, name: string) => ({ name: `NHS: ${name}`, url: `https://www.nhs.uk/${path}` });
const OWH_CYCLE = { name: 'Office on Women\u2019s Health: Your menstrual cycle', url: 'https://www.womenshealth.gov/menstrual-cycle/your-menstrual-cycle' };
const OWH_PMS = { name: 'Office on Women\u2019s Health: Premenstrual syndrome', url: 'https://www.womenshealth.gov/menstrual-cycle/premenstrual-syndrome' };
const CC = (path: string, name: string) => ({ name: `Cleveland Clinic: ${name}`, url: `https://my.clevelandclinic.org/health/${path}` });
const WHO = (slug: string, name: string) => ({ name: `WHO fact sheet: ${name}`, url: `https://www.who.int/news-room/fact-sheets/detail/${slug}` });
const CDC_HMB = { name: 'CDC: Heavy menstrual bleeding', url: 'https://www.cdc.gov/ncbddd/blooddisorders/women/menorrhagia.html' };
const FDA_CUP = { name: 'FDA: Menstrual cups', url: 'https://www.fda.gov/medical-devices/menstrual-product-options-facts-and-safe-use/menstrual-cups' };

export const ARTICLES: Article[] = [
  {
    id: 'a-to-z',
    tag: 'Full guide',
    title: 'Period problems A to Z: what is common, what is not, and when to see a doctor',
    summary: 'Pain, heavy bleeding, missed periods, PMS, PCOS, endometriosis, fibroids, thyroid, infections, perimenopause and more, in one place.',
    minutes: 12,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'Many women are taught to put up with period problems quietly. Some of them are normal. Others are common but treatable, and a few need a doctor quickly. This guide walks through the issues women most often face, what each one feels like, what is worth tracking in Sakhi, and the signs that mean you should get help.',
        'Throughout, "see a doctor" means a GP, a gynaecologist or your local health centre. "Urgent" means go to the nearest hospital emergency department or see a doctor the same day.',
      ] },
      { h: 'First, what is a normal cycle?', p: [
        'Your cycle starts on the first day of bleeding and ends the day before your next period. The NHS says cycles commonly run 21 to 35 days, around 28 on average, and the US Office on Women\u2019s Health gives 24 to 38 days for adults. Your cycle can shift a little from month to month and still count as regular.',
        'A period usually lasts 2 to 7 days, most often about 5, and is heaviest in the first 2 days. Most people lose about 20 to 90 ml of blood over a whole period, roughly 1 to 5 tablespoons.',
      ] },
      { h: '1. Painful periods', p: [
        'Period pain comes from the womb tightening. It usually starts around the first day of bleeding and lasts up to about 3 days. Cleveland Clinic says around 60% of people who menstruate get mild cramps, and 5 to 15% have pain bad enough to disrupt daily life.',
        'Pain with no other cause is called primary dysmenorrhea and is the most common kind. Pain caused by a condition such as endometriosis, adenomyosis or fibroids is called secondary dysmenorrhea; it often starts earlier in the cycle and lasts longer. A new IUD can also make periods more painful for the first 3 to 6 months.',
      ], list: [
        'What helps: heat on your tummy (a hot water bottle wrapped in a cloth, or a warm bath), gentle exercise such as walking or yoga, massage, and painkillers such as paracetamol or ibuprofen. Ibuprofen tends to work best taken as soon as cramps start.',
        'Track in Sakhi: cramps each day, how strong, and whether you missed school or work.',
        'See a doctor if pain stops your daily activities, is getting worse over the months, or comes with pain during sex or when using the toilet.',
      ] },
      { h: '2. Heavy periods and anaemia', p: [
        'Heavy periods are very common: CDC estimates about 1 in 5 women have them. Signs include changing a pad every 1 to 2 hours, needing two pads at once, bleeding through clothes or bedding, clots bigger than about 2.5 cm, and periods longer than 7 days. Causes include fibroids, endometriosis, PCOS, bleeding disorders and some medicines, but often no cause is found.',
        'Heavy bleeding is a common cause of iron-deficiency anaemia. WHO estimates 30% of non-pregnant women worldwide had anaemia in 2019, and South-East Asia, which includes Bangladesh, is one of the worst-affected regions. Signs are tiredness, breathlessness, a racing heart, pale skin and headaches.',
      ], list: [
        'What helps: iron-rich foods such as dal and other pulses, dark green leafy vegetables, meat and dried fruit. Lots of tea, coffee or milk with meals can reduce how much iron you absorb. A doctor can check your iron with a simple blood test.',
        'Track in Sakhi: flow each day (spotting, light, medium, heavy) and how long the period lasts.',
        'See a doctor if heavy periods affect your life, last more than 7 days, or you feel tired and breathless.',
      ] },
      { h: '3. Irregular, late or missed periods', p: [
        'The NHS calls periods irregular when the gap between them is shorter than 21 days or longer than 35. Common reasons include pregnancy, stress, sudden weight loss or gain, very intense exercise, hormonal birth control, breastfeeding, PCOS, thyroid problems, the first years after periods start, and the years before menopause.',
      ], list: [
        'If you have had sex and your period is late, take a pregnancy test.',
        'Track in Sakhi: every period start date, plus pregnancy tests. Sakhi widens its date range when your cycles vary.',
        'See a doctor if you miss 3 periods in a row (and are not pregnant), or if missed periods come with weight change, extra facial hair or skin changes.',
      ] },
      { h: '4. PMS and PMDD', p: [
        'Premenstrual syndrome (PMS) is the mix of physical and emotional changes in the week or two before a period: mood swings, irritability, anxiety, tiredness, poor sleep, bloating, sore breasts, headaches, spots and cravings. The Office on Women\u2019s Health says over 90% of women notice some premenstrual symptoms. They usually ease within a few days of bleeding starting.',
        'Premenstrual dysphoric disorder (PMDD) is a much more severe form, affecting fewer than 5% of women. It can bring hopelessness, intense anger or anxiety, and sometimes thoughts of self-harm, every month in the same part of the cycle.',
      ], list: [
        'What helps: regular exercise across the month, enough sleep, smaller regular meals, and less caffeine, salt, sugar and alcohol in the two weeks before your period.',
        'Track in Sakhi: moods and symptoms daily for at least 2 cycles. The Insights page shows which phase they cluster in, which is exactly what a doctor needs to see.',
      ] },
      { kind: 'warn', h: 'Get help now', p: [
        'If you ever have thoughts of ending your life, whether or not it is linked to your cycle, contact a doctor or go to the nearest hospital today, and tell someone you trust.',
      ] },
      { h: '5. PCOS (also called PMOS)', p: [
        'Polycystic ovary syndrome is a common hormone condition; the NHS now also calls it PMOS. WHO estimates it affects 10 to 13% of women of reproductive age, and up to 70% of them do not know they have it. The NHS notes the risk is higher for women from an Asian background.',
        'Signs include irregular, infrequent or absent periods, difficulty getting pregnant, extra facial or body hair, thinning scalp hair, acne or oily skin, weight gain, and dark thick patches of skin on the neck or armpits. Over time it raises the risk of type 2 diabetes, high blood pressure and heart disease, so regular check-ups matter.',
      ], list: [
        'What helps: healthy eating and regular activity help even when they do not lead to weight loss. Treatment depends on your symptoms and plans.',
        'In Sakhi: choose PCOS in your health profile. Sakhi then shows wider ranges and lower confidence, because ovulation can be irregular.',
      ] },
      { h: '6. Endometriosis', p: [
        'In endometriosis, tissue like the womb lining grows outside the womb, causing pain and inflammation. WHO estimates it affects about 10% of women of reproductive age, roughly 190 million people, and diagnosis takes on average 4 to 12 years, partly because severe period pain is so often dismissed as normal.',
        'Signs include period pain that stops normal activities, pelvic pain at other times, pain during or after sex, pain when peeing or pooing, heavy periods, extreme tiredness and difficulty getting pregnant.',
      ], list: [
        'Track in Sakhi: pain on every day, not only during your period. A record of when pain happens is one of the most useful things you can take to a doctor.',
      ] },
      { h: '7. Fibroids', p: [
        'Fibroids are non-cancerous growths in or around the womb. Many cause no symptoms, but they can bring heavy or painful periods, lower back pain, needing to pee often, constipation and pain during sex. The NHS says Black and Asian women are more likely to get them. Treatments range from medicines to surgery.',
      ] },
      { h: '8. Thyroid problems', p: [
        'An underactive thyroid can cause irregular or heavy periods along with tiredness, feeling cold, weight gain, constipation and dry skin. An overactive thyroid can cause anxiety, a fast heartbeat, weight loss and feeling hot, and can also change periods. Both are checked with a simple blood test and are very treatable.',
      ] },
      { h: '9. Discharge and infections', p: [
        'Normal discharge is clear or white, has no strong smell, and becomes clearer, wetter and stretchier around ovulation. Changes can point to an infection:',
      ], list: [
        'Thick, white, like cottage cheese, with itching: possibly thrush (a yeast infection). Common, not sexually transmitted.',
        'Thin, grey-white with a fishy smell: possibly bacterial vaginosis. Also common and not sexually transmitted, but it needs antibiotics.',
        'Green, yellow or frothy, or with pelvic pain or bleeding: possibly a sexually transmitted infection. See a doctor.',
        'Burning when you pee, needing to pee often, cloudy urine: possibly a urinary tract infection. Drink enough water; see a doctor the same day if you are pregnant, have blood in your urine, back pain under the ribs, or a fever.',
        'Everyday care: wash the outside only with plain water or mild unperfumed soap. Avoid douching, perfumed washes and scented wipes. Wear cotton underwear.',
      ] },
      { h: '10. Perimenopause', p: [
        'Perimenopause is the time before periods stop for good. It usually begins in the mid-40s and lasts about 4 years on average. Periods often change first: they may come closer together or further apart, or be heavier or lighter. Hot flushes, night sweats, poor sleep and mood changes are common.',
        'You can still get pregnant until you have had no period for 12 months. Any bleeding after 12 months with no period needs checking by a doctor, even a small spot.',
      ] },
      { h: '11. Pads, cups and toxic shock syndrome', list: [
        'Pads: change every few hours.',
        'Tampons: change every 4 to 8 hours, never longer than 8.',
        'Menstrual cups: empty them as the instructions say, usually every 8 to 12 hours; wash before use and boil for 1 to 2 minutes at the end of each period.',
        'Toxic shock syndrome is rare but serious. If you suddenly get a high fever, a sunburn-like rash, vomiting, confusion or trouble breathing while using a tampon or cup, remove it and go to a hospital straight away.',
      ] },
      { h: '12. First periods', p: [
        'Most girls get their first period at around 12, though anywhere from 8 to 17 can be normal. Early cycles are often irregular and can be heavy; most girls become regular within about 3 years. See a doctor if periods have not started by 15, or start before 8.',
      ] },
      { kind: 'warn', h: 'Urgent signs: go to a hospital', list: [
        'Very heavy bleeding with dizziness, fainting or a racing heart.',
        'Severe pelvic or period pain that painkillers do not help, or pain much worse than usual.',
        'A positive pregnancy test with one-sided pain or bleeding.',
        'High fever with a rash while using a tampon or cup.',
        'Thoughts of self-harm.',
      ] },
      { kind: 'tip', h: 'How Sakhi helps', p: [
        'Log your flow, pain, mood and symptoms for a few cycles. Sakhi turns them into phase patterns on the Insights page and points out cycles that are unusually short or long, or periods longer than 7 days. Take your phone to your appointment: dates and patterns make a doctor\u2019s visit much more useful.',
      ] },
    ],
    sources: [
      NHS('conditions/periods/', 'Periods'), NHS('conditions/period-pain/', 'Period pain'), NHS('conditions/heavy-periods/', 'Heavy periods'),
      NHS('conditions/iron-deficiency-anaemia/', 'Iron deficiency anaemia'), NHS('conditions/irregular-periods/', 'Irregular periods'),
      NHS('conditions/stopped-or-missed-periods/', 'Stopped or missed periods'), NHS('conditions/premenstrual-syndrome/', 'PMS'),
      NHS('conditions/pmdd-premenstrual-dysphoric-disorder/', 'PMDD'), NHS('conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/', 'PMOS (PCOS)'),
      NHS('conditions/endometriosis/', 'Endometriosis'), NHS('conditions/fibroids/', 'Fibroids'),
      NHS('conditions/underactive-thyroid-hypothyroidism/', 'Underactive thyroid'), NHS('conditions/overactive-thyroid-hyperthyroidism/', 'Overactive thyroid'),
      NHS('conditions/vaginal-discharge/', 'Vaginal discharge'), NHS('conditions/vaginal-thrush/', 'Thrush'), NHS('conditions/bacterial-vaginosis/', 'Bacterial vaginosis'),
      NHS('conditions/urinary-tract-infections-utis/', 'Urinary tract infections'), NHS('conditions/menopause/symptoms/', 'Menopause symptoms'),
      NHS('conditions/toxic-shock-syndrome/', 'Toxic shock syndrome'), NHS('conditions/periods/starting-periods/', 'Starting periods'),
      WHO('polycystic-ovary-syndrome', 'Polycystic ovary syndrome'), WHO('endometriosis', 'Endometriosis'), WHO('anaemia', 'Anaemia'),
      OWH_CYCLE, OWH_PMS, CDC_HMB, CC('diseases/4148-dysmenorrhea', 'Dysmenorrhea'), CC('diseases/21608-perimenopause', 'Perimenopause'), FDA_CUP,
    ],
  },
  {
    id: 'normal-cycle',
    tag: 'Your cycle',
    title: 'Is my cycle normal? What the numbers really mean',
    summary: 'Cycle length, period length, how much your cycle can vary, and why Sakhi shows a date range instead of one day.',
    minutes: 5,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'Most of us grow up hearing that a cycle is 28 days. In reality, only some women have a 28-day cycle every month, and a cycle that moves around a bit is usually perfectly normal.',
      ] },
      { h: 'The normal ranges', list: [
        'Cycle length: the NHS gives a common range of 21 to 35 days. The US Office on Women\u2019s Health gives 24 to 38 days for adults.',
        'Period length: usually 2 to 7 days, most often around 5. A 3-day period is usually nothing to worry about.',
        'Blood loss: about 20 to 90 ml over a whole period, heaviest in the first 2 days. Blood can be bright red on heavy days and pink or brown on light days.',
      ] },
      { h: 'Your four phases', list: [
        'Menstrual: the days you bleed.',
        'Follicular: after bleeding, the body prepares an egg. Energy often rises.',
        'Ovulation: an egg is released. Discharge often becomes clear, wet and stretchy, like egg white.',
        'Luteal: the time before your next period, when PMS symptoms can appear.',
      ], p: [
        'The luteal phase is not exactly 14 days for everyone: the Office on Women\u2019s Health says the time from ovulation to the next period ranges from about 7 to 19 days. That is why Sakhi learns your own luteal length when you log ovulation tests or morning temperature.',
      ] },
      { h: 'Why your dates move', p: [
        'Stress, illness, travel, sudden weight change, intense exercise and breastfeeding can all delay ovulation, and when ovulation is late, your period is late too. Cycles are often irregular in the first few years after periods start and again in your 40s. Hormonal birth control changes bleeding altogether.',
        'Because of this, Sakhi shows each prediction as a date plus a range (for example "5 Jan, \u00b1 3 days") with a confidence level. The more cycles you log, the tighter and more reliable that range becomes.',
      ] },
      { kind: 'tip', h: 'Getting the most accurate predictions', list: [
        'Log the first day of bleeding every time, not spotting.',
        'Add earlier period dates if you know them (Calendar, then Edit period).',
        'Fill in your health profile in Settings: birth control, PCOS, breastfeeding and age all change how Sakhi reads your cycle.',
        'If you can, log ovulation tests or morning temperature. Confirmed ovulation makes the next period date much more precise.',
      ] },
      { kind: 'warn', h: 'When to see a doctor', list: [
        'Cycles regularly shorter than 21 days or longer than 35 days.',
        'No period for 90 days when you are not pregnant or breastfeeding.',
        'Periods lasting more than 7 days.',
        'Bleeding between periods, after sex, or after menopause.',
        'Periods that suddenly change in length or heaviness.',
      ] },
    ],
    sources: [NHS('conditions/periods/', 'Periods'), NHS('conditions/irregular-periods/', 'Irregular periods'), OWH_CYCLE, CC('articles/10132-normal-menstruation', 'Normal menstruation')],
  },
  {
    id: 'pain-heavy',
    tag: 'Symptoms',
    title: 'Period pain and heavy bleeding: what helps, and when it is more than normal',
    summary: 'Practical relief for cramps, how to tell if your flow is too heavy, and why iron matters.',
    minutes: 6,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'Cramps and heavy days are so common that many women assume they just have to live with them. Some pain and some heavy days are normal. But pain that stops your life, or bleeding that leaves you exhausted, is worth taking seriously, because it is often treatable.',
      ] },
      { h: 'Relief that works', list: [
        'Heat: a hot water bottle wrapped in a cloth on your tummy or back, or a warm bath or shower.',
        'Movement: gentle walking, stretching, yoga, swimming or cycling.',
        'Massage: light circular rubbing of your lower tummy and back.',
        'Painkillers: paracetamol or ibuprofen. Ibuprofen and similar medicines tend to work best when taken as soon as cramps begin, rather than waiting until the pain peaks. Follow the dose on the pack.',
        'Less alcohol and no smoking can also reduce period pain.',
      ] },
      { h: 'Is my flow too heavy?', p: ['You may have heavy periods if you:'], list: [
        'Change a pad every 1 to 2 hours, or need two pads at once.',
        'Bleed through to clothes or bedding, or need to change pads at night.',
        'Pass clots bigger than about 2.5 cm.',
        'Bleed for more than 7 days.',
        'Avoid going out, or feel tired and short of breath, because of your period.',
      ] },
      { h: 'Iron and anaemia', p: [
        'Losing a lot of blood each month can drain your iron and lead to anaemia, which is very common among women in South Asia. Watch for tiredness, breathlessness, a racing heart, headaches and pale skin.',
        'Eat iron-rich foods regularly: dal and other lentils and beans, spinach and other dark green leafy vegetables, meat and dried fruit. Try not to drink a lot of tea, coffee or milk with meals, as they reduce iron absorption. If a doctor prescribes iron tablets, keep them away from children: an overdose can be fatal for a child.',
      ] },
      { h: 'When pain is a sign of something else', p: [
        'Pain that starts days before your period, lasts much longer than the bleeding, gets worse month by month, or comes with pain during sex or when using the toilet can be a sign of endometriosis, adenomyosis or fibroids. These are common, and they are often missed for years. Write down when the pain happens; that pattern is valuable to a doctor.',
      ] },
      { kind: 'warn', h: 'See a doctor, or go to hospital', list: [
        'See a doctor if pain stops your daily activities, if painkillers don\u2019t help, or if your periods become heavier, more painful or irregular.',
        'Go to a hospital urgently for severe pain much worse than usual, very heavy bleeding with dizziness or fainting, or pain with a positive pregnancy test.',
      ] },
      { kind: 'tip', h: 'Use Sakhi to build your record', list: [
        'Log flow each day: light, medium or heavy.',
        'Log cramps, backache and tiredness, even on days without bleeding.',
        'Set your typical flow and pain level in Settings, under Your health profile. Sakhi will add a gentle note in Insights if they suggest a check-up.',
      ] },
    ],
    sources: [NHS('conditions/period-pain/', 'Period pain'), NHS('conditions/heavy-periods/', 'Heavy periods'), NHS('conditions/iron-deficiency-anaemia/', 'Iron deficiency anaemia'),
      CC('diseases/4148-dysmenorrhea', 'Dysmenorrhea'), CDC_HMB, WHO('anaemia', 'Anaemia')],
  },
  {
    id: 'fertile-window',
    tag: 'Fertility',
    title: 'Ovulation and your fertile window: what an app can and cannot tell you',
    summary: 'How long the fertile window lasts, the body signs that confirm ovulation, and why predictions are not birth control.',
    minutes: 5,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'Whether you are trying for a baby or just want to understand your body, knowing when you ovulate is useful. But a date on a calendar is an estimate, not a fact. Here is what the science says.',
      ] },
      { h: 'The fertile window', p: [
        'An egg survives only 12 to 24 hours after ovulation, but sperm can survive 3 to 5 days. So the fertile window is about six days: the five days before ovulation and the day itself. Pregnancy is most likely from sex in the three days before ovulation and on ovulation day.',
        'Ovulation is often said to happen on day 14, but that is only true for some 28-day cycles. The gap between ovulation and the next period ranges from about 7 to 19 days between people, so counting back 14 days can be several days off.',
      ] },
      { h: 'Signs that confirm ovulation', list: [
        'Cervical mucus: just before ovulation, discharge becomes clear, slippery and stretchy, like raw egg white.',
        'Ovulation (LH) tests: urine strips from a pharmacy. A positive result usually means ovulation within about 36 hours. Test from around day 10 until you get a positive.',
        'Morning temperature: your resting temperature rises slightly after ovulation. Take it every morning before getting up, eating or drinking, with a basal thermometer. A rise shows ovulation has already happened, so it is most useful for learning your pattern over several cycles.',
        'Some women feel a one-sided twinge or ache low in the tummy around ovulation.',
      ] },
      { kind: 'tip', h: 'How Sakhi uses these signs', p: [
        'When you log a positive ovulation test or a clear temperature rise, Sakhi marks ovulation as confirmed for that cycle and recalculates your next period from it. Over a few cycles it learns your own luteal length, which makes period predictions more accurate.',
      ] },
      { kind: 'warn', h: 'Not birth control', p: [
        'Sakhi\u2019s fertile dates are estimates based on your past cycles. Please do not use them to avoid pregnancy. The NHS says fertility awareness methods are only about 76% effective with typical use, meaning about 24 in 100 women get pregnant in a year, and they need to be taught by a trained teacher. The NHS does not recommend any app for contraception. If you want to avoid pregnancy, talk to a doctor or family planning clinic about reliable methods.',
      ] },
      { h: 'Special situations', list: [
        'On hormonal birth control (pill, patch, ring, implant, injection or hormonal IUD), you usually do not ovulate, and bleeding on the pill is a withdrawal bleed rather than a true period. Sakhi shows fertile dates as rough guides only.',
        'After giving birth you can get pregnant from about 3 weeks, even before your first period returns and while breastfeeding.',
        'With PCOS, ovulation may be irregular or absent, so calendar predictions are much less reliable. LH tests can also be harder to read.',
        'In perimenopause you can still get pregnant until you have had no period for 12 months.',
      ] },
    ],
    sources: [OWH_CYCLE, CC('articles/23439-ovulation', 'Ovulation'), NHS('conditions/contraception/natural-family-planning/', 'Natural family planning'),
      NHS('common-health-questions/pregnancy/when-will-my-periods-start-again-after-pregnancy/', 'Periods after pregnancy'),
      CC('articles/withdrawal-bleeding', 'Withdrawal bleeding'), NHS('conditions/menopause/symptoms/', 'Menopause symptoms')],
  },
  {
    id: 'pms-pmdd',
    tag: 'Mood',
    title: 'PMS and PMDD: when the week before your period is hard',
    summary: 'What premenstrual symptoms are, how to tell PMS from PMDD, what helps, and how a symptom diary gets you better care.',
    minutes: 6,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'Premenstrual syndrome (PMS) is the name for physical and emotional symptoms in the days before a period. The US Office on Women\u2019s Health says over 90% of women notice some premenstrual symptoms, and women in their 30s are most likely to have PMS.',
        'Symptoms usually begin after ovulation, about 1 to 2 weeks before bleeding, and ease within a few days of the period starting. That timing is the key: the same symptoms at random times of the month point to something else.',
      ] },
      { h: 'Common signs', list: [
        'Mood swings, irritability, anxiety or low mood.',
        'Tiredness or trouble sleeping.',
        'Bloating, sore breasts and headaches.',
        'Spots or greasy hair, and changes in appetite or food cravings.',
      ] },
      { h: 'PMDD is different', p: [
        'Premenstrual dysphoric disorder (PMDD) is a severe form. The NHS describes intense emotional and physical symptoms in the 1 to 2 weeks before a period, strong enough to disrupt work, friendships and relationships. It can bring hopelessness, feeling overwhelmed, losing interest in things you usually enjoy, and in some people thoughts of suicide. Fewer than 5% of women of childbearing age have PMDD, according to the Office on Women\u2019s Health.',
        'PMDD is a real medical condition with effective treatments, not a weakness or something you should push through.',
      ] },
      { h: 'Track it for two or three cycles', kind: 'tip', p: [
        'The NHS suggests keeping a symptom diary for at least 2 cycles and taking it to your doctor. The Office on Women\u2019s Health describes a pattern that points to PMS: symptoms appear in the 5 days before your period for 3 cycles in a row, end within 4 days of bleeding starting, and get in the way of normal life.',
      ], list: [
        'In Sakhi, log your mood and symptoms each day, including the good days.',
        'After two or three cycles, open Reports to see which symptoms cluster before your period.',
        'Use Doctor summary in Reports to bring the pattern to your appointment.',
      ] },
      { h: 'What helps', list: [
        'Regular exercise through the whole month, not just in the bad week.',
        'Smaller, regular meals, and less caffeine, salt and sugar in the 2 weeks before your period.',
        'About 8 hours of sleep, and something calming such as yoga, stretching or breathing exercises.',
        'Painkillers such as paracetamol or ibuprofen for cramps, headaches and sore breasts.',
        'Supplements such as vitamin B6, calcium, vitamin D and magnesium have only limited evidence. Ask a doctor or pharmacist before you take them.',
      ] },
      { h: 'When to see a doctor', list: [
        'Self-care has not helped after a few months.',
        'Symptoms stop you working, studying or looking after yourself, or harm your relationships.',
        'Treatments a doctor may offer include the combined pill, talking therapy such as CBT, and antidepressants for PMDD.',
      ] },
      { h: 'Get help now', kind: 'warn', p: [
        'If you have thoughts of harming yourself or ending your life, get help straight away: contact a local emergency number, go to the nearest hospital, or tell someone you trust today. These feelings can be treated, and you do not have to wait for them to pass.',
      ] },
    ],
    sources: [OWH_PMS, NHS('conditions/premenstrual-syndrome/', 'PMS'), NHS('conditions/pmdd-premenstrual-dysphoric-disorder/', 'PMDD')],
  },
  {
    id: 'pcos',
    tag: 'Conditions',
    title: 'PCOS: the common condition behind many irregular periods',
    summary: 'Signs, why South Asian women are at higher risk, long-term health, what helps, and why predictions are harder with PCOS.',
    minutes: 6,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'Polycystic ovary syndrome (PCOS) is a common hormone condition. Higher-than-usual levels of androgens (hormones such as testosterone) interfere with ovulation, so the ovaries may not release an egg every month. The NHS now also uses the newer name PMOS (polyendocrine metabolic ovarian syndrome).',
        'WHO estimates that 10 to 13% of women of reproductive age have PCOS, and that up to 70% of them have not been diagnosed. It is the most common reason women do not ovulate. The NHS notes the risk is higher for women from an Asian background and for those with a close relative who has it.',
      ] },
      { h: 'Signs', list: [
        'Irregular, infrequent or missing periods, sometimes heavy or painful when they come.',
        'Extra hair on the face, chest or back, or thinning hair on the head.',
        'Acne or oily skin.',
        'Weight gain or finding it hard to lose weight.',
        'Dark, thick patches of skin on the neck or in the armpits.',
        'Difficulty getting pregnant.',
        'Tiredness, low mood or anxiety.',
      ] },
      { p: [
        'Symptoms usually begin around puberty. You do not need to have every sign to have PCOS, and only a doctor can diagnose it, usually with your history, an examination and blood tests.',
      ] },
      { h: 'Why it matters for your long-term health', p: [
        'PCOS is a lifelong condition. The NHS lists higher risks of type 2 diabetes, high blood pressure, heart disease, fatty liver and cancer of the womb lining. WHO adds diabetes and high blood pressure during pregnancy, sleep apnoea, and anxiety or depression. The NHS says regular check-ups can reduce these risks.',
      ] },
      { h: 'What helps', list: [
        'Healthy eating and regular activity. WHO says these help even when they do not lead to weight loss.',
        'The NHS advises losing weight if you are overweight.',
        'Talking therapy if PCOS is affecting your mood.',
        'A doctor can talk you through medical treatments for your main symptoms and, if you want to get pregnant, fertility options.',
      ] },
      { h: 'Tracking PCOS in Sakhi', kind: 'tip', p: [
        'Because ovulation is irregular with PCOS, no app can predict your period or fertile days precisely. If you choose PCOS in setup, Sakhi shows wider date ranges and lower confidence. Logging every period start, plus weight, acne and mood, gives your doctor a clear picture, and Doctor summary in Reports puts it on one page.',
      ] },
      { h: 'See a doctor if', list: [
        'You think you might have PCOS, or your symptoms are affecting your life.',
        'Your periods are often more than 35 days apart.',
        'You have missed 3 periods in a row and are not pregnant.',
      ] },
    ],
    sources: [WHO('polycystic-ovary-syndrome', 'Polycystic ovary syndrome'), NHS('conditions/polyendocrine-metabolic-ovarian-syndrome-pmos/', 'PCOS / PMOS'),
      NHS('conditions/irregular-periods/', 'Irregular periods'), NHS('conditions/stopped-or-missed-periods/', 'Stopped or missed periods')],
  },
  {
    id: 'period-products',
    tag: 'Everyday',
    title: 'Pads, tampons, cups and period underwear: safe use and when to change',
    summary: 'How long each product can be worn, how to clean a cup, and the warning signs of toxic shock syndrome.',
    minutes: 4,
    updated: 'Updated December 2026',
    sections: [
      { p: [
        'There is no single right product. The NHS says pads, tampons, menstrual cups and period underwear are all safe options, including for young people, and that pads may be easiest for a first period. Many people use different products on heavy and light days.',
      ] },
      { h: 'How long to wear each one', list: [
        'Pads, disposable or washable: change every few hours. Pantyliners suit very light days.',
        'Tampons: change at least every 4 to 8 hours, and never wear one for more than 8 hours.',
        'Menstrual cups: can be worn for up to 12 hours. Empty them as the instructions say, usually every 8 to 12 hours.',
      ] },
      { h: 'Keeping a cup clean', list: [
        'Wash your hands before and after handling the cup.',
        'Wash the cup before each use.',
        'At the end of your period, wash it and boil it for 1 to 2 minutes.',
      ] },
      { h: 'Toxic shock syndrome (TSS)', p: [
        'TSS is rare but can be life-threatening. The NHS links it to tampons, menstrual cups, caps or diaphragms, childbirth and wounds. Washing your hands, following the product instructions and not leaving a tampon or cup in longer than recommended lowers the risk. Symptoms come on fast: a high temperature, muscle aches, a rash like sunburn, and feeling as if you have flu.',
      ] },
      { h: 'Emergency', kind: 'warn', p: [
        'If you have a tampon or cup in and suddenly feel very unwell, remove it and get emergency care straight away, especially with confusion, trouble breathing, a rash that does not fade when pressed, or skin that looks pale, grey or blue.',
      ] },
      { h: 'Tip', kind: 'tip', p: [
        'Your flow log in Sakhi helps you plan: if one day of your period is always heaviest, keep extra supplies ready for it.',
      ] },
    ],
    sources: [NHS('conditions/periods/', 'Periods'), NHS('conditions/periods/starting-periods/', 'Starting periods'), OWH_CYCLE, FDA_CUP,
      NHS('conditions/toxic-shock-syndrome/', 'Toxic shock syndrome')],
  },
];
