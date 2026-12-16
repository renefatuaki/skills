---
"forge": patch
---

The diagram check now accepts any `%%{init: ...}%%` line before a `flowchart`, a `stateDiagram-v2` or a `classDiagram` whose JSON sets `htmlLabels` to false at the top level, with other keys beside it. It read only the exact line `%%{init: {"htmlLabels": false}}%%`, so the Stop hook and the PreToolUse hook for `gh` commands reported a diagram that carried the longer line. The documented line is now `%%{init: {"htmlLabels": false, "flowchart": {"htmlLabels": false}}}%%` in the diagrams, pull-request and issue skills and in the hook message, because on GitHub the top-level key alone converts the node labels and the `flowchart` key alone only the edge labels. The short line still passes.
