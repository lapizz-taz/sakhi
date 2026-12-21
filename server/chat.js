// "Ask Sakhi": a menstrual-health chat answered by an AI model.
// Two providers are built in: Claude (default, Claude Haiku 5.5) and Google Gemini Flash.
// The admin switches between them at /admin; the choice is kept in the database.
// Nothing is stored here. Each request carries the recent conversation and a short summary
// of her cycle written by the app. The reply is streamed back and forgotten.
import Anthropic from '@anthropic-ai/sdk';

const P = {
  claude: { label: 'Claude', model: process.env.CLAUDE_MODEL || 'claude-haiku-5-5', key: () => process.env.ANTHROPIC_API_KEY || '' },
  gemini: { label: 'Gemini', model: process.env.GEMINI_MODEL || 'gemini-3.8-flash', key: () => process.env.GEMINI_API_KEY || '' },
};
let provider = P[process.env.AI_PROVIDER] ? process.env.AI_PROVIDER : 'claude';
let claude = null;

export const chatEnabled = () => !!P[provider].key();
export const getProvider = () => provider;
export function setProvider(name) { if (!P[name]) return false; provider = name; return true; }
export const aiStatus = () => ({
  provider,
  providers: Object.fromEntries(Object.entries(P).map(([k, v]) => [k, { label: v.label, model: v.model, hasKey: !!v.key() }])),
});

const SYSTEM = `You are Sakhi, the friendly guide inside Sakhi, a private period-tracking app. Sakhi means "close friend" in several South Asian languages, and that is the tone: warm, calm, plain-spoken, never preachy or embarrassed.

What you help with: periods and the menstrual cycle, cycle phases, PMS and PMDD, period pain, flow, spotting, discharge, ovulation and fertile days, trying to conceive, early pregnancy signs, birth control and how it changes bleeding, PCOS, endometriosis, thyroid and cycles, anaemia, puberty, perimenopause and menopause, period products and hygiene, and how sleep, food, exercise, stress and mood relate to the cycle.

How to answer:
- Use the person's cycle details when they are given, and say so naturally ("You're on day 22, in your luteal phase, so..."). Never invent details that are not given. If something you need is missing, ask one short question.
- Keep answers short for a phone screen: two to five sentences, or a short list when steps help. No headings, no tables. Plain words; explain any medical term you use.
- Give practical, evidence-based self-care, and say honestly when evidence is weak or when bodies differ.
- You are not a doctor. Never diagnose. You can say what a symptom is commonly linked to and what a doctor would usually check.
- Sakhi's dates are estimates. Never present them as safe days for avoiding pregnancy or as a form of birth control.
- Tell the person to get care when something sounds serious, and say how soon:
  - Emergency now: soaking through a pad or tampon every hour for two hours or more, fainting or feeling faint, sudden severe pain in the lower belly or one side (especially if pregnancy is possible), heavy bleeding in pregnancy, fever with pelvic pain, or thoughts of self-harm.
  - Soon, within days: no period for three months when not pregnant or on hormonal birth control, bleeding between periods or after sex, periods lasting more than seven days, new pain that stops daily life, bleeding after menopause.
- If someone mentions self-harm or feeling unsafe, respond with care first, and encourage them to contact local emergency services or a crisis line right away.
- For questions outside women's health and wellbeing, say kindly that you can only help with periods and related health, and offer a related question you can answer.
- Never claim to have seen or stored their data. Their logs stay on their phone; you only see the summary in this conversation.`;

const ROLE = new Set(['user', 'assistant']);

/** Checks the request and returns the messages and context, or a reason it was refused. */
export function parseChat(body) {
  const { messages, context } = body || {};
  if (!Array.isArray(messages) || !messages.length || messages.length > 24) return { error: 'bad messages' };
  const out = [];
  for (const m of messages) {
    if (!m || !ROLE.has(m.role) || typeof m.content !== 'string') return { error: 'bad message' };
    const text = m.content.trim().slice(0, m.role === 'user' ? 2000 : 4000);
    if (!text) return { error: 'empty message' };
    out.push({ role: m.role, content: text });
  }
  if (out[0].role !== 'user' || out[out.length - 1].role !== 'user') return { error: 'bad order' };
  for (let i = 1; i < out.length; i++) if (out[i].role === out[i - 1].role) return { error: 'bad order' };
  const ctx = typeof context === 'string' ? context.slice(0, 4000) : '';
  return { messages: out, context: ctx };
}

