import { useState } from 'react';
import { ARTICLES, type Article } from '../content/articles';
import { useApp } from './ctx';
import { Icon } from './icons';
import { TopBar } from './Today';
import { AskCard } from './Chat';

/** Blog: short guides bundled with the app, so they open offline and nothing is fetched. */
export function Learn() {
  const { t } = useApp();
  const [open, setOpen] = useState<Article | null>(null);

  if (open) return <ArticleView a={open} onBack={() => { setOpen(null); window.scrollTo(0, 0); }} />;
  return (
    <div className="screen">
      <TopBar title={t('learn')} />
      <p className="muted small learn-intro">{t('learn_sub')}</p>
      <AskCard />
      <div className="learn-list">
        {ARTICLES.map((a) => (
          <button key={a.id} className="glass learn-item" onClick={() => { setOpen(a); window.scrollTo(0, 0); }}>
            <span className="learn-tag">{a.tag}</span>
            <b>{a.title}</b>
            <span className="muted small">{a.summary}</span>
            <span className="learn-meta">{t('read_min', { n: a.minutes })}<Icon n="right" size={16} /></span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ArticleView({ a, onBack }: { a: Article; onBack: () => void }) {
  const { t } = useApp();
  return (
    <article className="screen article">
      <button className="link back-link" onClick={onBack}><Icon n="left" size={18} />{t('learn')}</button>
      <span className="learn-tag">{a.tag}</span>
      <h1>{a.title}</h1>
      <p className="lede">{a.summary}</p>
      <p className="muted tiny">{t('read_min', { n: a.minutes })} · {a.updated}</p>
      {a.sections.map((s, i) => (
        <section key={i} className={s.kind === 'warn' ? 'art-warn' : s.kind === 'tip' ? 'art-tip' : ''}>
          {s.h && <h2>{s.kind === 'warn' && <Icon n="alert" size={18} />}{s.h}</h2>}
          {s.p?.map((x, j) => <p key={j}>{x}</p>)}
          {s.list && <ul>{s.list.map((x, j) => <li key={j}>{x}</li>)}</ul>}
        </section>
      ))}
      <p className="art-note"><Icon n="info" size={14} />{t('not_advice')}</p>
      <h2 className="src-h">{t('sources')}</h2>
      <ol className="sources">
        {a.sources.map((s) => <li key={s.url}>{s.name}<br /><span className="muted tiny">{s.url}</span></li>)}
      </ol>
    </article>
  );
}
