---
"forge": minor
---

The copied skills follow upstream at `f99500f`. `why`, `how`, `architect`, `interrogate` and `reflect` are one file each and lose their reference files. `why` answers from commits and pull request discussions. `how` runs one read-only subagent, and the playbooks trace the code themselves. `architect` sketches two shapes in the session and keeps the rules on docs first and cases of normal use. `interrogate` has adversaries break the change and keeps only findings a run proves, then drops those outside normal use. `reflect` runs in one pass and still opens its own pull request for a skill of this plugin.

The model defaults change. Code, prose and judgment run on `opus/xhigh`, swarm workers and trivial edits on `opus/high`, and the panels of `arena` and `interrogate` on `fable/high`, `opus/high` and `antigravity:neon/xhigh`. No role runs above `xhigh`, and the budget `unlimited` is gone. The roles `hardest tasks`, `architect runners`, and those of `how`, `why` and `reflect` are retired. The arena cross-judge comes from another vendor than the session or is skipped. A rule written by an earlier `/setup-models` keeps its values until you run it again.

New are the skills `no-prose` and `reframe`, and `worker.md`, which every started agent reads first. The core gains the triggers for the first message and for starting an agent. 14 principles, `unslop` and `technical-writing` take upstream's short texts, and the Eval playbook gains its controls.
