import { Index, Show, createSignal, untrack, type JSX } from 'solid-js';

import Button from '../../components/ui/Button';
import Dialog from '../../components/ui/Dialog';
import SegmentedControl, {
  type SegmentedOption,
} from '../../components/ui/SegmentedControl';
import type { RuleKind } from '../../core/types';
import {
  createSession,
  RULE_PLAYER_COUNT,
  type Session,
} from '../../store/sessions';
import { getSettingsStore } from '../../store/settings';
import { parseIntegerInput } from './deltas';
import { PointsField, TextField } from './Fields';
import { seedSessionForm, sessionPresetFields } from './session-form';

const RULE_OPTIONS: readonly SegmentedOption<RuleKind>[] = [
  { label: '四麻', value: 'yonma' },
  { label: '三麻', value: 'sanma' },
];

export interface SessionCreateDialogProps {
  existingCount: number;
  onClose: () => void;
  onCreated: (session: Session) => void;
}

/** Creates a table with the 雀魂 preset and lets the host fine-tune it. */
function SessionCreateDialog(props: SessionCreateDialogProps): JSX.Element {
  // The default rule of the settings page decides the table type and preset.
  const initialRule = getSettingsStore().value().rule;
  const seed = seedSessionForm(
    initialRule,
    untrack(() => props.existingCount),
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

  const applyRule = (next: RuleKind) => {
    setRule(next);
    const preset = sessionPresetFields(next);
    setStartScore(preset.startScore);
    setReturnScore(preset.returnScore);
    setUmaTexts(preset.uma);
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
      setError('请填写对局名称');
      return;
    }
    const names = playerNames()
      .slice(0, playerCount())
      .map(playerName => playerName.trim());
    if (names.some(playerName => playerName === '')) {
      setError('请填写所有玩家名称');
      return;
    }
    if (new Set(names).size !== names.length) {
      setError('玩家名称不能重复');
      return;
    }
    const startScoreValue = parseIntegerInput(startScore());
    if (startScoreValue === undefined || startScoreValue <= 0) {
      setError('起手分数必须是正整数');
      return;
    }
    const returnScoreValue = parseIntegerInput(returnScore());
    if (returnScoreValue === undefined || returnScoreValue <= 0) {
      setError('返点必须是正整数');
      return;
    }
    const uma: number[] = [];
    for (const text of umaTexts().slice(0, playerCount())) {
      const value = parseIntegerInput(text);
      if (value === undefined) {
        setError('马点必须是整数');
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
            取消
          </Button>
          <Button onClick={submit}>创建</Button>
        </>
      }
      onClose={props.onClose}
      open
      title="新建对局"
    >
      <div class="game-form">
        <TextField
          label="对局名称"
          onChange={setName}
          placeholder="例如 周五牌局"
          value={name()}
        />
        <div class="game-field">
          <span class="game-field-label">规则</span>
          <SegmentedControl
            label="规则"
            onChange={applyRule}
            options={RULE_OPTIONS}
            value={rule()}
          />
        </div>
        <div class="game-field-row">
          <Index each={playerNames().slice(0, playerCount())}>
            {(playerName, seat) => (
              <TextField
                label={`玩家 ${String(seat + 1)}`}
                onChange={value => {
                  updatePlayerName(seat, value);
                }}
                placeholder={`玩家${String(seat + 1)}`}
                value={playerName()}
              />
            )}
          </Index>
        </div>
        <div class="game-field-row">
          <PointsField
            label="起手分数"
            onChange={setStartScore}
            value={startScore()}
          />
          <PointsField
            label="返点"
            onChange={setReturnScore}
            value={returnScore()}
          />
        </div>
        <div class="game-field">
          <span class="game-field-label">马点（千点）</span>
          <div class="game-field-row">
            <Index each={umaTexts().slice(0, playerCount())}>
              {(uma, rank) => (
                <PointsField
                  label={`${String(rank + 1)}位`}
                  onChange={value => {
                    updateUma(rank, value);
                  }}
                  value={uma()}
                />
              )}
            </Index>
          </div>
        </div>
        <p class="game-form-hint">
          默认桌型与数值来自设置里的默认规则，可在此切换；之后仍可随时改分。
        </p>
        <Show when={error() !== ''}>
          <p class="game-form-error">{error()}</p>
        </Show>
      </div>
    </Dialog>
  );
}

export default SessionCreateDialog;
