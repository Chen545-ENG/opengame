// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Model, ProviderState } from '../../../shared/gateway';
import { I18nProvider } from '../i18n/I18n';
import { CreationModelPicker } from './GenerationModelPickers';

describe('CreationModelPicker locked account model gating', () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });

  afterEach(async () => {
    await act(async () => { root.unmount(); });
    host.remove();
  });

  it('invokes onLockedModelClick instead of onChoose in video-hero layout for locked account models', async () => {
    const onChoose = vi.fn();
    const onLockedModelClick = vi.fn();

    const lockedVideoModel: Model = {
      id: 'account:seedance-2-5',
      provider: 'account',
      modelId: 'seedance-2-5',
      label: 'SeeDance 2.5',
      modality: 'video',
      mode: 'text-to-video',
      source: 'builtin',
    };
    const providers: ProviderState[] = [
      {
        id: 'account',
        label: 'OpenDesign',
        available: true,
        configured: true,
        credentialSource: 'account',
        mediaEntitlement: 'not-included',
        plan: 'free',
        entitledModelIds: [],
      },
    ];

    await act(async () => {
      root.render(
        <I18nProvider>
          <CreationModelPicker
            models={[lockedVideoModel]}
            providers={providers}
            selected={lockedVideoModel}
            modelHeading={<span>Model</span>}
            disabled={false}
            accountPrompt="upgrade"
            layout="video-hero"
            onChoose={onChoose}
            onLockedModelClick={onLockedModelClick}
          />
        </I18nProvider>,
      );
    });

    const trigger = host.querySelector<HTMLButtonElement>('button[aria-label="Generation model"]');
    expect(trigger).not.toBeNull();
    await act(async () => { trigger!.click(); });

    const lockedOption = document.querySelector<HTMLButtonElement>('button[role="option"][data-locked="true"]');
    expect(lockedOption).not.toBeNull();
    await act(async () => { lockedOption!.click(); });

    expect(onLockedModelClick).toHaveBeenCalledWith(lockedVideoModel);
    expect(onChoose).not.toHaveBeenCalled();
  });
});
