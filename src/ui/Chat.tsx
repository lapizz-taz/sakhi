import { useEffect, useRef, useState } from 'react';
import { ask, buildContext, ERR_TEXT, suggestions, trimHistory, type AiSettings, type ChatMsg } from '../chat';
import { useApp } from './ctx';
import { Icon } from './icons';

/** Ask Sakhi: chat about periods, answered by AI with her own cycle in mind. */
export function Chat() {
  const { data, update, forecast, today, go } = useApp();
  const ai: AiSettings | undefined = data.settings.ai;
  const msgs = data.chat ?? [];
  const [input, setInput] = useState('');
  const [live, setLive] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [showCtx, setShowCtx] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const context = buildContext(data, forecast, today);

  const setAi = (patch: Partial<AiSettings>) =>
    update((d) => ({ ...d, settings: { ...d.settings, ai: { consent: true, shareCycle: true, ...d.settings.ai, ...patch } } }));
  const setMsgs = (fn: (m: ChatMsg[]) => ChatMsg[]) => update((d) => ({ ...d, chat: trimHistory(fn(d.chat ?? [])) }));

  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [msgs.length, live]);
  useEffect(() => () => abort.current?.abort(), []);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || live !== null) return;
    setErr(''); setInput('');
    const history = [...msgs, { role: 'user' as const, text: q, at: new Date().toISOString() }];
    setMsgs(() => history);
    abort.current = new AbortController();
    let reply = '';
    setLive('');
    const e = await ask(history, context, (t) => { reply += t; setLive(reply); }, abort.current.signal);
    setLive(null);
    if (reply.trim() && e !== 'refused') setMsgs((m) => [...m, { role: 'assistant', text: reply.trim(), at: new Date().toISOString() }]);
    if (e) {
      setErr(ERR_TEXT[e]);
      // Drop an unanswered question so the next one starts cleanly; keep it in the box to resend.
      if (!reply.trim() || e === 'refused') { setMsgs((m) => (m[m.length - 1]?.role === 'user' ? m.slice(0, -1) : m)); setInput(q); }
    }
  };

  const header = (
    <header className="chat-top">
      <button className="icon-btn" onClick={() => go('today')} aria-label="Back"><Icon n="left" size={20} /></button>
      <div className="chat-title"><b>Ask Sakhi</b><span>Answers about periods and your cycle</span></div>
      {ai?.consent && msgs.length > 0 && (
        <button className="icon-btn" aria-label="Clear chat" onClick={() => { if (confirm('Delete this conversation from your phone?')) setMsgs(() => []); }}>
          <Icon n="trash" size={18} /></button>
      )}
    </header>
  );

  if (!ai?.consent) return (
    <div className="chat">
      {header}
      <div className="chat-consent glass">
        <span className="chat-badge"><Icon n="chat" size={26} /></span>
        <h2>Ask anything about your period</h2>
        <p>Sakhi's AI answers questions about periods, PMS, pain, fertility, birth control and more, with your own cycle in mind.</p>
        <ul className="chat-points">
          <li><Icon n="check" size={15} />Your questions are sent to an AI service (Claude by Anthropic or Google Gemini) to get an answer. Sakhi's server passes them on and keeps nothing.</li>
          <li><Icon n="check" size={15} />Every answer is personalised: a short summary of your cycle is sent with your question. You can see exactly what it says.</li>
          <li><Icon n="check" size={15} />Your notes are never sent. The conversation is saved only on this phone, encrypted.</li>
          <li><Icon n="alert" size={15} />AI can be wrong. It is not a doctor and can't diagnose. Its dates are not birth control.</li>
        </ul>
        <button className="btn primary" onClick={() => setAi({ consent: true })}>Start chatting</button>
      </div>
    </div>
  );

  return (
    <div className="chat">
      {header}
      <div className="chat-ctx">
        <button className="link" onClick={() => setShowCtx(!showCtx)} aria-expanded={showCtx}>
          <Icon n="shield" size={14} />{showCtx ? 'Hide what Sakhi knows' : 'Personalised for your cycle · see details'}
        </button>
      </div>
      {showCtx && <pre className="chat-ctx-text">{context}</pre>}

      <div className="chat-list" aria-live="polite">
        {msgs.length === 0 && live === null && (
          <div className="chat-empty">
            <p className="muted small">Try asking</p>
            {suggestions(forecast, data).map((s) => <button key={s} className="chat-sug" onClick={() => send(s)}>{s}</button>)}
          </div>
        )}
        {msgs.map((m, i) => <div key={i} className={'bub ' + m.role}>{m.text}</div>)}
        {live !== null && <div className="bub assistant">{live || <span className="dots3"><i /><i /><i /></span>}</div>}
        {err && <p className="chat-err"><Icon n="info" size={15} />{err}</p>}
        <div ref={end} />
      </div>

      <form className="chat-bar" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <textarea rows={1} value={input} maxLength={2000} placeholder="Ask about your period" aria-label="Your question"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }} />
        <button type="submit" className="chat-send" disabled={!input.trim() || live !== null} aria-label="Send"><Icon n="send" size={18} /></button>
      </form>
      <p className="chat-fine">AI answers can be wrong. Not medical advice or birth control.</p>
    </div>
  );
}

/** Entry card for the Today and Read screens. */
export function AskCard() {
  const { go } = useApp();
  return (
    <button className="glass ask-card" onClick={() => go('chat')}>
      <span className="chat-badge sm"><Icon n="chat" size={20} /></span>
      <span className="ask-t"><b>Ask Sakhi</b><span className="muted small">Questions about your period, answered for your cycle</span></span>
      <Icon n="right" size={18} />
    </button>
  );
}
