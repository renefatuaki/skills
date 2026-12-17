---
"forge": minor
---

Before the Ticket and Feature playbooks build infrastructure, such as CI, a deployment or cloud resources, or a change they expect to exceed 300 lines, they write a plan of three items: the files it touches, a line budget and one sentence on how you maintain the result. An interactive run asks you about the plan before any code, and an auto run puts it in its report. Every code agent's brief names the line budget, and the agent stops once the diff of the whole branch since it left its base reaches 150 % of it and reports, instead of building on. The run measures again after it merges each agent's work, so agents that build side by side cannot pass the budget together. The run then asks you whether to go on, and an auto run of the Ticket playbook ends as Blocked. For an app that has no release, the agents write no migration or compatibility code for older installs.
