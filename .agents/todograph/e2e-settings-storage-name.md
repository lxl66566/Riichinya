---
id: e2e-settings-storage-name
description: Export SETTINGS_STORAGE_NAME and import it in e2e/game.spec.ts to drop the 'settings' literal
status: open
priority: 3
type: task
tags: [storage, e2e]
created_at: 2026-12-20T17:01:54.9482336Z
updated_at: 2026-12-20T17:02:07.6324818Z
---
sessions and dropped sessions export SESSIONS_STORAGE_NAME and DROPPED_SESSIONS_STORAGE_NAME and e2e imports them, while the settings storage name is a bare 'settings' literal in src/store/settings.ts and e2e/game.spec.ts builds the key with storageKey('settings').

Next slice: export SETTINGS_STORAGE_NAME from src/store/settings.ts, use it in createSettingsStore, and import it in e2e/game.spec.ts instead of the literal.