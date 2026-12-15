import { TRIAL_DAYS } from '@/lib/billing/trial';

/**
 * Where the reader is on the way in: a numbered bar for each step, the
 * current one in black, finished ones ticked. Labels stay short so three fit
 * side by side on a 320 px phone without being cut.
 * @param {{ steps: string[], current: number, label?: string }} props  current counts from 1
 */
export default function FlowSteps({ steps, current, label = 'Steps' }) {
  return (
    <nav aria-label={label} className="mb-7">
      <p className="text-[13px] font-semibold text-muted">
        Step {Math.min(current, steps.length)} of {steps.length}
      </p>
      <ol className="mt-2 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }}>
        {steps.map((name, i) => {
          const n = i + 1;
          const done = n < current;
          const now = n === current;
          return (
            <li key={name} aria-current={now ? 'step' : undefined} className="min-w-0">
              <span className={`block h-1 ${done ? 'bg-green' : now ? 'bg-ink' : 'bg-line'}`} aria-hidden />
              <span
                className={`mt-1.5 flex items-center gap-1 text-[12.5px] font-bold leading-tight ${now ? 'text-ink' : done ? 'text-green' : 'text-muted'}`}
              >
                <span aria-hidden>{done ? '✓' : n}</span>
                <span className="min-w-0 break-words">{name}</span>
                {done && <span className="sr-only">(done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** The three steps every new reader goes through while the paywall is on. */
export const JOIN_STEPS = ['Account', TRIAL_DAYS ? 'Free trial' : 'Payment', 'Set up'];
/** The way in for someone who pays from day one (subscribing again after a subscription ended). */
export const PAY_STEPS = ['Account', 'Payment', 'Set up'];
