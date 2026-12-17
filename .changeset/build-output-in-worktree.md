---
"forge": minor
---

Build output now stays inside the worktree it builds, so removing the worktree frees it and nobody deletes build folders by hand. The Ticket and Feature playbooks and the worker brief send an Xcode build to `<worktree>/DerivedData` and any other build to its own folder in the worktree. When the repository's `.gitignore` misses that folder, the agent adds it to the local `.git/info/exclude`, so the worktree stays clean and a plain `git worktree remove` still works. `pull-request-review` builds into the temporary worktree it tests in, and after a checkout in place keeps the default build location, so no Xcode build fills your checkout. Before a build an agent runs `df -h` and, with less than 20 GB free, reports the shortage instead of starting. `cleanup-merged` and the Worktree cleanup playbook free the build output through `git worktree remove --force` and no longer hand you an `rm -rf` line. A folder git could not delete comes with the error git printed.
