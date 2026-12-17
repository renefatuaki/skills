### Feature

**You own the design. Plan, review, verify.** Delegate implementation. Stay in the lead.

1. Trace the affected subsystem.
2. `architect` for the shape. When the shape changes infrastructure, such as CI, a deployment or cloud resources, or expects a diff above 300 lines, write a plan of three items: the files it touches, a line budget and one sentence on how the operator maintains the result.
3. Write the throughput checkpoint as four todo items. A dimension that genuinely does not apply (single file, no fan-out) keeps its item with `n/a: <reason>` rather than being dropped:
   - **Blocking first steps.** Gates run before fan-out.
   - **Independent workstreams.** Disjoint files, services, or layers parallelize. Shared writes serialize.
   - **Shared mutable state.** Default to splitting the target (the **separate-before-serializing-shared-state** principle skill). Serialize only for real invariants.
   - **Smallest safe decomposition.** If one worker is best, name why.
4. Delegate code-writing to a subagent using your configured feature model (default `opus/xhigh`) with a specific scope (file paths, named data shape and its organizing structure per **principle-model-the-domain**, a state machine over scattered booleans, a table/registry over branching, a typed model over repeated shape assumptions, chosen before the delegate writes logic, and success criteria). The delegate follows the documented approach of each API it uses, at its latest stable version, never from memory, and returns the links of the docs pages it followed. Opening a PR links them in the Notes for the reviewer and names each deviation from them with its reason under Tradeoffs. A build writes its output only into the worktree it builds, Xcode into `<worktree>/DerivedData` with `-derivedDataPath`, any other stack into its own build folder there. When `git check-ignore -q <folder>` fails for that folder, with `<folder>` its path in the worktree such as `DerivedData`, append the line `/<folder>` to `$(git rev-parse --git-common-dir)/info/exclude`, which every worktree of the repository reads, so the worktree stays clean and no tracked file changes. Before a build, run `df -h <worktree>`. With less than 20 GB free under `Avail`, do not start the build and report the shortage instead. When the implementation admits multiple valid shapes (error handling, abstraction layer, test structure), delegate via the **arena** skill instead so the runners surface the alternatives and the cross-judge guards the pick. Mandatory: no skip-with-reason escape, and Laziness Protocol does not override it (the gain is review separation, not lines saved). A subagent forbidden to spawn satisfies this by owning the diff directly with the same review separation. No "standing by" reply that waits on a nested agent. Comments per **Comments**. Surgical edits, re-ground against the source for upstream-derived files. Port shared-primitive improvements to all consumers and verify each.
5. Verify on the matching surface. Every change to a SwiftUI view in an iOS target runs the `control-ios` skill as well, for its screenshots in light and dark mode. "Inconclusive" or wrong-surface is not a pass. Flag it.
6. Commit each verified unit in order. No rebase. A small follow-up in code this diff already changes lands in this branch as its own commit, and only work out of scope or in another repository becomes its own ticket.
   Use the **sequence-verifiable-units** principle skill, building, verifying, and committing each small unit before the next.
7. If the design is contested, `interrogate` before shipping.
8. Run **Opening a PR**.

Code-coupled work (one feature, one migration) goes to a single owner with the checkpoint inline. That owner fans out internally after the blocking phase. Parent-level fan-out is for slices that produce independent artifacts (audits, cross-subsystem investigations, competing experiments). Rewrite the checkpoint at phase boundaries. Spawn a fresh owner rather than chaining interrupts.

**Reply:** what you built, what you chose and why, the throughput checkpoint, open decisions. Tables for design alternatives.
