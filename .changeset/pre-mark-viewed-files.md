---
"forge": minor
---

The `pull-request` skill marks the files you do not need to read as viewed on GitHub after every push, under your own login, so a pull request with many changed files shows you only code, design and the instructions of skills and agents. Its new `mark-viewed.mts` script marks tests, documentation, lockfiles, changesets and generated files, plus a file the skill names whose diff is only a rename, a move or formatting. The Notes for the reviewer list the marked files in a collapsed block.
