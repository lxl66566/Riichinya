import { createEffect, For, Show, type JSX } from 'solid-js';

import LanguageSwitch from '../components/ui/LanguageSwitch';
import UpdateBanner from '../components/ui/UpdateBanner';
import { LOCALE_TAGS } from '../i18n/locale';
import { useMessages } from '../i18n/use-messages';
import CalculatorPage from '../pages/calculator/CalculatorPage';
import { calculatorDraftWriteFailed } from '../pages/calculator/input-state';
import GamePage from '../pages/game/GamePage';
import ReferencePage from '../pages/reference/ReferencePage';
import SettingsPage from '../pages/settings/SettingsPage';
import { getSessionsStore } from '../store/sessions';
import { getSettingsStore } from '../store/settings';
import { createRoute, ROUTES, routeHash, type RouteId } from './router';

function App(): JSX.Element {
  const { route } = createRoute();
  const settings = getSettingsStore();
  const sessions = getSessionsStore();
  const t = useMessages();
  let mainElement: HTMLElement | undefined;
  let lastRoute: RouteId | undefined;

  createEffect(() => {
    const current = route();
    if (lastRoute !== undefined && lastRoute !== current) {
      // Hash navigation has no element to scroll to, so the next page would
      // keep the previous offset; reset the view and hand focus to the page.
      window.scrollTo(0, 0);
      mainElement?.focus({ preventScroll: true });
    }
    lastRoute = current;
  });

  createEffect(() => {
    // The calculator route is the product entry point and keeps the bare app
    // title; deeper routes prefix their page name for history and bookmarks.
    document.title =
      route() === 'calculator'
        ? t().appTitle
        : `${t().nav(route())} · ${t().appTitle}`;
    document.documentElement.lang = LOCALE_TAGS[settings.value().locale];
  });

  return (
    <div class="app-shell flex min-h-dvh flex-col">
      <header class="app-header sticky top-0 z-10 hidden h-[var(--header-h)] border-b border-[var(--border)] bg-[var(--surface-raised)] min-[720px]:block">
        <div class="mx-auto flex h-full w-full max-w-[var(--shell-max-w)] items-center gap-6 px-4">
          <h1 class="text-[17px] font-bold tracking-[0.02em] whitespace-nowrap">
            {t().appTitle}
          </h1>
          <nav aria-label={t().navAria} class="flex gap-1">
            <For each={ROUTES}>
              {item => (
                <a
                  aria-current={route() === item.id ? 'page' : undefined}
                  class="app-nav-link"
                  href={routeHash(item.id)}
                >
                  {t().nav(item.id)}
                </a>
              )}
            </For>
          </nav>
          <LanguageSwitch class="ml-auto" />
        </div>
      </header>

      <main
        class="flex-1 pb-[calc(var(--tabbar-h)+var(--safe-bottom))] outline-none min-[720px]:pb-0"
        ref={node => {
          mainElement = node;
        }}
        tabIndex={-1}
      >
        <div class="mx-auto w-full max-w-[var(--shell-max-w)] p-4 px-3 min-[720px]:px-4 min-[720px]:py-6">
          <UpdateBanner class="mb-3" />
          {/* A failed write outlives the page, so the banner has no dismiss; it
              clears itself when a later write succeeds. */}
          <Show
            when={
              settings.lastWriteFailed() ||
              sessions.lastWriteFailed() ||
              calculatorDraftWriteFailed()
            }
          >
            <p
              class="mb-3 rounded-[var(--radius-md)] border border-[var(--danger)] bg-[var(--danger-soft)] px-3 py-2 text-[13px] text-[var(--danger)]"
              role="alert"
            >
              {t().storageWriteFailed}
            </p>
          </Show>
          {route() === 'calculator' && <CalculatorPage />}
          {route() === 'game' && <GamePage />}
          {route() === 'reference' && <ReferencePage />}
          {route() === 'settings' && <SettingsPage />}
        </div>
      </main>

      <nav
        aria-label={t().navAria}
        class="app-tabbar fixed inset-x-0 bottom-0 z-10 grid justify-items-center gap-1 border-t border-[var(--border)] bg-[var(--surface-raised)] px-2 pt-1.5 pb-[calc(6px+var(--safe-bottom))] shadow-[var(--shadow-sm)] min-[720px]:hidden"
      >
        <div
          class="grid w-full gap-1"
          style={{
            // One column per route; the shell stylesheet fixes the bar height, so
            // a wrapped row would hide page content behind it.
            'grid-template-columns': `repeat(${String(ROUTES.length)}, minmax(0, 1fr))`,
          }}
        >
          <For each={ROUTES}>
            {item => (
              <a
                aria-current={route() === item.id ? 'page' : undefined}
                class="app-tabbar-link"
                href={routeHash(item.id)}
              >
                {t().nav(item.id)}
              </a>
            )}
          </For>
        </div>
      </nav>
    </div>
  );
}

export default App;
