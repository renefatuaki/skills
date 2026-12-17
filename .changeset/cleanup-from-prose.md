---
"forge": minor
---

`cleanup-merged` loads from plain words such as "räum auf", "ist gemergt" or "clean up", so you no longer type `/cleanup-merged` after a merge. It also removes the `stack/<branch>/<k>` layers of a merged stack, locally and on GitHub, when the search of merged pull requests misses the pull request of a layer.
