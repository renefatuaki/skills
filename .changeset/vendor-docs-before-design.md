---
"forge": minor
---

Every `/engineering` task now reads the official documentation of each platform or vendor API, service or tool it touches, at its latest stable version, before its first design or answer. Until now only the `architect` skill and the code delegates of the Ticket and Feature playbooks looked up the docs, so a question such as which Apple API to use or how to store data in a Cloudflare Worker got answered from memory. A reply that rests on those docs ends with a numbered list of the official pages it read. Each line quotes the page's own recommendation for the task and says whether the reply follows it, and the first line of the reply names each page it does not follow. Most statements about a platform API carry the number of their source.
