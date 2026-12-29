const RETRYABLE_STATUSES = new Set([502, 503, 504]);

function wait(ms: number, signal?: AbortSignal | null): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = window.setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      window.clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Retries transient gateway/upstream errors (502, 503, 504) and temporary
 * network drops with short backoff while respecting AbortSignal.
 */
export async function fetchWithRetry(
  input: RequestInfo | URL,
  init?: RequestInit,
  delaysMs: readonly number[] = [350, 900, 1800]
): Promise<Response> {
  for (let attempt = 0; attempt <= delaysMs.length; attempt++) {
    try {
      const res = await fetch(input, init);
      if (!RETRYABLE_STATUSES.has(res.status) || attempt === delaysMs.length) {
        return res;
      }
      await wait(delaysMs[attempt], init?.signal);
    } catch (err) {
      if ((err as Error).name === 'AbortError' || attempt === delaysMs.length) {
        throw err;
      }
      await wait(delaysMs[attempt], init?.signal);
    }
  }
  return fetch(input, init);
}
