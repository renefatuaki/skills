---
"forge": patch
---

The `pull-request` skill no longer adds a pull request to the projects of its issue. A branch split into a stack opened one pull request per commit, and every layer landed on the board as its own item next to the issue, so a board with one ticket per change filled up with pull requests. The issue stays the only item on the board, set to In Review, and its Development section links the pull requests.
