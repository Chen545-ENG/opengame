import { useState, type MouseEvent } from 'react';
import { Button } from 'open-design-ui/button';
import { useI18n } from '../i18n/I18n';
import { RemixIcon } from '../icons/RemixIcons';
import { triggerLoginBonusSignIn } from './directSignIn';
import { useAccountSummary } from './AccountSettings';
import type { CreativePage } from './exploreTracking';
import { newTrackingId } from './reporting';
import { trackMotion } from './tracking';
import styles from './SidebarLoginBonusCard.module.css';

export function SidebarLoginBonusCard({
  trackingPage,
  openAccount,
}: {
  trackingPage: CreativePage;
  openAccount: () => void;
}) {
  const { t } = useI18n();
  const { account, refresh: refreshAccount } = useAccountSummary();
  const [busy, setBusy] = useState(false);

  const signedOut = Boolean(account && account.state !== 'signed-in');
  if (!signedOut || !account) return null;

  const authorizing = account?.state === 'authorizing';
  const syncing = Boolean(authorizing && account?.syncing);

  async function handleStart(event: MouseEvent) {
    const interactionMethod = event.detail === 0 ? 'keyboard' : 'pointer';
    if (authorizing) {
      await triggerLoginBonusSignIn({
        account,
        attribution: { hookId: 'header_signin', entryId: account.signInEntryId ?? newTrackingId() },
        refreshAccount,
        onFallback: openAccount,
      });
      return;
    }
    const entryId = newTrackingId();
    void trackMotion('ui_click', {
      page_name: trackingPage,
      area: 'header',
      element: 'start_sign_in',
      hook_id: 'header_signin',
      entry_id: entryId,
      interaction_method: interactionMethod,
    });
    setBusy(true);
    try {
      await triggerLoginBonusSignIn({
        account,
        attribution: { hookId: 'header_signin', entryId },
        refreshAccount,
        onFallback: openAccount,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className={styles.card}
      aria-label={t('Sign in for ~5 free images')}
      data-testid="sidebar-login-bonus-card"
    >
      <div className={styles.body}>
        <h3 className={styles.title}>{t('Sign in for ~5 free images')}</h3>
        <p className={styles.subtitle}>
          {t('Supports GPT Image 2.6, Seedream and more')}
        </p>
      </div>
      <Button
        variant="plain"
        type="button"
        className={styles.cta}
        disabled={busy || syncing}
        onClick={event => void handleStart(event)}
      >
        <span>{t(syncing ? 'Finishing sign-in' : authorizing ? 'Signing in…' : 'Go to sign in')}</span>
        <RemixIcon name="arrow-right-line" size={13} className={styles.ctaArrow} />
      </Button>
    </section>
  );
}

export function SidebarLoginBonusSlot({
  visible,
  trackingPage,
  openAccount,
  onPointerEnter,
}: {
  visible: boolean;
  trackingPage: CreativePage;
  openAccount: () => void;
  onPointerEnter?: () => void;
}) {
  if (!visible) return null;
  return (
    <div className="om-app-sidebar-bonus" onPointerEnter={onPointerEnter}>
      <SidebarLoginBonusCard trackingPage={trackingPage} openAccount={openAccount} />
    </div>
  );
}

export function FloatingLoginBonusOverlay({
  visible,
  hasTopBar,
  trackingPage,
  openAccount,
}: {
  visible: boolean;
  hasTopBar: boolean;
  trackingPage: CreativePage;
  openAccount: () => void;
}) {
  if (!visible) return null;
  return (
    <div className="om-app-floating-login-bonus" data-has-top-bar={hasTopBar || undefined}>
      <SidebarLoginBonusCard trackingPage={trackingPage} openAccount={openAccount} />
    </div>
  );
}
