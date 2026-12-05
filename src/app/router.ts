import { createSignal, onMount, type Accessor } from 'solid-js';

export type RouteId = 'calculator' | 'game' | 'reference' | 'settings';

export interface RouteItem {
  id: RouteId;
  label: string;
}

/** Product name, shared by `index.html`, the shell heading and `document.title`. */
export const APP_TITLE = '麻将算点器';

/** Entry route; the bare hash and unknown hashes resolve here. */
export const DEFAULT_ROUTE: RouteId = 'calculator';

const ROUTE_ITEMS: Record<RouteId, RouteItem> = {
  calculator: { id: 'calculator', label: '点数计算' },
  game: { id: 'game', label: '对局记分' },
  reference: { id: 'reference', label: '役种与点数表' },
  settings: { id: 'settings', label: '设置' },
};

/** Navigation order. */
export const ROUTES: readonly RouteItem[] = [
  ROUTE_ITEMS.calculator,
  ROUTE_ITEMS.game,
  ROUTE_ITEMS.reference,
  ROUTE_ITEMS.settings,
];

/** Hash routing keeps the build deployable on GitHub Pages without 404 rewrites. */
export function createRoute(): {
  navigate: (id: RouteId) => void;
  route: Accessor<RouteId>;
} {
  const [route, setRoute] = createSignal<RouteId>(
    routeFromHash(window.location.hash),
  );

  onMount(() => {
    const onHashChange = () => setRoute(routeFromHash(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => {
      window.removeEventListener('hashchange', onHashChange);
    };
  });

  const navigate = (id: RouteId) => {
    window.location.hash = routeHash(id);
  };

  return { navigate, route };
}

export function routeFromHash(hash: string): RouteId {
  const id = hash.replace(/^#\/?/, '').split('/')[0] ?? '';
  return isRouteId(id) ? id : DEFAULT_ROUTE;
}

/** Hash href of a route, used directly by the navigation links. */
export function routeHash(id: RouteId): string {
  return `#/${id}`;
}

export function routeItem(id: RouteId): RouteItem {
  return ROUTE_ITEMS[id];
}

function isRouteId(value: string): value is RouteId {
  return Object.hasOwn(ROUTE_ITEMS, value);
}
