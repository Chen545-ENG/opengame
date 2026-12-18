import { useEffect, useRef, useState } from 'react';
import { Button } from 'open-design-ui/button';
import type { CloudAccountSummary } from './cloudAccountTypes';
import { signupGrantState } from '../../../shared/signup-grant';
import { useI18n } from '../i18n/I18n';
import { RemixIcon } from '../icons/RemixIcons';
import { openExternalUrl } from '../utils/platformHost';
import { triggerLoginBonusSignIn } from './directSignIn';
import { campaignPricingUrl, productCampaignSource } from './campaignAttribution';
import { setPendingAttribution } from './entitlementAttribution';
import type { Modality } from './gatewayClient';
import * as tracking from './pageTracking';
import { send } from './reporting';
import { openPlansDialogWith } from './upgradeRouting';

export function TrialLowUpgradeBar({
  visible,
  account,
  trackingPage,
  studioId,
  modality,
  onFallback,
}: {
  visible: boolean;
  account: CloudAccountSummary | null | undefined;
  trackingPage: 'creative_studio' | 'assets';
  studioId: string;
  modality: Modality;
  onFallback: () => void;
}) {
  const { t, locale } = useI18n();
  const [opening, setOpening] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const signedIn = account?.state === 'signed-in';
  const freePlan = signedIn && account?.plan?.trim().toLowerCase() === 'free';
  const grantState = signupGrantState(account?.signupGrant);
  const rawBalance = account?.balance != null ? String(account.balance).trim() : '';
  const numericBalance = rawBalance ? Number(rawBalance.replace(/[^0-9.-]/g, '')) : NaN;
  const lowTrialBalance = Boolean(
    visible
    && signedIn
    && !account?.billingUnavailable
    && (
      (grantState === 'active' && Number(account?.signupGrant?.remainingUsd) <= 0.03)
      || (grantState === 'unknown' && freePlan && Number.isFinite(numericBalance) && numericBalance > 0 && numericBalance <= 0.03)
    ),
  );
  if (!lowTrialBalance) return null;

  const openTrialUpgrade = async () => {
    if (opening) return;
    const entryId = tracking.newTrackingId();
    setPendingAttribution('subscription', 'studio_generate', entryId, { studioId, modality });
    send('ui_click', { page_name: trackingPage, area: 'asset_create', element: 'open_pricing', hook_id: 'studio_generate', entry_id: entryId, studio_id: studioId, modality });
    setOpening(true);
    try {
      await openPlansDialogWith({ hookId: 'studio_generate', entryId, studioId, modality });
    } catch {
      const fallbackUrl = campaignPricingUrl(locale, productCampaignSource('header_pricing'), entryId, { studioId, modality });
      await openExternalUrl(fallbackUrl).catch(() => onFallback());
    } finally {
      if (mounted.current) setOpening(false);
    }
  };

  return (
    <Button
      variant="plain"
      type="button"
      className="om-trial-low-upgrade"
      data-testid="trial-low-upgrade-bar"
      disabled={opening}
      onClick={() => void openTrialUpgrade()}
    >
      <span className="om-trial-low-lead">
        <RemixIcon name="flashlight-fill" size={14} className="om-trial-low-icon" />
        <span className="om-trial-low-copy">{t('Free trial credits running low')}</span>
      </span>
      <span className="om-trial-low-action">
        <span>{t('Upgrade to Plus')}</span>
        <RemixIcon name="arrow-right-line" size={14} className="om-trial-low-arrow" />
      </span>
    </Button>
  );
}

export function ImageLoginSubmitButton({
  account,
  trackingPage,
  studioId,
  modality,
  emeraldPrimary,
  refreshAccount,
  onFallback,
}: {
  account: CloudAccountSummary | null | undefined;
  trackingPage: 'creative_studio' | 'assets';
  studioId: string;
  modality: Modality;
  emeraldPrimary: boolean;
  refreshAccount: (force?: boolean) => Promise<unknown> | void;
  onFallback: () => void;
}) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const handleClick = async () => {
    if (account?.state === 'authorizing') {
      await triggerLoginBonusSignIn({
        account,
        attribution: { hookId: 'studio_generate', entryId: account.signInEntryId ?? tracking.newTrackingId(), studioId, modality },
        refreshAccount,
        onFallback,
      });
      return;
    }
    const entryId = tracking.newTrackingId();
    setPendingAttribution('sign_in', 'studio_generate', entryId, { studioId, modality });
    send('ui_click', { page_name: trackingPage, area: 'asset_create', element: 'sign_in', hook_id: 'studio_generate', entry_id: entryId, studio_id: studioId, modality });
    setBusy(true);
    try {
      await triggerLoginBonusSignIn({
        account,
        attribution: { hookId: 'studio_generate', entryId, studioId, modality },
        refreshAccount,
        onFallback,
      });
    } finally {
      if (mounted.current) setBusy(false);
    }
  };

  return (
    <Button
      variant="plain"
      className="om-button om-creation-submit-button om-creation-login-cta"
      data-primary
      disabled={busy || (account?.state === 'authorizing' && account.syncing)}
      onClick={() => void handleClick()}
    >
      <RemixIcon name="sparkling-fill" size={emeraldPrimary ? 16 : 19} />
      {t(busy ? 'Signing in…' : 'Sign in for free images')}
      <RemixIcon name="arrow-right-line" size={18} />
    </Button>
  );
}
