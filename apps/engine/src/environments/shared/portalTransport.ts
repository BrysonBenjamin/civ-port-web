import {
  parsePortalToEngineMessage,
  type EngineToPortalMessage,
  type IpcMessageLane,
  type PortalMessageParseFailureCode,
  type PortalToEngineMessage,
} from '@civ/protocol';

export type PortalMessageListener = (
  message: PortalToEngineMessage,
  lane: IpcMessageLane,
) => void;

export interface PortalMessageTrustPolicy {
  readonly expectedSource: unknown;
  readonly expectedOrigin: string | null;
  readonly requireOrigin: boolean;
}

export type PortalOriginResolution =
  | {
    ok: true;
    origin: string | null;
    source: 'query' | 'referrer' | 'self' | 'source-only';
  }
  | {
    ok: false;
    reason: string;
  };

export type PortalMessageEventResult =
  | {
    ok: true;
    message: PortalToEngineMessage;
    lane: IpcMessageLane;
  }
  | {
    ok: false;
    code:
      | PortalMessageParseFailureCode
      | 'unexpected-source'
      | 'unexpected-origin'
      | 'origin-unavailable';
    reason: string;
    receivedType?: string;
  };

interface MessageEventLike {
  readonly data: unknown;
  readonly source: unknown;
  readonly origin: string;
}

function parseOrigin(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const origin = new URL(value).origin;
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}

export function resolvePortalOrigin(options: {
  readonly configuredPortalOrigin?: string | null;
  readonly referrer?: string | null;
  readonly selfOrigin?: string | null;
  readonly embedded: boolean;
  readonly production: boolean;
}): PortalOriginResolution {
  const configuredOrigin = parseOrigin(options.configuredPortalOrigin);
  const referrerOrigin = parseOrigin(options.referrer);

  if (options.embedded && options.production) {
    if (!configuredOrigin || !referrerOrigin) {
      return {
        ok: false,
        reason: 'Production engine requires matching configured and browser-referrer portal origins.',
      };
    }
    if (configuredOrigin !== referrerOrigin) {
      return {
        ok: false,
        reason: `Configured portal origin ${configuredOrigin} does not match referrer origin ${referrerOrigin}.`,
      };
    }
    return { ok: true, origin: configuredOrigin, source: 'query' };
  }

  if (configuredOrigin && referrerOrigin && configuredOrigin !== referrerOrigin) {
    return {
      ok: false,
      reason: `Configured portal origin ${configuredOrigin} does not match referrer origin ${referrerOrigin}.`,
    };
  }

  if (configuredOrigin) return { ok: true, origin: configuredOrigin, source: 'query' };
  if (referrerOrigin) return { ok: true, origin: referrerOrigin, source: 'referrer' };

  if (!options.embedded) {
    const selfOrigin = parseOrigin(options.selfOrigin);
    return selfOrigin
      ? { ok: true, origin: selfOrigin, source: 'self' }
      : { ok: true, origin: null, source: 'source-only' };
  }

  return {
    ok: false,
    reason: options.production
      ? 'Production engine cannot establish the embedding portal origin.'
      : 'Embedded engine cannot establish its parent origin.',
  };
}

export function parsePortalMessageEvent(
  event: MessageEventLike,
  policy: PortalMessageTrustPolicy,
): PortalMessageEventResult {
  if (event.source !== policy.expectedSource) {
    return {
      ok: false,
      code: 'unexpected-source',
      reason: 'IPC message did not come from the expected portal window.',
    };
  }

  if (policy.expectedOrigin === null) {
    if (policy.requireOrigin) {
      return {
        ok: false,
        code: 'origin-unavailable',
        reason: 'IPC message was rejected because no trusted portal origin is available.',
      };
    }
  } else if (event.origin !== policy.expectedOrigin) {
    return {
      ok: false,
      code: 'unexpected-origin',
      reason: `IPC message origin ${JSON.stringify(event.origin)} did not match ${JSON.stringify(policy.expectedOrigin)}.`,
    };
  }

  return parsePortalToEngineMessage(event.data);
}

export function isTrustedSelfMessageEvent(
  event: Pick<MessageEventLike, 'source' | 'origin'>,
): boolean {
  return (
    event.source === window
    && event.origin === window.location.origin
  );
}

function isProductionEnvironment(): boolean {
  return new URLSearchParams(window.location.search).get('env') === 'production';
}

function resolveBrowserPortalOrigin(): PortalOriginResolution {
  const params = new URLSearchParams(window.location.search);
  return resolvePortalOrigin({
    configuredPortalOrigin: params.get('portalOrigin'),
    referrer: document.referrer,
    selfOrigin: window.location.origin,
    embedded: window.parent !== window,
    production: isProductionEnvironment(),
  });
}

function getBrowserTrustPolicy(): PortalMessageTrustPolicy {
  const origin = resolveBrowserPortalOrigin();
  return {
    expectedSource: window.parent === window ? window : window.parent,
    expectedOrigin: origin.ok ? origin.origin : null,
    requireOrigin: window.parent !== window,
  };
}

const listeners = new Set<PortalMessageListener>();
const reportedFailures = new Set<string>();
const MAX_REPORTED_FAILURES = 64;
let removeWindowListener: (() => void) | null = null;

function reportRejectedMessage(result: Extract<PortalMessageEventResult, { ok: false }>) {
  if (result.code === 'wrong-direction' && !isProductionEnvironment()) return;
  const key = `${result.code}:${result.receivedType ?? 'unknown'}:${result.reason}`;
  if (reportedFailures.has(key)) return;
  if (reportedFailures.size >= MAX_REPORTED_FAILURES) return;
  reportedFailures.add(key);
  console.warn(`[Engine][ipc] Rejected portal message: ${result.reason}`);
}

function installWindowListener() {
  if (removeWindowListener || typeof window === 'undefined') return;

  const handler = (event: MessageEvent<unknown>) => {
    const origin = resolveBrowserPortalOrigin();
    if (!origin.ok) {
      reportRejectedMessage({
        ok: false,
        code: 'origin-unavailable',
        reason: origin.reason,
      });
      return;
    }

    const result = parsePortalMessageEvent(event, getBrowserTrustPolicy());
    if (!result.ok) {
      reportRejectedMessage(result);
      return;
    }

    for (const listener of listeners) {
      try {
        listener(result.message, result.lane);
      } catch (error) {
        console.error('[Engine][ipc] Portal message subscriber failed.', error);
      }
    }
  };

  window.addEventListener('message', handler);
  removeWindowListener = () => {
    window.removeEventListener('message', handler);
    removeWindowListener = null;
  };
}

export function subscribeToPortalMessages(listener: PortalMessageListener): () => void {
  listeners.add(listener);
  installWindowListener();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) removeWindowListener?.();
  };
}

export function postMessageToPortal(message: EngineToPortalMessage): boolean {
  const resolution = resolveBrowserPortalOrigin();
  if (!resolution.ok) {
    reportRejectedMessage({
      ok: false,
      code: 'origin-unavailable',
      reason: resolution.reason,
    });
    return false;
  }

  const targetWindow = window.parent === window ? window : window.parent;
  const targetOrigin = resolution.origin ?? '*';
  targetWindow.postMessage(message, targetOrigin);
  return true;
}