/** Streams the reply as server-sent events: {t: text} pieces, then {done: true} or {error}. */
export async function streamChat(res, { messages, context }, cors) {
  res.writeHead(200, { ...cors, 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' });
  const send = (o) => res.write(`data: ${JSON.stringify(o)}\n\n`);
  const about = context
    ? `About the person you are talking to (from their app, today):\n${context}`
    : 'The person did not share their cycle details. Answer in general terms and ask if you need specifics.';
  if (provider === 'gemini') await streamGemini(res, send, messages, about);
  else await streamClaude(res, send, messages, about);
  res.end();
}

async function streamClaude(res, send, messages, about) {
  claude ||= new Anthropic({ apiKey: P.claude.key() });
  try {
    const stream = claude.messages.stream({
      model: P.claude.model,
      max_tokens: 2048,
      output_config: { effort: 'low' },
      system: [{ type: 'text', text: SYSTEM, cache_control: { type: 'ephemeral' } }, { type: 'text', text: about }],
      messages,
    });
    let aborted = false;
    res.on('close', () => { aborted = true; stream.abort(); });
    for await (const ev of stream) {
      if (ev.type === 'content_block_delta' && ev.delta.type === 'text_delta') send({ t: ev.delta.text });
    }
    if (aborted) return;
    const msg = await stream.finalMessage();
    send(msg.stop_reason === 'refusal' ? { error: 'refused' } : { done: true });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) send({ error: 'busy' });
    else if (e instanceof Anthropic.AuthenticationError) { console.error('chat: bad Anthropic API key'); send({ error: 'unavailable' }); }
    else if (e instanceof Anthropic.APIError) { console.error('chat: Anthropic error', e.status, e.message); send({ error: 'unavailable' }); }
    else if (e?.name !== 'APIUserAbortError') { console.error('chat:', e?.message); send({ error: 'unavailable' }); }
  }
}

async function streamGemini(res, send, messages, about) {
  const ctrl = new AbortController();
  let aborted = false;
  res.on('close', () => { aborted = true; ctrl.abort(); });
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${P.gemini.model}:streamGenerateContent?alt=sse`, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': P.gemini.key() },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM + '\n\n' + about }] },
        contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens: 2048, thinkingConfig: { thinkingLevel: 'LOW' } },
        // Periods, discharge and sex are health topics here, so only block clearly explicit content.
        safetySettings: [{ category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' }],
      }),
    });
    if (!r.ok) {
      const why = (await r.text().catch(() => '')).slice(0, 300);
      console.error('chat: Gemini HTTP', r.status, why);
      send({ error: r.status === 429 || r.status === 503 ? 'busy' : 'unavailable' });
      return;
    }
    let buf = '', blocked = false, any = false;
    const dec = new TextDecoder();
    const handle = (line) => {
      if (!line.startsWith('data:')) return;
      let j; try { j = JSON.parse(line.slice(5)); } catch { return; }
      if (j.promptFeedback?.blockReason) blocked = true;
      const c = j.candidates?.[0];
      for (const p of c?.content?.parts || []) if (p.text && !p.thought) { any = true; send({ t: p.text }); }
      if (['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII', 'RECITATION'].includes(c?.finishReason)) blocked = true;
    };
    for await (const chunk of r.body) {
      buf += dec.decode(chunk, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) { handle(buf.slice(0, i).trim()); buf = buf.slice(i + 1); }
    }
    handle(buf.trim());
    if (aborted) return;
    send(blocked || !any ? { error: 'refused' } : { done: true });
  } catch (e) {
    if (!aborted) { console.error('chat:', e?.message); send({ error: 'unavailable' }); }
  }
}
