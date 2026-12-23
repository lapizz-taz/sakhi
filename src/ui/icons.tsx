/** Hand-drawn 24px line icons (stroke = currentColor). */
const P: Record<string, string> = {
  drop: 'M12 3.5c0 0-6 6.6-6 10.6a6 6 0 0 0 12 0c0-4-6-10.6-6-10.6z',
  egg: 'M12 4c3.3 0 6 4.4 6 8.4A6 6 0 0 1 6 12.4C6 8.4 8.7 4 12 4z M12 11.2a2 2 0 1 0 0 4a2 2 0 1 0 0-4',
  sprout: 'M12 20v-8 M12 12c0-4 3-6 7-6c0 4-3 6-7 6z M12 14c0-3-2.5-5-6-5c0 3 2.5 5 6 5z',
  ring: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 3v3',
  calendar: 'M5 6h14v13H5z M5 10h14 M9 3.5v4 M15 3.5v4',
  chart: 'M5 19V9 M10 19V5 M15 19v-7 M20 19H4',
  gear: 'M12 9a3 3 0 1 0 0 6a3 3 0 1 0 0-6 M12 3v2.5 M12 18.5V21 M3 12h2.5 M18.5 12H21 M5.6 5.6l1.8 1.8 M16.6 16.6l1.8 1.8 M5.6 18.4l1.8-1.8 M16.6 7.4l1.8-1.8',
  lock: 'M6 11h12v9H6z M8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  plus: 'M12 5v14 M5 12h14',
  pen: 'M4 20h4L19 9l-4-4L4 16z M13.5 6.5l4 4',
  left: 'M15 5l-7 7l7 7',
  right: 'M9 5l7 7l-7 7',
  check: 'M5 12.5l4.5 4.5L19 7',
  temp: 'M10 14.5V5a2 2 0 0 1 4 0v9.5a4 4 0 1 1-4 0z M12 9v8',
  moon: 'M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z',
  bolt: 'M13 3L5 13.5h6L10 21l8-10.5h-6z',
  heart: 'M12 19.5s-7-4.3-7-9.3A4 4 0 0 1 12 8a4 4 0 0 1 7 2.2c0 5-7 9.3-7 9.3z',
  flask: 'M9.5 3.5h5 M10.5 3.5v6L5.5 18a1.8 1.8 0 0 0 1.6 2.5h9.8a1.8 1.8 0 0 0 1.6-2.5l-5-8.5v-6 M8 15h8',
  pill: 'M8.3 15.7l7.4-7.4a3.5 3.5 0 0 1 5 5l-7.4 7.4a3.5 3.5 0 0 1-5-5z M3.3 10.7l7.4-7.4 M12 12l3.5 3.5',
  note: 'M6 4h9l3 3v13H6z M9 10h6 M9 14h6',
  face: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17 M8.5 14.5c1.8 2 5.2 2 7 0 M9 10h.01 M15 10h.01',
  spark: 'M12 4v4 M12 16v4 M4 12h4 M16 12h4 M6.5 6.5l2.5 2.5 M15 15l2.5 2.5 M6.5 17.5L9 15 M15 9l2.5-2.5',
  wave: 'M3 12c2-3 4-3 6 0s4 3 6 0s4-3 6 0',
  key: 'M8 11a4 4 0 1 0 0 0.01 M11.5 12.5L20 12.5 M17 12.5v3 M20 12.5v2',
  trash: 'M5 7h14 M9 7V4.5h6V7 M7 7l1 13h8l1-13',
  shield: 'M12 3.5l7 3v5.5c0 4.2-3 7.6-7 8.5c-4-0.9-7-4.3-7-8.5V6.5z M9 12l2 2l4-4',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17 M12 11v5 M12 8h.01',
  alert: 'M12 4L3 19.5h18z M12 10v4.5 M12 17h.01',
  user: 'M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8 M4.5 20.5c1.2-3.6 4.2-5.5 7.5-5.5s6.3 1.9 7.5 5.5',
  menu: 'M5 7h14 M5 12h14 M9 17h10',
  back: 'M9 7L4 12l5 5 M4 12h11a5 5 0 0 1 0 10',
  arrow: 'M7 17L17 7 M9 7h8v8',
  body: 'M12 3.5a2 2 0 1 0 0 4a2 2 0 1 0 0-4 M5 9.5l7 1.5l7-1.5 M12 11v4 M9 21l3-6l3 6',
  glass: 'M6 4h12l-1.5 16h-9z M6.5 9h11',
  bell: 'M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z M10 20.5a2 2 0 0 0 4 0',
  book: 'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5z M13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z',
  finger: 'M8 19.5c1-2 1.5-4.5 1.5-7.5a2.5 2.5 0 0 1 5 0c0 2-.2 3.8-.7 5.5 M5.5 16.5c.6-1.3 1-2.8 1-4.5a5.5 5.5 0 0 1 11 0c0 3-.5 5.7-1.5 8 M12 12c0 3.2-.7 6-2 8.5',
  chat: 'M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5H10l-4.5 3.5V17.5H5A1.5 1.5 0 0 1 3.5 16V7A1.5 1.5 0 0 1 5 5.5z M8 10h8 M8 13h5',
  flag: 'M6 21V4 M6 4.5h11.5l-2.5 4l2.5 4H6',
  send: 'M4.5 12L20 4.5L16 20l-4-6.5z M12 13.5L20 4.5',
  grid: 'M4.5 4.5h6v6h-6z M13.5 4.5h6v6h-6z M4.5 13.5h6v6h-6z M13.5 13.5h6v6h-6z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
};

export type IconName = keyof typeof P;

export function Icon({ n, size = 20, sw = 1.8, className }: { n: IconName; size?: number; sw?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={'ic ' + (className ?? '')}>
      <path d={P[n]} />
    </svg>
  );
}
