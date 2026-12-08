---
name: english-grammar-check
description: Proofread and fix every English line in locales.json before any translation. Run automatically as step 1 of the game-translation skill.
---

# english-grammar-check

- **When:** always, automatically, before translating. Never translate unchecked English.
- **Scope:** every value in `locales/locales.json` → `"en"` (strings and array items).
- **Fix:** grammar, spelling, punctuation, capitalisation, articles, tense, subject–verb agreement. Keep meaning, tone and child-friendly simplicity.
- **Never change:** keys, placeholders like `{targetValue}`, numbers, math terms, line breaks.
- **VO:** if a fixed line has a voice-over clip, flag it for re-recording; do not call ElevenLabs.
- **Notify user:** list each change as `key: "old" → "new"`, or "No grammar issues found." Then continue translating.
