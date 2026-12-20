import {
  createEffect,
  createSignal,
  For,
  onCleanup,
  Show,
  untrack,
  type JSX,
} from 'solid-js';

import { LOCALE_LABELS, LOCALES, type Locale } from '../../i18n/locale';
import { useMessages } from '../../i18n/use-messages';
import { getSettingsStore } from '../../store/settings';
import { cx } from './cx';

const MENU_GAP = 6;
const VIEWPORT_MARGIN = 8;

/**
 * Language of the UI; the choice is persisted with the other settings.
 *
 * A popup menu over a native `<select>` because the platform-rendered dropdown
 * ignores the theme tokens. The trigger keeps the languages glyph so the header
 * does not need to spell the choice out.
 */
function LanguageSwitch(props: { class?: string }): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  const [open, setOpen] = createSignal(false);
  let root: HTMLDivElement | undefined;
  let trigger: HTMLButtonElement | undefined;
  let menu: HTMLDivElement | undefined;

  const options = (): HTMLButtonElement[] => [
    ...(menu?.querySelectorAll<HTMLButtonElement>('.ui-lang-option') ?? []),
  ];

  /**
   * The menu is wider than the trigger and must stay on screen: anchor its right
   * edge to the trigger, then clamp it into the viewport and flip it above the
   * trigger when there is no room below.
   */
  const placeMenu = (): void => {
    if (!trigger || !menu) {
      return;
    }
    const anchor = trigger.getBoundingClientRect();
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const maxLeft = Math.max(
      VIEWPORT_MARGIN,
      window.innerWidth - width - VIEWPORT_MARGIN,
    );
    menu.style.left = `${String(
      Math.min(Math.max(anchor.right - width, VIEWPORT_MARGIN), maxLeft),
    )}px`;
    const below = anchor.bottom + MENU_GAP;
    menu.style.top = `${String(
      below + height <= window.innerHeight - VIEWPORT_MARGIN
        ? below
        : Math.max(anchor.top - height - MENU_GAP, VIEWPORT_MARGIN),
    )}px`;
  };

  const close = (restoreFocus: boolean): void => {
    setOpen(false);
    if (restoreFocus) {
      trigger?.focus();
    }
  };

  const focusOption = (index: number): void => {
    const items = options();
    if (items.length === 0) {
      return;
    }
    const wrapped = ((index % items.length) + items.length) % items.length;
    items[wrapped]?.focus({ preventScroll: true });
  };

  // Dismiss on any press outside the switch and on Escape; the menu is fixed to
  // the viewport, so it has to follow the trigger while the page scrolls.
  const onDocumentPointerDown = (event: PointerEvent): void => {
    if (event.target instanceof Node && root?.contains(event.target) !== true) {
      close(false);
    }
  };
  const onDocumentKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      close(true);
    }
  };

  createEffect(() => {
    if (!open()) {
      return;
    }
    placeMenu();
    const current = untrack(() => settings.value().locale);
    focusOption(LOCALES.indexOf(current));
    window.addEventListener('resize', placeMenu);
    window.addEventListener('scroll', placeMenu, true);
    document.addEventListener('pointerdown', onDocumentPointerDown);
    document.addEventListener('keydown', onDocumentKeyDown);
    onCleanup(() => {
      window.removeEventListener('resize', placeMenu);
      window.removeEventListener('scroll', placeMenu, true);
      document.removeEventListener('pointerdown', onDocumentPointerDown);
      document.removeEventListener('keydown', onDocumentKeyDown);
    });
  });

  const onMenuKeyDown = (event: KeyboardEvent): void => {
    const items = options();
    const current = items.findIndex(item => item === document.activeElement);
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        focusOption(current + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        focusOption(current - 1);
        break;
      case 'End':
        event.preventDefault();
        focusOption(items.length - 1);
        break;
      case 'Home':
        event.preventDefault();
        focusOption(0);
        break;
      case 'Tab':
        // Focus the trigger before the browser tabs on, so unmounting the menu
        // does not drop the focus on the body.
        close(true);
        break;
      default:
        break;
    }
  };

  const choose = (locale: Locale): void => {
    settings.setLocale(locale);
    close(true);
  };

  return (
    <div
      class={cx('inline-flex w-fit', props.class)}
      ref={node => {
        root = node;
      }}
    >
      <button
        aria-expanded={open()}
        aria-haspopup="menu"
        aria-label={t().localeSwitchLabel}
        class="ui-lang-trigger"
        onClick={() => {
          if (open()) {
            close(false);
            return;
          }
          setOpen(true);
        }}
        ref={node => {
          trigger = node;
        }}
        type="button"
      >
        <span aria-hidden="true" class="i-lucide-languages h-4 w-4" />
        <span>{LOCALE_LABELS[settings.value().locale]}</span>
        <span
          aria-hidden="true"
          class={cx(
            'i-lucide-chevron-down h-3.5 w-3.5 transition-transform',
            open() ? 'rotate-180' : undefined,
          )}
        />
      </button>
      <Show when={open()}>
        <div
          aria-label={t().localeSwitchLabel}
          class="ui-lang-menu"
          onKeyDown={onMenuKeyDown}
          ref={node => {
            menu = node;
          }}
          role="menu"
        >
          <For each={LOCALES}>
            {locale => (
              <button
                aria-checked={settings.value().locale === locale}
                class="ui-lang-option"
                onClick={() => {
                  choose(locale);
                }}
                role="menuitemradio"
                type="button"
              >
                <span>{LOCALE_LABELS[locale]}</span>
                <Show when={settings.value().locale === locale}>
                  <span aria-hidden="true" class="i-lucide-check h-4 w-4" />
                </Show>
              </button>
            )}
          </For>
        </div>
      </Show>
    </div>
  );
}

export default LanguageSwitch;
