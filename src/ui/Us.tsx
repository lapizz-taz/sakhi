import { useCallback, useEffect, useRef, useState } from 'react';
import { Preferences } from '@capacitor/preferences';
import {
  describe, fetchRoom, gdState, merge, namesOf, newId, notifyRoom, other, pickWords, postRoom, setNoteWidget, tttState,
  type Creds, type Payload, type RoomItem, type Side,
} from '../room';
import { Icon } from './icons';

// ---------- Data hook ----------

export interface Room {
  items: RoomItem[];
  state: 'loading' | 'ok' | 'offline' | 'stopped';
  unread: number;
  names: Partial<Record<Side, string>>;
  post: (p: Payload) => Promise<boolean>;
  refresh: () => Promise<void>;
  markSeen: () => void;
}

/**
 * Keeps the couple's room in sync. Polls every few seconds while the room is open (fast),
 * otherwise once a minute so the Today card, notifications and widget stay fresh.
 */
export function useRoom(creds: Creds | null, me: Side, myName: string | undefined, fast: boolean, widget: boolean): Room {
  const [items, setItems] = useState<RoomItem[]>([]);
  const [state, setState] = useState<Room['state']>('loading');
  const [seen, setSeen] = useState(0);
  const last = useRef(0);
  const loaded = useRef(false);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const fastRef = useRef(fast);
  fastRef.current = fast;
  const seenKey = creds ? 'sakhi.room.seen.' + creds.id : '';

  useEffect(() => {
    setItems([]); last.current = 0; loaded.current = false; setState('loading');
    if (seenKey) Preferences.get({ key: seenKey }).then((v) => setSeen(Number(v.value) || 0));
  }, [creds?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = useCallback(async () => {
    if (!creds) return;
    const r = await fetchRoom(creds, last.current);
    if (r === 'stopped' || r === 'offline') { setState(r); return; }
    setState('ok');
    if (!r.length) { loaded.current = true; return; }
    last.current = r[r.length - 1].seq;
    const all = merge(itemsRef.current, r);
    setItems((cur) => merge(cur, r));
    // Only notify about things that arrived after the first load, and not while the room is open.
    if (loaded.current && !fastRef.current) await notifyRoom(r, me, namesOf(all));
    loaded.current = true;
  }, [creds?.id, creds?.key, me]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!creds) return;
    refresh();
    const id = setInterval(() => { if (!document.hidden) refresh(); }, fast ? 4000 : 60000);
    return () => clearInterval(id);
  }, [creds?.id, fast, refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  const names = { ...namesOf(items), ...(myName ? { [me]: myName } : {}) };
  const namesKey = JSON.stringify(names);
  const lastSeq = items.length ? items[items.length - 1].seq : 0;
  useEffect(() => {
    if (!creds) { setNoteWidget(null, me, [], {}).catch(() => {}); return; }
    setNoteWidget(widget ? creds : null, me, items, names).catch(() => {});
  }, [widget, lastSeq, namesKey, creds?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const markSeen = useCallback(() => {
    if (!seenKey || !lastSeq || lastSeq <= seen) return;
    setSeen(lastSeq);
    Preferences.set({ key: seenKey, value: String(lastSeq) });
  }, [seenKey, lastSeq, seen]);

  const post = useCallback(async (p: Payload) => {
    if (!creds) return false;
    const it = await postRoom(creds, me, p, myName);
    if (!it) return false;
    setItems((cur) => merge(cur, [it]));
    return true;
  }, [creds?.id, creds?.key, me, myName]); // eslint-disable-line react-hooks/exhaustive-deps

  const unread = items.filter((x) => x.seq > seen && x.from !== me && x.k !== 'name').length;
  return { items, state, unread, names, post, refresh, markSeen };
}

const nameFor = (names: Partial<Record<Side, string>>, s: Side) => names[s] || (s === 'her' ? 'She' : 'Your partner');
const shortName = (names: Partial<Record<Side, string>>, s: Side) => names[s] || (s === 'her' ? 'Her' : 'Partner');

// ---------- Entry card ----------

export function UsCard({ room, me, onOpen }: { room: Room; me: Side; onOpen: () => void }) {
  const them = other(me);
  const lastThem = [...room.items].reverse().find((x) => x.from === them && x.k !== 'name');
  const sub = room.unread && lastThem ? describe(lastThem, nameFor(room.names, them)) : 'Notes, doodles and games together';
  return (
    <button className="glass ask-card us-card" onClick={onOpen}>
      <span className="chat-badge sm us-badge"><Icon n="heart" size={20} />{room.unread > 0 && <i className="us-dot">{room.unread > 9 ? '9+' : room.unread}</i>}</span>
      <span className="ask-t"><b>{me === 'her' ? 'You and ' + shortName(room.names, 'partner') : 'You and ' + shortName(room.names, 'her')}</b><span className="muted small us-sub">{sub}</span></span>
      <Icon n="right" size={18} />
    </button>
  );
}

// ---------- The room screen ----------

type View = 'notes' | 'games' | 'ttt' | 'gd';

export function UsScreen({ room, me, myName, onBack, onName, widget, onWidget }: {
  room: Room; me: Side; myName?: string; onBack: () => void;
  onName?: (n: string) => void; widget?: boolean; onWidget?: (on: boolean) => void;
}) {
  const [view, setView] = useState<View>('notes');
  const [drawing, setDrawing] = useState(false);
  const them = other(me);
  const themName = shortName(room.names, them);
  useEffect(() => { room.markSeen(); }, [room.items.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const back = () => (view === 'ttt' || view === 'gd' ? setView('games') : onBack());
  const title = view === 'ttt' ? 'Tic-tac-toe' : view === 'gd' ? 'Guess the doodle' : 'You and ' + themName;

  return (
    <div className="chat us">
      <header className="chat-top">
        <button className="icon-btn" onClick={back} aria-label="Back"><Icon n="left" size={20} /></button>
        <div className="chat-title"><b>{title}</b><span>{room.state === 'offline' ? 'Offline. Trying again…' : 'Private to the two of you'}</span></div>
      </header>

      {room.state === 'stopped' ? (
        <div className="card"><h3>Sharing has stopped</h3><p className="small">Notes and games need partner sharing to be on.</p></div>
      ) : me === 'partner' && !myName && onName ? (
        <NamePrompt onName={onName} />
      ) : (
        <>
          {(view === 'notes' || view === 'games') && (
            <div className="seg us-seg" role="tablist">
              <button role="tab" aria-selected={view === 'notes'} className={view === 'notes' ? 'on' : ''} onClick={() => setView('notes')}>Notes</button>
              <button role="tab" aria-selected={view === 'games'} className={view === 'games' ? 'on' : ''} onClick={() => setView('games')}>Games</button>
            </div>
          )}
          {view === 'notes' && <Notes room={room} me={me} onDraw={() => setDrawing(true)} onGame={setView} widget={widget} onWidget={onWidget} />}
          {view === 'games' && <Games room={room} me={me} onOpen={setView} />}
          {view === 'ttt' && <TicTacToe room={room} me={me} />}
          {view === 'gd' && <GuessDoodle room={room} me={me} />}
        </>
      )}
      {drawing && (
        <DrawSheet title={'Draw something for ' + themName} onCancel={() => setDrawing(false)}
          onSend={async (img) => { const ok = await room.post({ k: 'doodle', img }); if (ok) setDrawing(false); return ok; }} />
      )}
    </div>
  );
}

function NamePrompt({ onName }: { onName: (n: string) => void }) {
  const [n, setN] = useState('');
  return (
    <form className="card us-name" onSubmit={(e) => { e.preventDefault(); if (n.trim()) onName(n.trim().slice(0, 24)); }}>
      <h3>What's your name?</h3>
      <p className="small">She'll see it next to your notes and moves.</p>
      <input className="input" value={n} maxLength={24} autoFocus placeholder="Your name" onChange={(e) => setN(e.target.value)} />
      <button className="btn primary mt" disabled={!n.trim()}>Continue</button>
    </form>
  );
}

const time = (iso: string) => {
  const d = new Date(iso);
  const today = new Date().toDateString() === d.toDateString();
  return today ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString([], { day: 'numeric', month: 'short' });
};

function Notes({ room, me, onDraw, onGame, widget, onWidget }: {
  room: Room; me: Side; onDraw: () => void; onGame: (v: View) => void; widget?: boolean; onWidget?: (on: boolean) => void;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const feed = room.items.filter((x) => x.k === 'msg' || x.k === 'doodle' || (x.k === 'ttt' && x.op === 'new') || (x.k === 'gd' && x.op === 'draw'));
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [feed.length]);

  const send = async () => {
    const t = text.trim();
    if (!t || busy) return;
    setBusy(true); setErr('');
    if (await room.post({ k: 'msg', text: t.slice(0, 1000) })) setText('');
    else setErr('Could not send. Check your internet and try again.');
    setBusy(false);
  };

  return (
    <>
      {onWidget && (
        <label className="us-widget"><input type="checkbox" checked={!!widget} onChange={(e) => onWidget(e.target.checked)} />
          <span>Show their latest note on my home screen widget<small>Add the "Sakhi notes" widget from your home screen. The latest note is stored on this phone without encryption so the widget can read it.</small></span></label>
      )}
      <div className="chat-list" aria-live="polite">
        {room.state === 'loading' && <p className="muted small center">Loading…</p>}
        {room.state !== 'loading' && !feed.length && (
          <div className="chat-empty"><p className="muted small">Send a note or a doodle. It shows up on their phone, and on their home screen if they add the widget.</p></div>
        )}
        {feed.map((it) => {
          const mine = it.from === me;
          const who = it.name || (it.from === 'her' ? 'Her' : 'Partner');
          if (it.k === 'msg') return <div key={it.seq} className={'bub ' + (mine ? 'user' : 'assistant')}>{it.text}<small className="bub-t">{time(it.at)}</small></div>;
          if (it.k === 'doodle') return (
            <div key={it.seq} className={'bub doodle ' + (mine ? 'user' : 'assistant')}><img src={it.img} alt={mine ? 'Your doodle' : `Doodle from ${who}`} /><small className="bub-t">{time(it.at)}</small></div>
          );
          const label = it.k === 'ttt' ? `${mine ? 'You' : who} started tic-tac-toe` : `${mine ? 'You' : who} drew something to guess`;
          return <button key={it.seq} className="us-event" onClick={() => onGame(it.k === 'ttt' ? 'ttt' : 'gd')}><Icon n="spark" size={14} />{label}<b>Open</b></button>;
        })}
        {err && <p className="chat-err"><Icon n="info" size={15} />{err}</p>}
        <div ref={end} />
      </div>
      <form className="chat-bar" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <button type="button" className="chat-send soft" onClick={onDraw} aria-label="Draw a doodle"><Icon n="pen" size={18} /></button>
        <textarea rows={1} value={text} maxLength={1000} placeholder="Write a note" aria-label="Your note"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button type="submit" className="chat-send" disabled={!text.trim() || busy} aria-label="Send"><Icon n="send" size={18} /></button>
      </form>
    </>
  );
}

function Games({ room, me, onOpen }: { room: Room; me: Side; onOpen: (v: View) => void }) {
  const t = tttState(room.items);
  const g = gdState(room.items);
  const them = shortName(room.names, other(me));
  const tttSub = !t || t.winner ? 'Start a new game' : t.turn === me ? 'Your turn' : `Waiting for ${them}`;
  const gdSub = !g || g.done ? 'Draw a word, they guess it' : g.drawer === me ? `Waiting for ${them} to guess` : `${them} drew something. Your guess`;
  return (
    <div className="us-games">
      <button className="card us-game" onClick={() => onOpen('ttt')}>
        <span className="us-game-art ttt-art" aria-hidden="true"><i>×</i><i /><i>○</i><i /><i>×</i><i /><i>○</i><i /><i>×</i></span>
        <span className="ask-t"><b>Tic-tac-toe</b><span className="muted small">{tttSub}</span></span>
        <Icon n="right" size={18} />
      </button>
      <button className="card us-game" onClick={() => onOpen('gd')}>
        <span className="us-game-art"><Icon n="pen" size={26} /></span>
        <span className="ask-t"><b>Guess the doodle</b><span className="muted small">{gdSub}</span></span>
        <Icon n="right" size={18} />
      </button>
      <p className="muted tiny center">Take turns from your own phones. Moves appear on the other phone within a few seconds.</p>
    </div>
  );
}

function TicTacToe({ room, me }: { room: Room; me: Side }) {
  const g = tttState(room.items);
  const [busy, setBusy] = useState(false);
  const them = shortName(room.names, other(me));
  const mark = (s: Side | null) => (!s || !g ? '' : s === g.x ? '×' : '○');
  const act = async (p: Payload) => { setBusy(true); await room.post(p); setBusy(false); };
  const status = !g ? 'No game yet' : g.winner === 'draw' ? "It's a draw" : g.winner ? (g.winner === me ? 'You won' : `${them} won`) : g.turn === me ? `Your turn · you are ${mark(me)}` : `Waiting for ${them}…`;
  return (
    <div className="ttt">
      <p className="ttt-status" aria-live="polite">{status}</p>
      <div className="ttt-board" role="grid" aria-label="Board">
        {(g?.board ?? Array(9).fill(null)).map((c, i) => {
          const can = !!g && !g.winner && g.turn === me && !c && !busy;
          return (
            <button key={i} className={'ttt-cell' + (g?.line?.includes(i) ? ' win' : '') + (c ? ' ' + (c === me ? 'me' : 'them') + (c === g?.x ? ' x' : '') : '')}
              disabled={!can} aria-label={`Square ${i + 1}${c ? ', ' + mark(c) : ''}`} onClick={() => g && act({ k: 'ttt', gid: g.gid, op: 'move', cell: i })}>
              {mark(c)}
            </button>
          );
        })}
      </div>
      {(!g || g.winner) && <button className="btn primary mt" disabled={busy} onClick={() => act({ k: 'ttt', gid: newId(), op: 'new' })}>{g ? 'Play again' : 'Start a game'}</button>}
      {g && !g.winner && <p className="muted tiny center mt">Whoever starts plays ×</p>}
    </div>
  );
}

function GuessDoodle({ room, me }: { room: Room; me: Side }) {
  const g = gdState(room.items);
  const them = shortName(room.names, other(me));
  const [words, setWords] = useState<string[] | null>(null);
  const [word, setWord] = useState<string | null>(null);
  const [guess, setGuess] = useState('');
  const [busy, setBusy] = useState(false);

  if (word) {
    return <DrawSheet title={`Draw: ${word}`} hint="No letters or numbers" onCancel={() => setWord(null)}
      onSend={async (img) => { const ok = await room.post({ k: 'gd', gid: newId(), op: 'draw', img, word }); if (ok) { setWord(null); setWords(null); } return ok; }} />;
  }

  const startDraw = (
    words ? (
      <div className="card gd-pick">
        <h3>Pick a word to draw</h3>
        <div className="gd-words">{words.map((w) => <button key={w} className="btn soft" onClick={() => setWord(w)}>{w}</button>)}</div>
        <button className="link mt" onClick={() => setWords(pickWords())}>Other words</button>
      </div>
    ) : <button className="btn primary mt" onClick={() => setWords(pickWords())}><Icon n="pen" size={18} />Draw one for {them}</button>
  );

  if (!g) return <div className="gd"><p className="small">One of you draws a word, the other guesses it. Ready?</p>{startDraw}</div>;

  const wrong = g.guesses.filter((x) => !x.ok);
  if (g.done) {
    const guesser = g.drawer === me ? them : 'You';
    return (
      <div className="gd">
        <img className="gd-img" src={g.img} alt="The doodle" />
        <p className="gd-result">{g.done === 'solved' ? `${guesser} got it in ${g.guesses.length} ${g.guesses.length === 1 ? 'try' : 'tries'}` : `${guesser} gave up`}. It was <b>{g.word}</b>.</p>
        {startDraw}
      </div>
    );
  }
  if (g.drawer === me) {
    return (
      <div className="gd">
        <img className="gd-img" src={g.img} alt={`Your drawing of ${g.word}`} />
        <p className="small center">You drew <b>{g.word}</b>. Waiting for {them} to guess…</p>
        {wrong.length > 0 && <p className="muted small center">Guesses so far: {wrong.map((x) => x.text).join(', ')}</p>}
      </div>
    );
  }
  const send = async () => {
    const t = guess.trim();
    if (!t || busy) return;
    setBusy(true);
    if (await room.post({ k: 'gd', gid: g.gid, op: 'guess', text: t.slice(0, 40) })) setGuess('');
    setBusy(false);
  };
  return (
    <div className="gd">
      <img className="gd-img" src={g.img} alt={`Doodle from ${them}`} />
      {wrong.length > 0 && <p className="muted small center">Not quite: {wrong.map((x) => x.text).join(', ')}</p>}
      <form className="row gap" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <input className="input" value={guess} maxLength={40} placeholder="What is it?" aria-label="Your guess" onChange={(e) => setGuess(e.target.value)} />
        <button className="btn primary" style={{ flex: 'none' }} disabled={!guess.trim() || busy}>Guess</button>
      </form>
      <button className="link mt center-block" disabled={busy} onClick={async () => { setBusy(true); await room.post({ k: 'gd', gid: g.gid, op: 'giveup' }); setBusy(false); }}>Give up and see the answer</button>
    </div>
  );
}

// ---------- Drawing ----------

const COLORS = ['#1d1a24', '#e05a75', '#b77fd6', '#3d7be0', '#3fb48d', '#e9a752'];
type Stroke = { color: string; w: number; pts: [number, number][] };
const SIZE = 512;

function DrawSheet({ title, hint, onCancel, onSend }: { title: string; hint?: string; onCancel: () => void; onSend: (img: string) => Promise<boolean> }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Stroke[]>([]);
  const cur = useRef<Stroke | null>(null);
  const [color, setColor] = useState(COLORS[0]);
  const [thick, setThick] = useState(false);
  const [count, setCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const paint = useCallback(() => {
    const c = cv.current?.getContext('2d');
    if (!c) return;
    c.fillStyle = '#fffdfb'; c.fillRect(0, 0, SIZE, SIZE);
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const s of [...strokes.current, ...(cur.current ? [cur.current] : [])]) {
      c.strokeStyle = s.color; c.fillStyle = s.color; c.lineWidth = s.w;
      if (s.pts.length === 1) { c.beginPath(); c.arc(s.pts[0][0], s.pts[0][1], s.w / 2, 0, Math.PI * 2); c.fill(); continue; }
      c.beginPath(); c.moveTo(s.pts[0][0], s.pts[0][1]);
      for (let i = 1; i < s.pts.length - 1; i++) {
        const mx = (s.pts[i][0] + s.pts[i + 1][0]) / 2, my = (s.pts[i][1] + s.pts[i + 1][1]) / 2;
        c.quadraticCurveTo(s.pts[i][0], s.pts[i][1], mx, my);
      }
      const l = s.pts[s.pts.length - 1]; c.lineTo(l[0], l[1]); c.stroke();
    }
  }, []);
  useEffect(() => { paint(); }, [paint]);

  const pos = (e: React.PointerEvent): [number, number] => {
    const r = cv.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
  };
  const down = (e: React.PointerEvent) => { cv.current!.setPointerCapture(e.pointerId); cur.current = { color, w: thick ? 22 : 9, pts: [pos(e)] }; paint(); };
  const move = (e: React.PointerEvent) => { if (!cur.current) return; cur.current.pts.push(pos(e)); paint(); };
  const up = () => { if (!cur.current) return; strokes.current.push(cur.current); cur.current = null; setCount(strokes.current.length); paint(); };

  const send = async () => {
    setBusy(true); setErr('');
    // A small image keeps notes quick to send and light for the home-screen widget.
    const out = document.createElement('canvas'); out.width = out.height = 320;
    out.getContext('2d')!.drawImage(cv.current!, 0, 0, 320, 320);
    let img = out.toDataURL('image/webp', 0.72);
    if (!img.startsWith('data:image/webp')) img = out.toDataURL('image/jpeg', 0.8);
    if (!(await onSend(img))) setErr('Could not send. Check your internet and try again.');
    setBusy(false);
  };

  return (
    <div className="draw-sheet" role="dialog" aria-label={title}>
      <div className="draw-top">
        <button className="icon-btn" onClick={onCancel} aria-label="Cancel"><Icon n="left" size={20} /></button>
        <div className="chat-title"><b>{title}</b>{hint && <span>{hint}</span>}</div>
      </div>
      <canvas ref={cv} width={SIZE} height={SIZE} className="draw-cv" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      <div className="draw-tools">
        {COLORS.map((c) => <button key={c} className={'swatch' + (c === color ? ' on' : '')} style={{ background: c }} onClick={() => setColor(c)} aria-label={'Colour ' + c} aria-pressed={c === color} />)}
        <button className={'draw-size' + (thick ? ' on' : '')} onClick={() => setThick(!thick)} aria-label={thick ? 'Thin pen' : 'Thick pen'}><i style={{ width: thick ? 14 : 7, height: thick ? 14 : 7 }} /></button>
      </div>
      <div className="row gap">
        <button className="btn soft" disabled={!count} onClick={() => { strokes.current.pop(); setCount(strokes.current.length); paint(); }}><Icon n="back" size={16} />Undo</button>
        <button className="btn soft" disabled={!count} onClick={() => { strokes.current = []; setCount(0); paint(); }}><Icon n="trash" size={16} />Clear</button>
      </div>
      {err && <p className="chat-err mt"><Icon n="info" size={15} />{err}</p>}
      <button className="btn primary mt" disabled={!count || busy} onClick={send}><Icon n="send" size={18} />{busy ? 'Sending…' : 'Send'}</button>
    </div>
  );
}
