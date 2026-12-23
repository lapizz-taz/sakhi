import { useEffect, useRef, useState } from 'react';
import { ask, buildContext, ERR_TEXT, REPORT_REASONS, reportAnswer, suggestions, trimHistory, type AiSettings, type ChatMsg, type ReportReason } from '../chat';
import { PrivacyLink, Sheet } from './common';
import { useApp } from './ctx';
import { Icon } from './icons';

/** Ask Sakhi: chat about periods, answered by AI with her own cycle in mind. */
export function Chat() {
  const { data, update, forecast, today, go, toast } = useApp();
  const ai: AiSettings | undefined = data.settings.ai;
  const msgs = data.chat ?? [];
  const [input, setInput] = useState('');
  const [live, setLive] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [showCtx, setShowCtx] = useState(false);
  const [flagged, setFlagged] = useState<number | null>(null);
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
          <li><Icon n="check" size={15} />Your questions are sent to an AI service (Claude by Anthropic or Google Gemini) to get an answer. Sakhi's server passes them on without saving them. The AI company may keep them for a limited time.</li>
          <li><Icon n="check" size={15} />Every answer is personalised: a summary is sent with your question, with your name, age, cycle dates, recent logs and health answers. You can see exactly what it says.</li>
          <li><Icon n="check" size={15} />Your diary notes are never sent. The conversation is saved only on this phone, encrypted.</li>
          <li><Icon n="alert" size={15} />AI can be wrong. It is not a doctor and can't diagnose. Its dates are not birth control.</li>
        </ul>
        <PrivacyLink />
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
        {msgs.map((m, i) => m.role === 'user' ? <div key={i} className="bub user">{m.text}</div> : (
          <div key={i} className="bub-wrap">
            <div className="bub assistant">{m.text}</div>
            {m.reported ? <span className="bub-flag done"><Icon n="check" size={14} />Reported</span>
              : <button className="bub-flag" onClick={() => setFlagged(i)}><Icon n="flag" size={14} />Report</button>}
          </div>
        ))}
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
      {flagged !== null && msgs[flagged] && (
        <ReportSheet answer={msgs[flagged].text} question={msgs[flagged - 1]?.role === 'user' ? msgs[flagged - 1].text : undefined}
          onClose={() => setFlagged(null)}
          onSent={() => { const at = msgs[flagged].at; setMsgs((m) => m.map((x) => (x.at === at && x.role === 'assistant' ? { ...x, reported: true } : x))); setFlagged(null); toast('Report sent. Thank you'); }} />
      )}
      <p className="chat-fine">AI answers can be wrong. Not medical advice or birth control.</p>
    </div>
  );
}

/** Report an AI answer without leaving the app (required by Google Play for AI-generated content). */
function ReportSheet({ answer, question, onClose, onSent }: { answer: string; question?: string; onClose: () => void; onSent: () => void }) {
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [withQ, setWithQ] = useState(false);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const submit = async () => {
    if (!reason) return;
    setBusy(true); setErr('');
    const ok = await reportAnswer({ reason, answer, question: withQ ? question : undefined, details: details.trim() || undefined });
    setBusy(false);
    if (ok) onSent(); else setErr("Couldn't send the report. Check your internet and try again.");
  };
  return (
    <Sheet onClose={onClose} title="Report this answer">
      <p className="small">What is wrong with it?</p>
      <div className="chips mt">
        {REPORT_REASONS.map(([k, l]) => <button key={k} type="button" className={'chip' + (reason === k ? ' on' : '')} aria-pressed={reason === k} onClick={() => setReason(k)}>{l}</button>)}
      </div>
      <textarea className="input mt" rows={3} maxLength={500} placeholder="Anything to add? (optional)" aria-label="Details" value={details} onChange={(e) => setDetails(e.target.value)} />
      {question && <label className="report-q small mt"><input type="checkbox" checked={withQ} onChange={(e) => setWithQ(e.target.checked)} />Include my question</label>}
      <p className="muted tiny mt">The AI's answer is sent to the Sakhi team to review. It may mention your cycle details. Reports are deleted after 90 days.</p>
      {err && <p className="chat-err mt" role="alert"><Icon n="info" size={15} />{err}</p>}
      <div className="row gap mt">
        <button className="btn soft" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={!reason || busy} onClick={submit}>{busy ? 'Sending…' : 'Send report'}</button>
      </div>
    </Sheet>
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
