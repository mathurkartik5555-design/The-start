import { ChildProcess, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { BrowserPageHandle, NetworkRecord } from '../types';

const DEFAULT_BROWSER_CANDIDATES = [
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
];

export function findBrowserExecutable(overridePath?: string): string | null {
  const candidates = [
    overridePath,
    process.env.E2E_BROWSER_PATH,
    ...DEFAULT_BROWSER_CANDIDATES,
  ].filter((p): p is string => Boolean(p && p.trim()));

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

interface PendingRpc {
  resolve: (value: Record<string, unknown>) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

class CdpConnection {
  private ws: WebSocket;
  private nextId = 1;
  private pending = new Map<number, PendingRpc>();
  private eventListeners = new Map<string, Array<(params: Record<string, unknown>) => void>>();
  private closed = false;

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener('message', (event) => {
      try {
        const raw = typeof event.data === 'string' ? event.data : String(event.data);
        const msg = JSON.parse(raw) as {
          id?: number;
          method?: string;
          params?: Record<string, unknown>;
          result?: Record<string, unknown>;
          error?: { message?: string; code?: number };
        };
        if (typeof msg.id === 'number') {
          const entry = this.pending.get(msg.id);
          if (entry) {
            this.pending.delete(msg.id);
            clearTimeout(entry.timer);
            if (msg.error) {
              entry.reject(new Error(`CDP error (${msg.error.code ?? 'unknown'}): ${msg.error.message ?? 'Unknown'}`));
            } else {
              entry.resolve(msg.result ?? {});
            }
          }
        } else if (msg.method) {
          const listeners = this.eventListeners.get(msg.method);
          if (listeners) {
            const params = msg.params ?? {};
            for (const fn of listeners) {
              fn(params);
            }
          }
        }
      } catch {
        // Ignore malformed frame
      }
    });

    ws.addEventListener('close', () => {
      this.closed = true;
      for (const [, entry] of this.pending) {
        clearTimeout(entry.timer);
        entry.reject(new Error('CDP WebSocket closed'));
      }
      this.pending.clear();
    });
  }

  static connect(wsUrl: string, timeoutMs: number = 10_000): Promise<CdpConnection> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(wsUrl);
      const timer = setTimeout(() => {
        try {
          ws.close();
        } catch {
          // ignore
        }
        reject(new Error(`Timed out connecting to CDP WebSocket: ${wsUrl}`));
      }, timeoutMs);

      ws.addEventListener('open', () => {
        clearTimeout(timer);
        resolve(new CdpConnection(ws));
      });
      ws.addEventListener('error', () => {
        clearTimeout(timer);
        reject(new Error(`Failed to open CDP WebSocket: ${wsUrl}`));
      });
    });
  }

  on(method: string, handler: (params: Record<string, unknown>) => void): void {
    const existing = this.eventListeners.get(method) ?? [];
    existing.push(handler);
    this.eventListeners.set(method, existing);
  }

  call(
    method: string,
    params: Record<string, unknown> = {},
    timeoutMs: number = 20_000
  ): Promise<Record<string, unknown>> {
    if (this.closed) {
      return Promise.reject(new Error(`Cannot send CDP ${method}: connection closed`));
    }
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP call timed out after ${timeoutMs}ms: ${method}`));
      }, timeoutMs);
      this.pending.set(id, { resolve, reject, timer });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close(): void {
    if (!this.closed) {
      this.closed = true;
      try {
        this.ws.close();
      } catch {
        // ignore
      }
    }
  }
}

class CdpPage implements BrowserPageHandle {
  private consoleErrors: string[] = [];
  private pageErrors: string[] = [];
  private networkMap = new Map<string, NetworkRecord>();

  constructor(
    private readonly port: number,
    private readonly targetId: string,
    private readonly conn: CdpConnection,
    private readonly browserConn: CdpConnection
  ) {
    this.conn.on('Runtime.consoleAPICalled', (params) => {
      if (params.type === 'error') {
        const args = Array.isArray(params.args) ? params.args : [];
        const text = args
          .map((a) => {
            const rec = a as Record<string, unknown>;
            return String(rec.value ?? rec.description ?? '');
          })
          .join(' ')
          .trim();
        this.consoleErrors.push(text || 'console.error');
      }
    });

    this.conn.on('Runtime.exceptionThrown', (params) => {
      const details = (params.exceptionDetails ?? {}) as Record<string, unknown>;
      const exception = (details.exception ?? {}) as Record<string, unknown>;
      const msg = String(exception.description ?? details.text ?? 'Uncaught page exception');
      this.pageErrors.push(msg);
    });

    this.conn.on('Network.requestWillBeSent', (params) => {
      const reqId = String(params.requestId ?? '');
      const req = (params.request ?? {}) as Record<string, unknown>;
      if (!reqId) return;
      this.networkMap.set(reqId, {
        requestId: reqId,
        url: String(req.url ?? ''),
        method: String(req.method ?? 'GET'),
        resourceType: String(params.type ?? 'Other'),
      });
    });

    this.conn.on('Network.responseReceived', (params) => {
      const reqId = String(params.requestId ?? '');
      const resp = (params.response ?? {}) as Record<string, unknown>;
      if (!reqId) return;
      const existing = this.networkMap.get(reqId);
      const record: NetworkRecord = existing ?? {
        requestId: reqId,
        url: String(resp.url ?? ''),
        method: 'GET',
        resourceType: String(params.type ?? 'Other'),
      };
      record.url = String(resp.url ?? record.url);
      record.status = typeof resp.status === 'number' ? resp.status : undefined;
      record.statusText = typeof resp.statusText === 'string' ? resp.statusText : undefined;
      this.networkMap.set(reqId, record);
    });

    this.conn.on('Network.loadingFailed', (params) => {
      const reqId = String(params.requestId ?? '');
      if (!reqId) return;
      const existing = this.networkMap.get(reqId) ?? {
        requestId: reqId,
        url: '',
        method: 'GET',
        resourceType: String(params.type ?? 'Other'),
      };
      existing.failed = true;
      existing.canceled = Boolean(params.canceled);
      existing.errorText = String(params.errorText ?? 'net::ERR_FAILED');
      this.networkMap.set(reqId, existing);
    });
  }

  async init(): Promise<void> {
    await this.conn.call('Page.enable');
    await this.conn.call('Runtime.enable');
    await this.conn.call('Network.enable');
    await this.conn.call('DOM.enable');
  }

  async navigate(url: string, waitMs: number = 1200): Promise<void> {
    await this.conn.call('Page.navigate', { url });
    await this.waitFor(
      'document.readyState === "complete" && (document.querySelector("#company-search-input") !== null || document.querySelector("h1") !== null)',
      35_000,
      150
    );
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
  }

  async setViewport(width: number, height: number): Promise<void> {
    await this.conn.call('Emulation.setDeviceMetricsOverride', {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width <= 480,
    });
  }

  async evaluate<T = unknown>(expression: string): Promise<T> {
    const res = await this.conn.call('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      const details = res.exceptionDetails as Record<string, unknown>;
      const ex = (details.exception ?? {}) as Record<string, unknown>;
      throw new Error(`Browser evaluate failed: ${String(ex.description ?? details.text ?? 'Error')}`);
    }
    const resultObj = (res.result ?? {}) as Record<string, unknown>;
    return resultObj.value as T;
  }

  async waitFor(expression: string, timeoutMs: number = 30_000, pollMs: number = 200): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      try {
        const val = await this.evaluate<boolean>(`(async () => Boolean(await (${expression})))()`);
        if (val) return;
      } catch {
        // Keep polling until timeout
      }
      await new Promise((r) => setTimeout(r, pollMs));
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for condition: ${expression}`);
  }

  async waitForSelector(selector: string, timeoutMs: number = 20_000): Promise<void> {
    await this.waitFor(`document.querySelector(${JSON.stringify(selector)}) !== null`, timeoutMs, 150);
  }

  async fill(selector: string, value: string): Promise<void> {
    await this.waitForSelector(selector, 15_000);
    const script = `(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('Element not found: ' + ${JSON.stringify(selector)});
      el.focus();
      const proto = el.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
      if (setter) {
        setter.call(el, ${JSON.stringify(value)});
      } else {
        el.value = ${JSON.stringify(value)};
      }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    })()`;
    await this.evaluate(script);
  }

  async typeSlow(selector: string, value: string, delayMs: number = 50): Promise<void> {
    await this.waitForSelector(selector, 15_000);
    await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('Element not found');
      el.focus();
    })()`);
    for (const ch of value) {
      await this.conn.call('Input.insertText', { text: ch });
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  async click(selector: string): Promise<void> {
    await this.waitForSelector(selector, 15_000);
    await this.evaluate(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('Click target not found: ' + ${JSON.stringify(selector)});
      el.scrollIntoView({ block: 'center' });
      el.click();
      return true;
    })()`);
  }

  async clickByText(text: string, selector: string = 'button, a, [role="button"]'): Promise<void> {
    const clicked = await this.evaluate<boolean>(`(() => {
      const needle = ${JSON.stringify(text.toLowerCase())};
      const nodes = Array.from(document.querySelectorAll(${JSON.stringify(selector)}));
      const match = nodes.find((n) => {
        const txt = (n.textContent || n.getAttribute('title') || n.getAttribute('aria-label') || '').toLowerCase();
        return txt.includes(needle);
      });
      if (!match) return false;
      match.scrollIntoView({ block: 'center' });
      match.click();
      return true;
    })()`);
    if (!clicked) {
      throw new Error(`Could not find clickable element matching text '${text}'`);
    }
  }

  async pressKey(key: string, modifiers: number = 0): Promise<void> {
    const vkMap: Record<string, { code: string; vk: number }> = {
      Enter: { code: 'Enter', vk: 13 },
      Escape: { code: 'Escape', vk: 27 },
      ArrowDown: { code: 'ArrowDown', vk: 40 },
      ArrowUp: { code: 'ArrowUp', vk: 38 },
      k: { code: 'KeyK', vk: 75 },
      j: { code: 'KeyJ', vk: 74 },
    };
    const meta = vkMap[key] ?? { code: key, vk: key.toUpperCase().charCodeAt(0) };
    await this.conn.call('Input.dispatchKeyEvent', {
      type: 'keyDown',
      modifiers,
      key,
      code: meta.code,
      windowsVirtualKeyCode: meta.vk,
      nativeVirtualKeyCode: meta.vk,
    });
    await this.conn.call('Input.dispatchKeyEvent', {
      type: 'keyUp',
      modifiers,
      key,
      code: meta.code,
      windowsVirtualKeyCode: meta.vk,
      nativeVirtualKeyCode: meta.vk,
    });
  }

  async getBodyText(): Promise<string> {
    const text = await this.evaluate<string>('document.body ? document.body.innerText : ""');
    return text || '';
  }

  async getOuterHtml(): Promise<string> {
    const html = await this.evaluate<string>('document.documentElement ? document.documentElement.outerHTML : ""');
    return html || '';
  }

  async exists(selector: string): Promise<boolean> {
    return this.evaluate<boolean>(`document.querySelector(${JSON.stringify(selector)}) !== null`);
  }

  async isDisabled(selector: string): Promise<boolean> {
    return this.evaluate<boolean>(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) throw new Error('Element not found: ' + ${JSON.stringify(selector)});
      return Boolean(el.disabled || el.getAttribute('aria-disabled') === 'true');
    })()`);
  }

  clearNetworkAndLogs(): void {
    this.consoleErrors = [];
    this.pageErrors = [];
    this.networkMap.clear();
  }

  getConsoleErrors(): string[] {
    return [...this.consoleErrors];
  }

  getPageErrors(): string[] {
    return [...this.pageErrors];
  }

  getNetworkResponses(): NetworkRecord[] {
    return Array.from(this.networkMap.values());
  }

  async waitForNetworkResponse(
    urlSubstring: string,
    timeoutMs: number = 30_000,
    method?: string
  ): Promise<NetworkRecord> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const match = this.getNetworkResponses().find(
        (r) =>
          r.url.includes(urlSubstring) &&
          typeof r.status === 'number' &&
          (!method || r.method.toUpperCase() === method.toUpperCase())
      );
      if (match) return match;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`Timed out after ${timeoutMs}ms waiting for network response matching '${urlSubstring}'`);
  }

  async bringToFront(): Promise<void> {
    await this.conn.call('Page.bringToFront').catch(() => {});
  }

  async grantClipboardPermissions(): Promise<void> {
    await this.bringToFront();
    try {
      await this.browserConn.call('Browser.grantPermissions', {
        permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'],
      });
    } catch {
      // Fallback if unsupported in browser build
    }
  }

  async captureScreenshot(filePath: string, fullPage: boolean = false): Promise<string> {
    const absPath = path.resolve(filePath);
    fs.mkdirSync(path.dirname(absPath), { recursive: true });
    const params: Record<string, unknown> = {
      format: 'png',
      fromSurface: true,
    };
    if (fullPage) {
      params.captureBeyondViewport = true;
    }
    const res = await this.conn.call('Page.captureScreenshot', params, 30_000);
    const b64 = typeof res.data === 'string' ? res.data : '';
    if (!b64) {
      throw new Error(`Page.captureScreenshot returned empty data for ${absPath}`);
    }
    fs.writeFileSync(absPath, Buffer.from(b64, 'base64'));
    return absPath;
  }

  async setEmulatedMedia(features: Array<{ name: string; value: string }> = []): Promise<void> {
    await this.conn.call('Emulation.setEmulatedMedia', {
      media: '',
      features,
    });
  }

  async close(): Promise<void> {
    this.conn.close();
    try {
      await fetch(`http://127.0.0.1:${this.port}/json/close/${this.targetId}`);
    } catch {
      // ignore
    }
  }
}

