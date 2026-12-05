import { createSignal, onMount, type Accessor } from 'solid-js';

export type RouteId = 'calculator' | 'game' | 'reference';

export const ROUTES: readonly { id: RouteId; label: string }[] = [
  { id: 'calculator', label: '点数计算' },
  { id: 'game', label: '对局记分' },
  { id: 'reference', label: '役种与点数表' },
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
    window.location.hash = `#/${id}`;
  };

  return { navigate, route };
}

export function routeFromHash(hash: string): RouteId {
  const id = hash.replace(/^#\/?/, '').split('/')[0];
  return ROUTES.find(route => route.id === id)?.id ?? 'calculator';
}
