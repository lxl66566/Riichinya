import { describe, expect, it } from 'vitest';

import { createHandHistory } from './hand-history';
import { defaultRuleOptions } from './input-state';
import { appendTiles } from './input/hand-mutations';
import { createHandState } from './input/hand-state';

function emptyHand() {
  return createHandState('yonma', defaultRuleOptions());
}

describe('createHandHistory', () => {
  it('walks back and forth through multiple edits', () => {
    const committed: string[][] = [];
    const history = createHandHistory({
      initial: emptyHand(),
      onCommit: state => {
        committed.push(state.closedTiles);
      },
    });
    const one = appendTiles(history.value(), ['1m']);
    const two = appendTiles(one, ['2m']);
    const three = appendTiles(two, ['3m']);
    history.set(one);
    history.set(two);
    history.set(three);

    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    history.undo();
    expect(history.value().closedTiles).toEqual(['1m', '2m']);
    history.undo();
    expect(history.value().closedTiles).toEqual(['1m']);
    history.redo();
    expect(history.value().closedTiles).toEqual(['1m', '2m']);
    history.redo();
    expect(history.value().closedTiles).toEqual(['1m', '2m', '3m']);
    expect(history.canRedo()).toBe(false);

    // Every state that became current, including undo results, was committed.
    expect(committed).toEqual([
      ['1m'],
      ['1m', '2m'],
      ['1m', '2m', '3m'],
      ['1m', '2m'],
      ['1m'],
      ['1m', '2m'],
      ['1m', '2m', '3m'],
    ]);
  });

  it('drops the redo stack once a new edit lands', () => {
    const history = createHandHistory({
      initial: emptyHand(),
      onCommit: () => undefined,
    });
    history.set(appendTiles(history.value(), ['1m']));
    history.set(appendTiles(history.value(), ['2m']));
    history.undo();
    history.set(appendTiles(history.value(), ['9s']));

    expect(history.canRedo()).toBe(false);
    history.undo();
    expect(history.value().closedTiles).toEqual(['1m']);
  });

  it('treats an identical state as no edit', () => {
    const history = createHandHistory({
      initial: emptyHand(),
      onCommit: () => undefined,
    });
    history.set(appendTiles(history.value(), ['1m']));
    history.set(appendTiles(emptyHand(), ['1m']));

    history.undo();
    expect(history.value().closedTiles).toEqual([]);
    expect(history.canUndo()).toBe(false);
  });

  it('replaces the state and drops both stacks on reset', () => {
    const committed: string[][] = [];
    const history = createHandHistory({
      initial: emptyHand(),
      onCommit: state => {
        committed.push(state.closedTiles);
      },
    });
    history.set(appendTiles(history.value(), ['1m']));
    history.set(appendTiles(history.value(), ['2m']));
    history.undo();
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(true);

    const restored = appendTiles(emptyHand(), ['9s']);
    history.reset(restored);

    expect(history.value().closedTiles).toEqual(['9s']);
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
    expect(committed.at(-1)).toEqual(['9s']);
  });

  it('caps the undo depth and ignores an empty stack', () => {
    const history = createHandHistory({
      initial: emptyHand(),
      onCommit: () => undefined,
    });
    history.undo();
    history.redo();
    expect(history.value().closedTiles).toEqual([]);

    for (let count = 1; count <= 120; count += 1) {
      history.set({
        ...emptyHand(),
        closedTiles: [count % 2 === 0 ? '1m' : '2m'],
      });
    }
    let steps = 0;
    while (history.canUndo()) {
      history.undo();
      steps += 1;
    }
    expect(steps).toBe(100);
  });
});
