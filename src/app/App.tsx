import { type JSX, For } from 'solid-js';

import CalculatorPage from '../pages/calculator/CalculatorPage';
import GamePage from '../pages/game/GamePage';
import ReferencePage from '../pages/reference/ReferencePage';
import { createRoute, ROUTES } from './router';

function App(): JSX.Element {
  const { navigate, route } = createRoute();

  return (
    <div class="flex min-h-screen flex-col bg-gray-50 text-gray-900">
      <nav class="flex gap-1 border-b border-gray-200 p-2">
        <For each={ROUTES}>
          {item => (
            <button
              class="rounded px-3 py-1.5 text-sm"
              classList={{ 'bg-gray-900 text-white': route() === item.id }}
              onClick={() => {
                navigate(item.id);
              }}
              type="button"
            >
              {item.label}
            </button>
          )}
        </For>
      </nav>
      <main class="flex-1 p-2">
        {route() === 'calculator' && <CalculatorPage />}
        {route() === 'game' && <GamePage />}
        {route() === 'reference' && <ReferencePage />}
      </main>
    </div>
  );
}

export default App;
