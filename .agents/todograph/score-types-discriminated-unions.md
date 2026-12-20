---
id: score-types-discriminated-unions
description: Split ScoreInterpretation/ScoreResult into discriminated unions, type ValidationParams per code, share const tuples, unify winningTileSet
status: open
priority: 3
type: task
tags: [core, cleanup]
created_at: 2026-12-20T17:01:45.9068766Z
updated_at: 2026-12-20T17:01:45.9068766Z
---
Remaining P3-7 typing scope: ScoreInterpretation has isStandardHand plus optional groups/pair/tiles, and ScoreResult has valid plus optional best, so consumers keep guarding fields that a valid reading always carries. ValidationParams is Record<string, number | string>, so misspelled params compile and render empty. Direction, RuleKind, WinMethod, RuleOptions and winningTileSet repeat hand-written literals across core, store and draft schemas; RuleOptions mirrors the library Ruleset by hand. winningTileSet also defaults differently: core treats an absent flag as set, the UI infers it from closedTiles.

Next slice: split ScoreInterpretation (standard/non-standard) and ScoreResult (valid/invalid) into discriminated unions keeping field names, add a typed parameter map per ValidationCode, derive shared types from as-const tuples reused by the valibot schemas, bind RuleOptions to the library type, and unify the winningTileSet contract.