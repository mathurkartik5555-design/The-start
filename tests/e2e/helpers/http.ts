export interface HttpResponse<T = unknown> {
  status: number;
  ok: boolean;
  headers: Headers;
  text: string;
  json: T | null;
}

function buildUrl(baseUrl: string, routePath: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const cleanPath = routePath.startsWith('/') ? routePath : `/${routePath}`;
  return `${cleanBase}${cleanPath}`;
}

export async function httpGet<T = unknown>(
  baseUrl: string,
  routePath: string,
  timeoutMs: number = 60_000
): Promise<HttpResponse<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(buildUrl(baseUrl, routePath), {
      method: 'GET',
      headers: { Accept: 'application/json, text/html;q=0.9, */*;q=0.8' },
      signal: controller.signal,
    });
    const text = await res.text();
    let json: T | null = null;
    try {
      json = JSON.parse(text) as T;
    } catch {
      json = null;
    }
    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      text,
      json,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function httpPost<T = unknown>(
  baseUrl: string,
  routePath: string,
  body: unknown,
  timeoutMs: number = 90_000
): Promise<HttpResponse<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const rawBody = typeof body === 'string' ? body : JSON.stringify(body);
  try {
    const res = await fetch(buildUrl(baseUrl, routePath), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: rawBody,
      signal: controller.signal,
    });
    const text = await res.text();
    let json: T | null = null;
    try {
      json = JSON.parse(text) as T;
    } catch {
      json = null;
    }
    return {
      status: res.status,
      ok: res.ok,
      headers: res.headers,
      text,
      json,
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkServerReady(baseUrl: string, timeoutMs: number = 5_000): Promise<{
  reachable: boolean;
  status: number;
  error?: string;
}> {
  try {
    const res = await httpGet(baseUrl, '/', timeoutMs);
    return {
      reachable: res.status === 200,
      status: res.status,
    };
  } catch (err) {
    return {
      reachable: false,
      status: 0,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
