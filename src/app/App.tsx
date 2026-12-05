import { createEffect, For, type JSX } from 'solid-js';

import LanguageSwitch from '../components/ui/LanguageSwitch';
import { LOCALE_TAGS } from '../i18n/locale';
import { useMessages } from '../i18n/use-messages';
import CalculatorPage from '../pages/calculator/CalculatorPage';
import GamePage from '../pages/game/GamePage';
import ReferencePage from '../pages/reference/ReferencePage';
import SettingsPage from '../pages/settings/SettingsPage';
import { getSettingsStore } from '../store/settings';
import { createRoute, ROUTES, routeHash } from './router';

const NAV_LABEL = '主导航';

function App(): JSX.Element {
  const { route } = createRoute();
  const settings = getSettingsStore();
  const t = useMessages();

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
    <div class="app-shell">
      <header class="app-header">
        <div class="app-header-inner">
          <h1 class="app-title">{t().appTitle}</h1>
          <nav aria-label={NAV_LABEL} class="app-nav">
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

      <main class="app-main">
        <div class="app-container">
          {route() === 'calculator' && <CalculatorPage />}
          {route() === 'game' && <GamePage />}
          {route() === 'reference' && <ReferencePage />}
          {route() === 'settings' && <SettingsPage />}
        </div>
      </main>

      <nav
        aria-label={NAV_LABEL}
        class="app-tabbar"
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
      </nav>
    </div>
  );
}

export default App;
