import { onCleanup, onMount, Show, type JSX } from 'solid-js';
import { useRegisterSW } from 'virtual:pwa-register/solid';

import { useMessages } from '../../i18n/use-messages';
import Button from './Button';
import { cx } from './cx';

/** Update check period of a tab that stays open across deploys. */
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

interface RegisteredWorker {
  registration: ServiceWorkerRegistration;
  scriptUrl: string;
}

/**
 * Prompt for a deployed update. Importing the virtual module registers the
 * worker with `registerType: 'prompt'`, so a new build stays parked until the
 * user accepts the reload; nothing blocks the running page in the meantime.
 */
function UpdateBanner(props: { class?: string }): JSX.Element {
  const t = useMessages();
  let worker: RegisteredWorker | undefined;

  const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW: (scriptUrl, registration) => {
      worker = registration ? { registration, scriptUrl } : undefined;
    },
  });

  /**
   * Asks the browser for a new worker. A registration update alone may reuse
   * the cached worker script, so the script is fetched first; failures are
   * expected offline and only delay the next check.
   */
  const checkForUpdate = (): void => {
    if (
      document.visibilityState !== 'visible' ||
      !worker ||
      !navigator.onLine
    ) {
      return;
    }
    const { registration, scriptUrl } = worker;
    void fetch(scriptUrl, { cache: 'no-store', headers: { cache: 'no-store' } })
      .then(response =>
        response.status === 200 ? registration.update() : null,
      )
      .catch(() => null);
  };

  onMount(() => {
    // A long-lived tab never re-requests the shell, so it learns about a deploy
    // only from these checks.
    const timer = setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', checkForUpdate);
    onCleanup(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkForUpdate);
    });
  });

  return (
    <Show when={needRefresh[0]()}>
      <div
        class={cx(
          'flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-sunken)] px-3 py-2 text-[13px]',
          props.class,
        )}
        role="status"
      >
        <span class="min-w-0 flex-1">{t().updateAvailable}</span>
        <Button
          onClick={() => {
            void updateServiceWorker();
          }}
          size="sm"
        >
          {t().updateReload}
        </Button>
      </div>
    </Show>
  );
}

export default UpdateBanner;
