import { useState } from 'react';
import { Button } from 'open-design-ui/button';
import { IconButton } from 'open-design-ui/icon-button';
import { signupGrantState } from '../../../shared/signup-grant';
import { Tooltip } from '../components/ui/Tooltip';
import { useI18n } from '../i18n/I18n';
import { RemixIcon } from '../icons/RemixIcons';
import { openExternalUrl } from '../utils/platformHost';
import { writeWorkspaceHistory } from '../utils/workspaceHistory';
import { formatBalance } from './balanceFormat';
import { campaignPricingUrl, productCampaignSource } from './campaignAttribution';
import type { CloudAccountSummary } from './cloudAccountTypes';
import * as tracking from './pageTracking';
import { openPlansDialogWith } from './upgradeRouting';

export function SubscriptionPageHeader({
  signedIn,
  refreshing,
  onRefresh,
}: {
  signedIn: boolean;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { t } = useI18n();
  return (
    <>
      <div className="om-settings-row">
        <h1 className="om-title" data-testid="subscription-page-title">{t('Subscription & usage')}</h1>
        {signedIn && (
          <Tooltip label={t('Refresh account')} wrap>
            <IconButton
              variant="ghost"
              className="motion-icon-button"
              aria-label={t('Refresh account')}
              disabled={refreshing}
              aria-busy={refreshing}
              onClick={onRefresh}
              icon={<RemixIcon name={refreshing ? 'loader-4-line' : 'refresh-line'} size={17} className={refreshing ? 'animate-spin motion-reduce:animate-none' : undefined} />}
            />
          </Tooltip>
        )}
      </div>
      <p className="om-muted" data-testid="subscription-page-subtitle">{t('Manage your plan and balance')}</p>
    </>
  );
}

export function SubscriptionMetricsCards({
  account,
  signedIn,
  openImageStudio,
  showToast,
}: {
  account: CloudAccountSummary;
  signedIn: boolean;
  openImageStudio?: () => void;
  showToast: (message: string, tone?: 'info' | 'error') => void;
}) {
  const { t, locale } = useI18n();
  const [topUpOpening, setTopUpOpening] = useState(false);

  const rawBalance = account.balance != null ? String(account.balance).trim() : '';
  const numericBalance = rawBalance ? Number(rawBalance.replace(/[^0-9.-]/g, '')) : NaN;
  const grantState = signupGrantState(account.signupGrant);
  const hasActiveTrialCredit = Boolean(
    signedIn
    && !account.billingUnavailable
    && (
      grantState === 'active'
      || (grantState === 'unknown' && account.plan?.trim().toLowerCase() === 'free' && Number.isFinite(numericBalance) && numericBalance > 0)
    ),
  );
  const displayBalance = signedIn && rawBalance
    ? (rawBalance.startsWith('$') ? rawBalance : Number.isFinite(numericBalance) ? `$${numericBalance.toFixed(2)}` : `$${rawBalance}`)
    : '—';

  const handleTryFreeImage = () => {
    tracking.reportSettingsClick('account', 'nav_studio');
    if (openImageStudio) {
      openImageStudio();
      return;
    }
    writeWorkspaceHistory(new URL('/create/text-to-image', location.href));
  };

  const openBillingDestination = async (billing: 'plan' | 'recharge') => {
    if (topUpOpening) return;
    const entryId = tracking.newTrackingId();
    tracking.reportSettingsClick('account', billing === 'recharge' ? 'open_balance' : 'view_plans', {
      hook_id: 'settings_subscription',
      entry_id: entryId,
    });
    setTopUpOpening(true);
    try {
      await openPlansDialogWith({ hookId: 'settings_subscription', entryId, billing });
    } catch {
      const fallbackUrl = campaignPricingUrl(locale, productCampaignSource('header_pricing'), entryId, { studioId: 'settings', modality: 'all' });
      await openExternalUrl(fallbackUrl).catch(() => {
        showToast(t('Could not open billing page. Try again.'), 'error');
      });
    } finally {
      setTopUpOpening(false);
    }
  };

  return (
    <div className="om-account-metrics om-account-metrics-stacked">
      <div className="om-card om-account-plan-card">
        <div className="om-account-balance-main">
          <div className="om-account-balance-meta">
            <span className="om-muted">{t('Current plan')}</span>
            <h3 className="om-title">{signedIn && account.plan ? account.plan === 'free' ? t('Free plan') : account.plan : '—'}</h3>
            <p className="om-muted">{t(signedIn ? 'Managed by OpenDesign' : 'Sign in to view your plan')}</p>
          </div>
          <Button
            variant="plain"
            type="button"
            className="om-button om-account-topup-btn"
            data-primary
            data-testid="subscription-upgrade-btn"
            disabled={topUpOpening}
            onClick={() => void openBillingDestination('plan')}
          >
            <span>{t('Go to upgrade')}</span>
            <RemixIcon name="external-link-line" size={14} />
          </Button>
        </div>
      </div>
      <div className="om-card om-account-balance-card">
        <div className="om-account-balance-main">
          <div className="om-account-balance-meta">
            <span className="om-muted">{t('Available balance')}</span>
            <h3 className="om-title om-account-balance-value" data-testid="subscription-available-balance">
              {signedIn && account.balance != null ? formatBalance(account.balance) : displayBalance}
            </h3>
            <p className="om-muted">{t(signedIn ? 'Account credits in USD' : 'Sign in to view usage')}</p>
          </div>
          <Button
            variant="plain"
            type="button"
            className="om-button om-account-topup-btn"
            data-primary
            data-testid="subscription-topup-btn"
            disabled={topUpOpening}
            onClick={() => void openBillingDestination('recharge')}
          >
            <span>{t('Go to top up')}</span>
            <RemixIcon name="external-link-line" size={14} />
          </Button>
        </div>
        {hasActiveTrialCredit && (
          <Button
            variant="plain"
            type="button"
            className="om-account-bonus-strip"
            data-testid="subscription-login-bonus-cta"
            onClick={handleTryFreeImage}
          >
            <RemixIcon name="sparkling-fill" size={14} className="om-account-bonus-icon" />
            <span className="om-account-bonus-copy">{t('Sign-in trial credit granted,')}</span>
            <span className="om-account-bonus-link">
              <span>{t('Generate images for free')}</span>
              <RemixIcon name="arrow-right-line" size={14} className="om-account-bonus-arrow" />
            </span>
          </Button>
        )}
      </div>
    </div>
  );
}
