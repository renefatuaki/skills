---
"forge": minor
---

`cleanup-merged` loads from plain words such as "räum auf", "ist gemergt" or "clean up", so you no longer type `/cleanup-merged` after a merge. It also removes the `stack/<branch>/<k>` layers of a stack whose top merged into the default branch or `dev`, locally and on GitHub, when the search of merged pull requests misses the pull request of a layer. It never deletes the head branch of an open pull request, which would close that pull request. `next-steps` runs it before it lists what is open, so the issues of pull requests merged into `dev` are closed and set to Done first. Its last line says whether you can close the session, and when you cannot, which points block it.
