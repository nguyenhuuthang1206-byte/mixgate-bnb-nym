import { ROUTED_HOSTS } from './config';

export class LeakGuardError extends Error {
  public readonly blockedUrl: string;
  public readonly channel: 'fetch' | 'xhr';
  public readonly timestamp: string;

  constructor(url: string, channel: 'fetch' | 'xhr') {
    super(`Nym Leak Guard blocked direct ${channel} request to routed host: ${url}`);
    this.name = 'LeakGuardError';
    this.blockedUrl = url;
    this.channel = channel;
    this.timestamp = new Date().toISOString();
  }
}

export interface LeakGuardEvent {
  id: string;
  timestamp: string;
  url: string;
  host: string;
  channel: 'fetch' | 'xhr';
  action: 'BLOCKED' | 'LOGGED_AUDIT';
}

export interface LeakGuardOptions {
  routedHosts?: Iterable<string>;
  failClosed?: boolean;
  onEvent?: (event: LeakGuardEvent) => void;
}

export function extractHostname(input: string, baseHref = 'https://localhost/'): string | null {
  try {
    return new URL(input, baseHref).hostname.toLowerCase();
  } catch {
    return null;
  }
}

export function isRoutedHost(
  url: string,
  routedHosts: ReadonlySet<string>,
  baseHref = 'https://localhost/'
): boolean {
  const host = extractHostname(url, baseHref);
  if (!host) return false;
  return routedHosts.has(host);
}

/**
 * Generates a strict Content-Security-Policy connect-src directive that excludes
 * all BNB Chain RPC hosts from direct browser connections while allowing Nym
 * gateway WebSockets and static origin assets.
 */
export function buildCspDirective(extraAllowedHosts: string[] = []): string {
  const connectSources = [
    "'self'",
    'https://validator.nymtech.net',
    'https://nymvpn.com',
    'https://api.ipify.org',
    'wss:',
    ...extraAllowedHosts,
  ];
  return [
    "default-src 'self'",
    "script-src 'self' 'wasm-unsafe-eval'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    "img-src 'self' data: blob:",
    "worker-src 'self' blob:",
    `connect-src ${connectSources.join(' ')}`,
    "frame-src 'none'",
    "object-src 'none'",
  ].join('; ');
}

export interface LeakGuardController {
  uninstall: () => void;
  setFailClosed: (enabled: boolean) => void;
  isFailClosed: () => boolean;
  getEvents: () => LeakGuardEvent[];
  clearEvents: () => void;
  getRoutedHosts: () => string[];
}

/**
 * Installs Nym's recommended browser leak guard wrapping globalThis.fetch and
 * XMLHttpRequest.prototype.open. Because @nymproject/mix-fetch routes requests
 * through the WebAssembly smolmix tunnel inside a Web Worker (over WebSocket to
 * the entry gateway), legitimate mixnet RPC traffic never triggers these globals.
 */
export function installLeakGuard(options: LeakGuardOptions = {}): LeakGuardController {
  const hostSet = new Set<string>(
    Array.from(options.routedHosts ?? ROUTED_HOSTS).map((h) => h.toLowerCase())
  );
  let failClosed = options.failClosed ?? true;
  const events: LeakGuardEvent[] = [];

  const nativeFetch = globalThis.fetch.bind(globalThis);
  const hasXhr = typeof XMLHttpRequest !== 'undefined' && !!XMLHttpRequest.prototype;
  const nativeXhrOpen = hasXhr ? XMLHttpRequest.prototype.open : null;

  const recordAndEnforce = (url: string, channel: 'fetch' | 'xhr'): void => {
    const baseHref = typeof window !== 'undefined' && window.location ? window.location.href : 'https://localhost/';
    const host = extractHostname(url, baseHref) ?? 'unknown';
    const event: LeakGuardEvent = {
      id: `lg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: new Date().toISOString(),
      url,
      host,
      channel,
      action: failClosed ? 'BLOCKED' : 'LOGGED_AUDIT',
    };
    events.unshift(event);
    if (events.length > 50) events.pop();

    console.warn(`[nym-leak-guard] ${event.action} direct ${channel} to routed host ${host}:`, url);
    options.onEvent?.(event);

    if (failClosed) {
      throw new LeakGuardError(url, channel);
    }
  };

  globalThis.fetch = function guardedFetch(
    input: RequestInfo | URL,
    init?: RequestInit
  ): Promise<Response> {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    const baseHref = typeof window !== 'undefined' && window.location ? window.location.href : 'https://localhost/';
    if (isRoutedHost(url, hostSet, baseHref)) {
      recordAndEnforce(url, 'fetch');
    }
    return nativeFetch(input, init);
  };

  if (hasXhr && nativeXhrOpen) {
    XMLHttpRequest.prototype.open = function guardedXhrOpen(
      this: XMLHttpRequest,
      method: string,
      url: string | URL,
      async?: boolean,
      username?: string | null,
      password?: string | null
    ): void {
      const urlStr = String(url);
      const baseHref = typeof window !== 'undefined' && window.location ? window.location.href : 'https://localhost/';
      if (isRoutedHost(urlStr, hostSet, baseHref)) {
        recordAndEnforce(urlStr, 'xhr');
      }
      return nativeXhrOpen.call(this, method, urlStr, async ?? true, username ?? null, password ?? null);
    };
  }

  return {
    uninstall: () => {
      globalThis.fetch = nativeFetch;
      if (hasXhr && nativeXhrOpen) {
        XMLHttpRequest.prototype.open = nativeXhrOpen;
      }
    },
    setFailClosed: (enabled: boolean) => {
      failClosed = enabled;
    },
    isFailClosed: () => failClosed,
    getEvents: () => [...events],
    clearEvents: () => {
      events.length = 0;
    },
    getRoutedHosts: () => Array.from(hostSet),
  };
}
