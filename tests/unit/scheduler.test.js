import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startScheduler } from '../../lib/jobs/scheduler.js';

describe('built-in scheduler', () => {
  let handle;
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    handle?.stop();
    handle = null;
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it('runs the due-jobs check after a short delay, then every interval', async () => {
    const run = vi.fn().mockResolvedValue([]);
    handle = startScheduler({ everyMs: 60_000, firstMs: 10_000, run });
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith({ trigger: 'scheduler' });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('never starts a check while the previous one is still running', async () => {
    let finish;
    const run = vi.fn(() => new Promise((resolve) => (finish = resolve)));
    handle = startScheduler({ everyMs: 1_000, firstMs: 0, run });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(run).toHaveBeenCalledTimes(1);
    finish([]);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('keeps going after a failed check', async () => {
    const run = vi.fn().mockRejectedValueOnce(new Error('db down')).mockResolvedValue([]);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    handle = startScheduler({ everyMs: 1_000, firstMs: 0, run });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('starts only once per server, and stop() ends it', async () => {
    const run = vi.fn().mockResolvedValue([]);
    handle = startScheduler({ everyMs: 1_000, firstMs: 0, run });
    expect(startScheduler({ run: vi.fn() })).toBe(handle);
    handle.stop();
    await vi.advanceTimersByTimeAsync(5_000);
    expect(run).not.toHaveBeenCalled();
  });

  it('does not run on Vercel, where functions sleep between requests', () => {
    vi.stubEnv('VERCEL', '1');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const run = vi.fn();
    expect(startScheduler({ run })).toBeNull();
  });
});
