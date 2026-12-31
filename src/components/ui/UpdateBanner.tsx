import { createSignal, onCleanup, onMount, Show, type JSX } from 'solid-js';
import { useRegisterSW } from 'virtual:pwa-register/solid';

import { useMessages } from '../../i18n/use-messages';
import Button from './Button';
import { cx } from './cx';

/** Update check period of a tab that stays open across deploys. */
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;
/** Time a parked worker gets to activate before the page reloads directly. */
const RELOAD_FALLBACK_MS = 4000;

interface RegisteredWorker {
  registration: ServiceWorkerRegistration;
  scriptUrl: string;
}

interface VersionManifest {
  id: string;
}

/**
 * Prompt for a deployed update. Importing the virtual module registers the
 * worker with `registerType: 'prompt'`, so a new build stays parked until the
 * user accepts the reload; nothing blocks the running page in the meantime.
 */
function UpdateBanner(props: { class?: string }): JSX.Element {
  const t = useMessages();
  const [reloading, setReloading] = createSignal(false);
  let worker: RegisteredWorker | undefined;
  // Set when version.json reports a build other than this page's; a wedged
  // worker cannot deliver it, so the reload drops the registration.
  let foreignBuild = false;

  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW: (scriptUrl, registration) => {
      worker = registration ? { registration, scriptUrl } : undefined;
    },
  });

  /**
   * Asks the browser for a new worker and compares the deployed build id with
   * the page's own. The worker script is fetched first because a registration
   * update alone may reuse the cached script; the id check needs no waiting
   * worker, so a wedged browser still prompts. Failures are expected offline
   * and only delay the next check.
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
    void fetch(scriptUrl, { cache: 'no-store' })
      .then(response =>
        response.status === 200 ? registration.update() : null,
      )
      .catch(() => null);
    void fetch('version.json', { cache: 'no-store' })
      .then(response => (response.ok ? response.json() : null))
      .then((manifest: VersionManifest | null) => {
        if (manifest === null || typeof manifest.id !== 'string') {
          return;
        }
        foreignBuild = manifest.id !== __BUILD_ID__;
        if (foreignBuild) {
          setNeedRefresh(true);
        }
      })
      .catch(() => null);
  };

  /**
   * Activates the parked worker; the `controlling` event reloads first when the
   * activation lands. A registration without a waiting worker loses the update
   * (another tab activated it, the download is still running, or it was
   * dropped), so the page clears the stale prompt and reloads; when the server
   * is known to serve another build and no worker is in flight, the
   * registration is dropped too, or the reload would re-serve the stale
   * precache. The fallback reload keeps a worker that never reports control
   * from leaving the button inert.
   */
  const reload = (): void => {
    if (reloading()) {
      return;
    }
    const registration = worker?.registration;
    if (registration === undefined || registration.waiting === null) {
      setNeedRefresh(false);
      if (
        foreignBuild &&
        navigator.onLine &&
        registration !== undefined &&
        registration.installing === null
      ) {
        void registration.unregister().finally(() => {
          window.location.reload();
        });
        return;
      }
      window.location.reload();
      return;
    }
    setReloading(true);
    void updateServiceWorker();
    window.setTimeout(() => {
      window.location.reload();
    }, RELOAD_FALLBACK_MS);
  };

  onMount(() => {
    // A long-lived tab never re-requests the shell, so it learns about a deploy
    // only from these checks; returning online is when a missed check matters.
    const timer = setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);
    document.addEventListener('visibilitychange', checkForUpdate);
    window.addEventListener('online', checkForUpdate);
    onCleanup(() => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', checkForUpdate);
      window.removeEventListener('online', checkForUpdate);
    });
  });

  return (
    // The live region stays mounted: a region inserted together with its
    // content goes unannounced in some browsers.
    <div role="status">
      <Show when={needRefresh()}>
        <div
          class={cx(
            'ui-update-banner sticky top-0 z-10 flex flex-wrap items-center gap-3 rounded-[var(--radius-md)] border border-[var(--accent)] bg-[var(--accent-soft)] px-3 py-2 text-[13px] font-medium text-[var(--accent)] shadow-[var(--shadow-md)] min-[720px]:top-[var(--header-h)]',
            props.class,
          )}
        >
          <span class="min-w-0 flex-1">{t().updateAvailable}</span>
          <Button disabled={reloading()} onClick={reload}>
            {t().updateReload}
          </Button>
        </div>
      </Show>
    </div>
  );
}

export default UpdateBanner;