export class CdpBrowser {
  private constructor(
    private readonly proc: ChildProcess,
    private readonly port: number,
    private readonly userDataDir: string,
    private readonly browserConn: CdpConnection
  ) {}

  static async launch(overridePath?: string): Promise<CdpBrowser> {
    const exe = findBrowserExecutable(overridePath);
    if (!exe) {
      throw new Error(
        'No headless browser found. Install Microsoft Edge/Chrome or pass --browser-path / E2E_BROWSER_PATH.'
      );
    }

    const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fin-e2e-cdp-'));
    const args = [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--remote-debugging-port=0',
      `--user-data-dir=${userDataDir}`,
      'about:blank',
    ];

    const proc = spawn(exe, args, {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });

    const wsUrl = await new Promise<string>((resolve, reject) => {
      let stderrBuf = '';
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error(`Timed out waiting for DevTools WebSocket from ${exe}. stderr: ${stderrBuf}`));
        }
      }, 15_000);

      const onData = (chunk: Buffer) => {
        stderrBuf += chunk.toString('utf-8');
        const match = stderrBuf.match(/DevTools listening on (ws:\/\/[^\s\r\n]+)/i);
        if (match && !settled) {
          settled = true;
          clearTimeout(timer);
          resolve(match[1]);
        }
      };

      proc.stderr?.on('data', onData);
      proc.on('error', (err) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(err);
        }
      });
      proc.on('exit', (code) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          reject(new Error(`Browser exited early with code ${String(code)}. stderr: ${stderrBuf}`));
        }
      });
    });

    const urlObj = new URL(wsUrl);
    const port = Number(urlObj.port);
    const browserConn = await CdpConnection.connect(wsUrl, 10_000);
    return new CdpBrowser(proc, port, userDataDir, browserConn);
  }

  async openPage(): Promise<BrowserPageHandle> {
    let targetInfo: { id: string; webSocketDebuggerUrl: string } | null = null;
    try {
      const res = await fetch(`http://127.0.0.1:${this.port}/json/new?about:blank`, { method: 'PUT' });
      if (res.ok) {
        targetInfo = (await res.json()) as { id: string; webSocketDebuggerUrl: string };
      }
    } catch {
      targetInfo = null;
    }

    if (!targetInfo) {
      const res = await fetch(`http://127.0.0.1:${this.port}/json/new?about:blank`);
      if (!res.ok) {
        throw new Error(`Failed to open new CDP target on port ${this.port}: HTTP ${res.status}`);
      }
      targetInfo = (await res.json()) as { id: string; webSocketDebuggerUrl: string };
    }

    const pageConn = await CdpConnection.connect(targetInfo.webSocketDebuggerUrl, 10_000);
    const page = new CdpPage(this.port, targetInfo.id, pageConn, this.browserConn);
    await page.init();
    return page;
  }

  async close(): Promise<void> {
    try {
      await Promise.race([
        this.browserConn.call('Browser.close', {}, 1_500),
        new Promise((r) => setTimeout(r, 1_500)),
      ]);
    } catch {
      // ignore
    }
    this.browserConn.close();

    if (process.platform === 'win32') {
      if (this.proc.pid) {
        spawnSync('taskkill', ['/PID', String(this.proc.pid), '/T', '/F'], {
          windowsHide: true,
        });
      }
      const profileTag = path.basename(this.userDataDir);
      spawnSync(
        'powershell',
        [
          '-NoProfile',
          '-Command',
          `Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*${profileTag}*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`,
        ],
        { windowsHide: true, timeout: 5_000 }
      );
      await new Promise((r) => setTimeout(r, 250));
    } else if (this.proc.pid) {
      try {
        this.proc.kill('SIGKILL');
      } catch {
        // ignore
      }
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      try {
        fs.rmSync(this.userDataDir, { recursive: true, force: true });
        break;
      } catch {
        await new Promise((r) => setTimeout(r, 300));
      }
    }
  }
}
