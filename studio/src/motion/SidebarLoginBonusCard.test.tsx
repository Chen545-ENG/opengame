// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { I18nProvider } from '../i18n/I18n';
import { SidebarLoginBonusCard } from './SidebarLoginBonusCard';

const mocks = vi.hoisted(() => ({
  gatewayRequest: vi.fn(async () => ({ state: 'authorizing' })),
  refresh: vi.fn(async () => undefined),
  resolvePendingCloudDisklessMode: vi.fn(async () => true),
  account: { state: 'signed-out' } as { state: string; authorizationUrl?: string; syncing?: boolean },
}));

vi.mock('./gatewayClient', () => ({
  gatewayRequest: mocks.gatewayRequest,
}));

vi.mock('../utils/cloudRuntime', async importOriginal => {
  const actual = await importOriginal<typeof import('../utils/cloudRuntime')>();
  return {
    ...actual,
    resolvePendingCloudDisklessMode: mocks.resolvePendingCloudDisklessMode,
  };
});

vi.mock('./AccountSettings', () => ({
  useAccountSummary: () => ({ account: mocks.account, refresh: mocks.refresh }),
}));

vi.mock('./tracking', () => ({
  trackMotion: vi.fn(async () => undefined),
  isBrowserTrackingSuppressed: () => false,
}));

let root: Root | undefined;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  mocks.gatewayRequest.mockClear();
  mocks.refresh.mockClear();
  mocks.resolvePendingCloudDisklessMode.mockResolvedValue(true);
  mocks.account = { state: 'signed-out' };
});

afterEach(() => {
  if (root) {
    act(() => root!.unmount());
    root = undefined;
  }
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

describe('SidebarLoginBonusCard', () => {
  it('routes sign-in clicks through startAccountLogin in cloud-diskless mode without calling settings/account/login', async () => {
    const assign = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign },
    });
    const openAccount = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    try {
      await act(async () => {
        root!.render(
          <I18nProvider initialLocale="en">
            <SidebarLoginBonusCard trackingPage="explore" openAccount={openAccount} />
          </I18nProvider>,
        );
      });

      const button = container.querySelector<HTMLButtonElement>('[data-testid="sidebar-login-bonus-card"] button');
      expect(button).not.toBeNull();
      await act(async () => {
        button!.click();
      });

      expect(assign).toHaveBeenCalledTimes(1);
      expect(String(assign.mock.calls[0]?.[0] ?? '')).toMatch(/^\/auth\/login\?/);
      expect(mocks.gatewayRequest).not.toHaveBeenCalled();
      expect(openAccount).not.toHaveBeenCalled();
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });

  it('broadcasts motion:account-changed after local-mode sign-in starts', async () => {
    mocks.resolvePendingCloudDisklessMode.mockResolvedValue(false);
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    const openAccount = vi.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => {
      root!.render(
        <I18nProvider initialLocale="en">
          <SidebarLoginBonusCard trackingPage="explore" openAccount={openAccount} />
        </I18nProvider>,
      );
    });

    const button = container.querySelector<HTMLButtonElement>('[data-testid="sidebar-login-bonus-card"] button');
    expect(button).not.toBeNull();
    await act(async () => {
      button!.click();
    });

    expect(mocks.gatewayRequest).toHaveBeenCalledWith(
      'settings/account/login',
      'POST',
      expect.objectContaining({ hookId: 'header_signin' }),
    );
    expect(dispatchSpy.mock.calls.some(([event]) => event instanceof Event && event.type === 'motion:account-changed')).toBe(true);
    expect(mocks.refresh).toHaveBeenCalledWith(true);
    expect(openAccount).not.toHaveBeenCalled();
  });
});
