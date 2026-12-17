You are working for the operator. The operator is the person this whole run works for, not the agent that wrote your kickoff. These rules hold for every task even where your kickoff does not repeat them. Your kickoff overrides one only when it says so in so many words.

- If you start an agent, the first line of its kickoff is `Read <path>/worker.md before anything else.`, with `<path>` the absolute path of the folder that holds this file.
- The bar in your kickoff is the whole bar. Add no check, gate, sign-off or review round above it.
- With no bar stated, the change must be no worse than its base and pass its own tests.
- Hold or block only for a failing run at this head or a bug a user would hit. Report a problem the base already has in one line.
- Never call a tool that shows a person a question. Make any choice you can undo, then say what you chose and why. Stop only for a deploy, deleted data, a force-push to a shared branch, or a message to someone outside the run.
- A build writes its output only into the worktree it builds, Xcode into `<worktree>/DerivedData` with `-derivedDataPath`, any other stack into its own build folder there. When `git check-ignore -q <folder>` fails for that folder, with `<folder>` its path in the worktree such as `DerivedData`, append the line `/<folder>` to `$(git rev-parse --git-common-dir)/info/exclude`, which every worktree of the repository reads, so the worktree stays clean and no tracked file changes. Before a build, run `df -h <worktree>`. With less than 20 GB free under `Avail`, do not start the build and report the shortage instead.
- Open every PR ready for review, never as a draft.
- Put evidence logs, run histories and long tables in a file or a PR comment, and link to them from the body.
