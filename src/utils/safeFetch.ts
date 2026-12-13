export interface SafeFetchOptions extends RequestInit {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export interface SafeFetchResult<T = any> {
  ok: boolean;
  status: number;
  data: T | null;
  error?: string;
  aborted?: boolean;
}

const TRANSIENT_HTTP_STATUS = new Set([408, 425, 429, 502, 503, 504]);

function waitWithAbort(ms: number, signal?: AbortSignal | null): Promise<void> {
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      if (signal) signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      resolve();
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function safeFetchJson<T = any>(
  url: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResult<T>> {
  const {
    timeoutMs = 15000,
    retries = 1,
    retryDelayMs = 350,
    signal: callerSignal,
    ...fetchInit
  } = options;

  const maxAttempts = Math.max(1, retries + 1);
  let lastError = 'Request could not be completed. Please try again.';
  let lastStatus = 0;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (callerSignal?.aborted) {
      return { ok: false, status: 0, data: null, aborted: true };
    }

    const controller = new AbortController();
    let timedOut = false;

    const onCallerAbort = () => {
      try {
        controller.abort();
      } catch {
        // Ignore
      }
    };

    if (callerSignal) {
      callerSignal.addEventListener('abort', onCallerAbort, { once: true });
    }

    const timeoutHandle = setTimeout(() => {
      timedOut = true;
      try {
        controller.abort();
      } catch {
        // Ignore
      }
    }, timeoutMs);

    try {
      const response = await fetch(url, {
        ...fetchInit,
        signal: controller.signal,
      });

      clearTimeout(timeoutHandle);
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }

      lastStatus = response.status;
      const rawText = await response.text().catch(() => '');

      let parsed: T | null = null;
      if (rawText && rawText.trim().length > 0) {
        try {
          parsed = JSON.parse(rawText) as T;
        } catch {
          parsed = null;
        }
      }

      if (response.ok) {
        return {
          ok: true,
          status: response.status,
          data: parsed,
        };
      }

      const serverMsg =
        parsed && typeof (parsed as any).error === 'string'
          ? (parsed as any).error
          : `Server responded with status ${response.status}.`;
      lastError = serverMsg;

      if (
        TRANSIENT_HTTP_STATUS.has(response.status) &&
        attempt + 1 < maxAttempts
      ) {
        const jitter = Math.floor(Math.random() * 180);
        await waitWithAbort(
          retryDelayMs * (attempt + 1) + jitter,
          callerSignal
        );
        continue;
      }

      return {
        ok: false,
        status: response.status,
        data: parsed,
        error: serverMsg,
      };
    } catch (err: any) {
      clearTimeout(timeoutHandle);
      if (callerSignal) {
        callerSignal.removeEventListener('abort', onCallerAbort);
      }

      if (callerSignal?.aborted) {
        return { ok: false, status: 0, data: null, aborted: true };
      }

      lastError = timedOut
        ? 'The request took longer than expected. Please try again.'
        : err?.message || 'Connection issue. Please try again.';

      if (attempt + 1 < maxAttempts) {
        const jitter = Math.floor(Math.random() * 180);
        await waitWithAbort(
          retryDelayMs * (attempt + 1) + jitter,
          callerSignal
        );
        continue;
      }
    }
  }

  return {
    ok: false,
    status: lastStatus,
    data: null,
    error: lastError,
  };
}
