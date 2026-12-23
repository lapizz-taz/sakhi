// The cycle strip: a typical 28-day cycle, ovulation around day 14.
{
  const phases = [
    { to: 5, name: 'Menstrual phase', c: 'var(--rose)', text: 'Your period. Hormones are low, and cramps or tiredness are common in the first days.' },
    { to: 12, name: 'Follicular phase', c: 'var(--amber)', text: 'Oestrogen climbs as follicles mature. Energy and mood usually lift.' },
    { to: 15, name: 'Ovulation', c: 'var(--mint)', text: 'An egg is released. The days just before it are the most fertile.' },
    { to: 28, name: 'Luteal phase', c: 'var(--violet)', text: 'Progesterone rises, then falls. PMS can show up in the last days.' },
  ];
  const at = (d) => phases.find((p) => d <= p.to);
  const $ = (id) => document.getElementById(id);
  $('days').innerHTML = Array.from({ length: 28 }, (_, i) => `<i style="--c:${at(i + 1).c}"></i>`).join('');
  const show = () => {
    const d = +$('day').value, p = at(d), left = 29 - d;
    [...$('days').children].forEach((e, i) => e.classList.toggle('on', i + 1 === d));
    $('count').innerHTML = `<b>Day ${d}</b><span>${p.name}</span>`;
    $('about').textContent = p.text;
    $('next').textContent = `Next period in about ${left} day${left === 1 ? '' : 's'}`;
    $('day').setAttribute('aria-valuetext', `Day ${d}, ${p.name}`);
  };
  $('day').addEventListener('input', show);
  show();
}
