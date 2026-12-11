'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';

const EXAMPLES = [
  'Which startup programmes are open to Indian founders right now?',
  'What changed in AI this week?',
  'Which deadlines are coming up in the next month?',
  'Which new WhatsApp and Android features are rolling out?',
  'Which cloud credit programmes have paused or closed?',
  'New open-source AI models this week',
];

function Cite({ ids, sources }) {
  return (
    <span className="ml-1 inline-flex flex-wrap gap-0.5 align-super text-[10.5px]">
      {ids.map((n) => {
        const s = sources.find((x) => x.n === n);
        return s ? (
          <a key={n} href={`#src-${n}`} title={s.title} className="rounded bg-green-soft px-1 font-bold text-green hover:bg-green hover:text-white">
            {n}
          </a>
        ) : null;
      })}
    </span>
  );
}

export default function AskClient({ initialQuestion = '', aiAvailable }) {
  const [question, setQuestion] = useState(initialQuestion);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const ran = useRef(false);

  async function ask(q) {
    const text = (q ?? question).trim();
    if (text.length < 3) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: text }) });
      const data = await res.json();
      if (!res.ok) setError(data.error || 'Something went wrong.');
      else setResult(data);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQuestion && !ran.current) {
      ran.current = true;
      ask(initialQuestion);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const a = result?.answer;
  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask();
        }}
        className="card p-3"
      >
        <label htmlFor="q" className="sr-only">Your question</label>
        <textarea
          id="q"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              ask();
            }
          }}
          rows={2}
          maxLength={500}
          placeholder="Ask about news, opportunities, deadlines, tools…"
          className="w-full resize-none !border-0 !ring-0 text-[16px]"
        />
        <div className="flex items-center justify-between gap-2 px-1">
          <span className="text-[12px] text-muted">{aiAvailable ? 'Answers are AI-assisted and cite RocNews sources.' : 'AI synthesis is not configured here: you will get the matching sources.'}</span>
          <button className="btn-primary" disabled={loading || question.trim().length < 3}>
            {loading ? 'Thinking…' : 'Ask'}
          </button>
        </div>
      </form>

      {!result && !loading && !error && (
        <div className="flex flex-wrap gap-2">
          {EXAMPLES.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => {
                setQuestion(q);
                ask(q);
              }}
              className="rounded-full border border-line bg-card px-3 py-1.5 text-left text-[13px] font-medium text-ink-2 hover:border-green/40 hover:text-green"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {loading && (
        <div className="card animate-pulse p-5 text-[14px] text-muted" role="status">
          Searching verified RocNews sources{aiAvailable ? ' and writing a cited answer' : ''}…
        </div>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-soft px-4 py-3 text-[14px] font-medium text-red">{error}</p>}

      {result && (
        <div className="space-y-6">
          {result.mode === 'empty' && (
            <div className="card p-5">
              <h2 className="text-[16px] font-bold">RocNews has no sources on this yet</h2>
              <p className="mt-1 text-[14px] text-muted">We only answer from verified RocNews data, so we will not guess. Try rephrasing, widening the time frame, or search instead.</p>
            </div>
          )}
          {result.aiError && <p className="rounded-lg bg-amber-soft px-4 py-3 text-[13.5px] text-amber">{result.aiError}</p>}
          {a && (
            <div className="card space-y-5 p-5">
              <div>
                <div className="kicker mb-1 flex items-center gap-1.5"><Icon name="sparkles" size={13} /> Answer</div>
                <p className="text-[16px] leading-relaxed">{a.summary}</p>
              </div>
              {a.facts?.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide text-green">Facts from sources</h3>
                  <ul className="space-y-1.5 text-[14.5px] leading-relaxed">
                    {a.facts.map((f, i) => (
                      <li key={i} className="flex gap-2"><Icon name="check" size={15} className="mt-1 shrink-0 text-green" /><span>{f.statement}<Cite ids={f.citations} sources={result.sources} /></span></li>
                    ))}
                  </ul>
                </div>
              )}
              {a.inferences?.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide text-blue">Inferences (not stated outright)</h3>
                  <ul className="list-disc space-y-1.5 pl-5 text-[14.5px] leading-relaxed text-ink-2">
                    {a.inferences.map((f, i) => (
                      <li key={i}>{f.statement}<Cite ids={f.citations} sources={result.sources} /></li>
                    ))}
                  </ul>
                </div>
              )}
              {a.uncertainties?.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide text-amber">Uncertain or unverified</h3>
                  <ul className="list-disc space-y-1 pl-5 text-[14px] text-ink-2">{a.uncertainties.map((u, i) => <li key={i}>{u}</li>)}</ul>
                </div>
              )}
              {a.missing?.length > 0 && (
                <div>
                  <h3 className="mb-1.5 text-[13px] font-bold uppercase tracking-wide text-muted">Not covered by our sources</h3>
                  <ul className="list-disc space-y-1 pl-5 text-[14px] text-muted">{a.missing.map((u, i) => <li key={i}>{u}</li>)}</ul>
                </div>
              )}
              <p className="text-[11.5px] text-muted">Generated by {result.model || 'Claude'} from the sources below. AI can make mistakes — check the cited sources.</p>
            </div>
          )}
          {result.sources?.length > 0 && (
            <div>
              <h2 className="mb-2 text-[15px] font-extrabold">{a ? 'Sources' : 'Matching RocNews sources'}</h2>
              <ol className="card divide-y divide-line">
                {result.sources.map((s) => (
                  <li key={s.n} id={`src-${s.n}`} className="flex gap-3 p-3.5">
                    <span className="w-5 shrink-0 text-[12px] font-bold text-green">{s.n}</span>
                    <div className="min-w-0">
                      <Link href={s.href} className="text-[14.5px] font-semibold hover:text-green">{s.title}</Link>
                      <div className="mt-0.5 text-[12px] text-muted">
                        <span className="capitalize">{s.type}</span> · {s.publisher} · {String(s.date).slice(0, 10)}
                        {s.status ? ` · ${s.status}` : ''}
                        {s.sourceUrl && (
                          <>
                            {' · '}
                            <a href={s.sourceUrl} target="_blank" rel="noopener noreferrer nofollow" className="font-semibold text-green hover:underline">original</a>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
