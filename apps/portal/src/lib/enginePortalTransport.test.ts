import { describe, expect, it, vi } from 'vitest';
import {
  isTrustedSelfMessageEvent,
  parsePortalMessageEvent,
  resolvePortalOrigin,
  subscribeToPortalMessages,
} from '../../../engine/src/environments/shared/portalTransport';

describe('engine portal origin resolution', () => {
  it('pins an embedded production engine to matching configured and referrer origins', () => {
    expect(resolvePortalOrigin({
      configuredPortalOrigin: 'https://play.example',
      referrer: 'https://play.example/game',
      selfOrigin: 'https://engine.example',
      embedded: true,
      production: true,
    })).toEqual({ ok: true, origin: 'https://play.example', source: 'query' });
  });

  it('rejects a configured/referrer origin mismatch', () => {
    const result = resolvePortalOrigin({
      configuredPortalOrigin: 'https://attacker.example',
      referrer: 'https://play.example/game',
      selfOrigin: 'https://engine.example',
      embedded: true,
      production: true,
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toContain('does not match');
  });

  it('rejects embedded production when no portal origin can be established', () => {
    expect(resolvePortalOrigin({
      configuredPortalOrigin: null,
      referrer: '',
      selfOrigin: 'https://engine.example',
      embedded: true,
      production: true,
    })).toMatchObject({ ok: false });
  });

  it('does not trust a production query origin without browser referrer corroboration', () => {
    expect(resolvePortalOrigin({
      configuredPortalOrigin: 'https://attacker.example',
      referrer: '',
      selfOrigin: 'https://engine.example',
      embedded: true,
      production: true,
    })).toMatchObject({ ok: false });
  });

  it('uses the current origin for standalone sandbox messaging', () => {
    expect(resolvePortalOrigin({
      configuredPortalOrigin: null,
      referrer: '',
      selfOrigin: 'http://localhost:5173',
      embedded: false,
      production: false,
    })).toEqual({ ok: true, origin: 'http://localhost:5173', source: 'self' });
  });
});

describe('trusted portal message events', () => {
  const expectedSource = {};
  const policy = {
    expectedSource,
    expectedOrigin: 'https://play.example',
    requireOrigin: true,
  } as const;

  it('accepts a valid payload only from the expected source and origin', () => {
    expect(parsePortalMessageEvent({
      source: expectedSource,
      origin: 'https://play.example',
      data: { type: 'INPUT_KEY', key: 'ArrowRight', phase: 'keydown' },
    }, policy)).toMatchObject({
      ok: true,
      lane: 'input-relay',
      message: { type: 'INPUT_KEY' },
    });
  });

  it('rejects the wrong source before reading the payload', () => {
    expect(parsePortalMessageEvent({
      source: {},
      origin: 'https://play.example',
      data: { type: 'INPUT_KEY', key: 'ArrowRight', phase: 'keydown' },
    }, policy)).toMatchObject({ ok: false, code: 'unexpected-source' });
  });

  it('rejects the wrong origin before reading the payload', () => {
    expect(parsePortalMessageEvent({
      source: expectedSource,
      origin: 'https://attacker.example',
      data: { type: 'INPUT_KEY', key: 'ArrowRight', phase: 'keydown' },
    }, policy)).toMatchObject({ ok: false, code: 'unexpected-origin' });
  });

  it('rejects malformed payloads after transport trust succeeds', () => {
    expect(parsePortalMessageEvent({
      source: expectedSource,
      origin: 'https://play.example',
      data: { type: 'INPUT_WHEEL', deltaY: Number.NaN },
    }, policy)).toMatchObject({ ok: false, code: 'invalid-payload' });
  });

  it('rejects source-only mode when production requires an origin', () => {
    expect(parsePortalMessageEvent({
      source: expectedSource,
      origin: 'null',
      data: { type: 'INPUT_WHEEL', deltaY: 1 },
    }, {
      ...policy,
      expectedOrigin: null,
    })).toMatchObject({ ok: false, code: 'origin-unavailable' });
  });
});

describe('portal message subscriptions', () => {
  it('accepts sandbox output only when it is posted by the current window', () => {
    expect(isTrustedSelfMessageEvent({
      source: window,
      origin: window.location.origin,
    })).toBe(true);
    expect(isTrustedSelfMessageEvent({
      source: {},
      origin: window.location.origin,
    })).toBe(false);
    expect(isTrustedSelfMessageEvent({
      source: window,
      origin: 'https://attacker.example',
    })).toBe(false);
  });

  it('installs one shared browser listener and delivers each parsed event once', () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const first = vi.fn();
    const second = vi.fn();
    const failing = vi.fn(() => {
      throw new Error('subscriber failed');
    });
    const unsubscribeFirst = subscribeToPortalMessages(first);
    const unsubscribeFailing = subscribeToPortalMessages(failing);
    const unsubscribeSecond = subscribeToPortalMessages(second);

    expect(addSpy.mock.calls.filter(([type]) => type === 'message')).toHaveLength(1);

    const event = new MessageEvent('message', {
      data: { type: 'INPUT_WHEEL', deltaY: 2 },
      origin: window.location.origin,
    });
    Object.defineProperty(event, 'source', { value: window });
    window.dispatchEvent(event);

    expect(first).toHaveBeenCalledTimes(1);
    expect(failing).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalledTimes(1);

    unsubscribeFirst();
    unsubscribeFailing();
    unsubscribeSecond();
    addSpy.mockRestore();
    errorSpy.mockRestore();
  });
});
