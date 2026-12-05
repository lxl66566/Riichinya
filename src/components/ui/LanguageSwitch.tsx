import { type JSX } from 'solid-js';

import { LOCALE_LABELS, LOCALES, type Locale } from '../../i18n/locale';
import { useMessages } from '../../i18n/use-messages';
import { getSettingsStore } from '../../store/settings';
import SegmentedControl from './SegmentedControl';

/** Language of the UI; the choice is persisted with the other settings. */
function LanguageSwitch(props: { class?: string }): JSX.Element {
  const settings = getSettingsStore();
  const t = useMessages();
  return (
    <SegmentedControl<Locale>
      class={props.class}
      label={t().localeSwitchLabel}
      onChange={locale => {
        settings.setLocale(locale);
      }}
      options={LOCALES.map(locale => ({
        label: LOCALE_LABELS[locale],
        value: locale,
      }))}
      value={settings.value().locale}
    />
  );
}

export default LanguageSwitch;
