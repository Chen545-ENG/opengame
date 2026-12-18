import type { AccountSummary } from '../../../shared/provider-directory';
import type { EntitlementHookId } from '../../../shared/entitlement-hooks';
import { getCachedCloudDisklessMode } from '../utils/cloudRuntime';
import { startAccountLogin } from './accountLogin';
import type { EntryAttribution } from './entitlementAttribution';
import { gatewayRequest } from './gatewayClient';
import { newTrackingId } from './reporting';
import { notifyProvidersChanged } from './useProviderDirectory';

function broadcastAccountChanged(): void {
  notifyProvidersChanged();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('motion:account-changed'));
  }
}

/**
 * Initiates the OpenDesign OAuth sign-in flow directly instead of routing to Settings > Account.
 * In hosted cloud mode, delegates to `startAccountLogin` (AMR OIDC SSO / desktop browser login);
 * in local mode, triggers `settings/account/login` and falls back to `onFallback` on failure.
 */
export async function startDirectAccountSignIn(hookId: EntitlementHookId, onFallback?: () => void): Promise<void> {
  const entryId = newTrackingId();
  try {
    if (getCachedCloudDisklessMode()) {
      await startAccountLogin({ hookId, entryId });
      return;
    }
    const started = await gatewayRequest<AccountSummary>('settings/account/login', 'POST', {
      hookId,
      entryId,
    });
    broadcastAccountChanged();
    const activationUrl = typeof started?.authorizationUrl === 'string' ? started.authorizationUrl.trim() : '';
    if (started?.state === 'authorizing' && started.browserOpened === false && activationUrl && typeof window !== 'undefined') {
      window.open(activationUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (started?.errorCode && started.state !== 'authorizing' && started.state !== 'signed-in') {
      onFallback?.();
    }
  } catch {
    onFallback?.();
  }
}

/**
 * Shared sign-in trigger for login-bonus CTAs (floating card, Image mega menu, Image Studio CTA).
 * Routes through `startAccountLogin` so hosted cloud-diskless mode uses OIDC `/auth/login` or desktop
 * browser sign-in, while local mode starts `settings/account/login` and broadcasts `motion:account-changed`.
 */
export async function triggerLoginBonusSignIn(options: {
  account: AccountSummary | null | undefined;
  attribution: EntryAttribution & { workType?: string };
  refreshAccount?: (force?: boolean) => Promise<unknown> | void;
  onFallback?: () => void;
}): Promise<void> {
  const { account, attribution, refreshAccount, onFallback } = options;
  if (account?.state === 'authorizing') {
    if (account.authorizationUrl && !account.syncing) {
      window.open(account.authorizationUrl, '_blank', 'noopener,noreferrer');
    } else {
      onFallback?.();
    }
    return;
  }
  try {
    const started = await startAccountLogin(attribution);
    if (!started) return;
    broadcastAccountChanged();
    void refreshAccount?.(true);
    if (started.authorizationUrl && started.browserOpened === false) {
      window.open(started.authorizationUrl, '_blank', 'noopener,noreferrer');
    }
    if (started.errorCode && started.state !== 'authorizing' && started.state !== 'signed-in') {
      onFallback?.();
    }
  } catch {
    onFallback?.();
  }
}
