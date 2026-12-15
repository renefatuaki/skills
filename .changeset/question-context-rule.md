---
"forge": patch
---

A question no longer fails with a hook error when text stands before it. Claude Code now records the text before a tool call as a thinking block, so the `check-question-text.mts` hook found no text and denied almost every question. The hook is gone. The SessionStart hook hands every session the rule instead. The facts and research a decision needs come as text before the question, and each question opens with one line of context.
