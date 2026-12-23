import {
  Index,
  Show,
  createMemo,
  createSignal,
  untrack,
  type JSX,
} from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import Hint from '../../components/ui/Hint';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import type { RuleKind } from '../../core/types';
import { useMessages } from '../../i18n/use-messages';
import {
  createSession,
  RULE_PLAYER_COUNT,
  type Session,
  settlementDrift,
} from '../../store/sessions';
import { getSettingsStore } from '../../store/settings';
import { parseIntegerInput, signedPoints } from './deltas';
import { PointsField, TextField } from './Fields';
import { parseSettlementFields, seedSessionForm } from './session-form';
import { switchRuleFields } from './session-rule-fields';

export interface SessionCreateDialogProps {
  existingCount: number;
  onClose: () => void;
  onCreated: (session: Session) => void;
}

/** Creates a table with the 雀魂 preset and lets the host fine-tune it. */
function SessionCreateDialog(props: SessionCreateDialogProps): JSX.Element {
  const t = useMessages();
  const ruleOptions = createMemo<readonly SegmentedOption<RuleKind>[]>(() => [
    { label: t().ruleName('yonma'), value: 'yonma' },
    { label: t().ruleName('sanma'), value: 'sanma' },
  ]);
  // The default rule of the settings page decides the table type and preset.
  const initialRule = getSettingsStore().value().rule;
  const seed = seedSessionForm(
    initialRule,
    untrack(() => props.existingCount),
    untrack(() => t()),
  );
  const [rule, setRule] = createSignal<RuleKind>(initialRule);
  const [name, setName] = createSignal(seed.name);
  const [playerNames, setPlayerNames] = createSignal<string[]>(
    seed.playerNames,
  );
  const [startScore, setStartScore] = createSignal(seed.startScore);
  const [returnScore, setReturnScore] = createSignal(seed.returnScore);
  const [umaTexts, setUmaTexts] = createSignal<string[]>(seed.uma);
  const [error, setError] = createSignal('');

  const playerCount = () => RULE_PLAYER_COUNT[rule()];
  const fieldRowClass = (): string =>
    rule() === 'sanma' ? 'game-field-row--three' : 'game-field-row';

  // Warns instead of blocking: a host may deliberately run an uneven table.
  const drift = createMemo(() => {
    const table = parseSettlementFields(
      { returnScore: returnScore(), startScore: startScore(), uma: umaTexts() },
      playerCount(),
    );
    return table === undefined ? 0 : settlementDrift(table);
  });

  const applyRule = (next: RuleKind) => {
    const fields = switchRuleFields(
      {
        returnScore: returnScore(),
        startScore: startScore(),
        uma: umaTexts(),
      },
      rule(),
      next,
    );
    setRule(next);
    setStartScore(fields.startScore);
    setReturnScore(fields.returnScore);
    setUmaTexts(fields.uma);
  };

  const updatePlayerName = (seat: number, value: string) => {
    setPlayerNames(previous =>
      previous.map((current, index) => (index === seat ? value : current)),
    );
  };

  const updateUma = (seat: number, value: string) => {
    setUmaTexts(previous =>
      previous.map((current, index) => (index === seat ? value : current)),
    );
  };

  const submit = () => {
    const sessionName = name().trim();
    if (sessionName === '') {
      setError(t().sessionNameRequired);
      return;
    }
    const names = playerNames()
      .slice(0, playerCount())
      .map(playerName => playerName.trim());
    if (names.some(playerName => playerName === '')) {
      setError(t().playerNamesRequired);
      return;
    }
    if (new Set(names).size !== names.length) {
      setError(t().playerNamesDuplicate);
      return;
    }
    const startScoreValue = parseIntegerInput(startScore());
    if (startScoreValue === undefined || startScoreValue <= 0) {
      setError(t().startScoreRequired);
      return;
    }
    const returnScoreValue = parseIntegerInput(returnScore());
    if (returnScoreValue === undefined || returnScoreValue <= 0) {
      setError(t().returnScoreRequired);
      return;
    }
    const uma: number[] = [];
    for (const text of umaTexts().slice(0, playerCount())) {
      const value = parseIntegerInput(text);
      if (value === undefined) {
        setError(t().umaIntegerRequired);
        return;
      }
      uma.push(value);
    }
    const session = createSession({
      name: sessionName,
      playerNames: names,
      rule: rule(),
    });
    props.onCreated({
      ...session,
      returnScore: returnScoreValue,
      startScore: startScoreValue,
      uma,
    });
  };

  return (
    <Dialog
      actions={
        <>
          <Button onClick={props.onClose} variant="ghost">
            {t().cancel}
          </Button>
          <Button type="submit">{t().create}</Button>
        </>
      }
      onClose={props.onClose}
      onSubmit={submit}
      open
      title={t().newSession}
    >
      <div class="game-form">
        <TextField
          label={t().sessionNameLabel}
          onChange={setName}
          placeholder={t().sessionNamePlaceholder}
          value={name()}
        />
        <div class="game-field">
          <span class="game-field-label">{t().rule}</span>
          <SegmentedControl
            label={t().rule}
            onChange={applyRule}
            options={ruleOptions()}
            value={rule()}
          />
        </div>
        <div class={fieldRowClass()}>
          <Index each={playerNames().slice(0, playerCount())}>
            {(playerName, seat) => (
              <TextField
                label={t().playerSeatLabel(seat + 1)}
                onChange={value => {
                  updatePlayerName(seat, value);
                }}
                placeholder={t().playerDefaultName(seat + 1)}
                value={playerName()}
              />
            )}
          </Index>
        </div>
        <div class="game-field-row">
          <PointsField
            label={t().startScoreField}
            onChange={setStartScore}
            value={startScore()}
          />
          <PointsField
            hint={t().returnScoreHint}
            label={t().returnScoreField}
            onChange={setReturnScore}
            value={returnScore()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">
            {t().umaThousandField}
            <Hint text={t().umaHint} />
          </span>
          <div class={fieldRowClass()}>
            <Index each={umaTexts().slice(0, playerCount())}>
              {(uma, rank) => (
                <PointsField
                  label={t().rankLabel(rank + 1)}
                  onChange={value => {
                    updateUma(rank, value);
                  }}
                  value={uma()}
                />
              )}
            </Index>
          </div>
        </div>
        <Show when={drift() !== 0}>
          <p class="text-[13px] text-[var(--danger)]">
            {t().tableSettlementWarning(signedPoints(drift()))}
          </p>
        </Show>
        <p class="game-form-hint">{t().createSessionHint}</p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default SessionCreateDialog;
