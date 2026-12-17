# Work a GitHub issue

How does a GitHub issue become a PR ready for review, and how do you plan a day of them?

The pages before this one start work from a prompt. This page starts it from an issue on a GitHub Project. Each step is a skill or a playbook of this plugin. `/engineering #<issue>` works an existing issue to a PR ready for review, and you review and approve it.

```mermaid
%%{init: {"htmlLabels": false, "flowchart": {"htmlLabels": false}}}%%
flowchart LR
  accTitle: How does a GitHub issue become a PR ready for review?
  issue["Write the ticket"] --> ticket["Work the ticket in its own worktree"]
  ticket --> pullRequest["Open the PR"]
  pullRequest --> pullRequestReview["Test the PR by its test plan"]
```

| Element | Source |
| --- | --- |
| `issue` | [`issue`](../../plugins/forge/skills/github/issue/SKILL.md) |
| `ticket` | [`ticket.md`](../../plugins/forge/skills/workflow/engineering/playbooks/ticket.md) |
| `pullRequest` | [`pull-request`](../../plugins/forge/skills/github/pull-request/SKILL.md) |
| `pullRequestReview` | [`pull-request-review`](../../plugins/forge/skills/github/pull-request-review/SKILL.md) |

## Write the ticket

Describe the work, and ask for an issue:

```text
the csv export drops its last row since yesterday's deploy. write an issue for it.
```

The [`issue`](../../plugins/forge/skills/github/issue/SKILL.md) skill picks the template, bug, feature, refactor, chore or epic. Where the request leaves a field open, it interviews you with the grilling skill. It writes every criterion as a checkbox, so the skills below can tick it once it is proven. It creates the issue and asks you with its link whether anything should change. Work with several parts that ship on their own becomes an epic with one sub-issue per part.

A board with the Status, Priority and Size fields comes from the [`project`](../../plugins/forge/skills/github/project/SKILL.md) skill. Run `/project` to create one for the repository.

## Work the ticket

```text
/engineering #42
```

The [Ticket playbook](../../plugins/forge/skills/workflow/engineering/playbooks/ticket.md) runs on its own and asks only where its steps say so.

1. It stops on a ticket that is closed, an epic, set to Blocked, assigned to someone else, or held back by an earlier ticket, and says which case applies. An earlier ticket is an open blocker, or a ticket In Progress or In Review with a branch in the same repository. It holds the ticket back while it has no open PR, or while the open PRs form more than one stack.
2. It takes the ticket over in its own worktree `../<repo>-<number>`, on a branch `<type>/<number>-<slug>` off `dev`. When the remote has no `dev` but the repository still names it, the run stops and reports the missing `dev`. Only a repository that never named `dev` branches off the default branch. A ticket whose earlier tickets have open PRs branches off the top one instead, so its PR becomes the next layer of a stack. Two tickets of one repository never branch off the same `dev` side by side, unless their `app: <name>` labels name no common app. The branch is created as a branch of the issue, so the issue links it and the PR opened from it. It sets the Status to In Progress and assigns you.
3. It asks you through the grilling skill where a criterion reads two ways, two criteria contradict each other, or several approaches lead to a result you would see differently. It may also ask whether to set up a test runner or a verification skill.
4. It opens the playbook the label names. `bug` gives Bug fix, `refactor` gives Refactoring, and every other label gives Feature. Whatever the label, when the ticket changes infrastructure or expects a diff above 300 lines, it writes a plan before any code: the files it touches, a line budget and one sentence on how you maintain the result. It asks you about the plan, and an auto run puts it in its report. It also posts the plan on the issue, with the commit where the branch left its base, so the count still works once a stacked base branch is merged and deleted.
5. It builds each criterion test first, with the test named after the criterion. Criteria that can run side by side each go to a fresh subagent in its own worktree, and the session builds the others itself. A refactoring pins today's behaviour with a test before it changes the structure. With a plan, the build stops once the diff of the whole branch since it left its base, without lockfiles, other generated files and untracked files outside the change, reaches 150 % of its line budget. The session measures again after it merges each subagent's work. At a stop it asks you whether to go on. Going on sets the budget to the diff plus the lines still expected, unless you name another, and the session posts it on the issue. An auto run ends as Blocked there and proposes that budget in its comment. An app that has no release gets no migration or compatibility code for older installs.
6. It commits criterion by criterion with the [`commit`](../../plugins/forge/skills/git/commit/SKILL.md) skill, `Refs` on every commit and `Closes` on the last. What `trim-edge-cases` removed for a criterion follows as a `refactor` commit of its own, so the last commit can be such a removal. Once a criterion's test is green and verified, it ticks the criterion in the issue.
7. It reviews the diff with [`/interrogate`](../../plugins/forge/skills/workflow/interrogate/SKILL.md), and with [`/blast-radius`](../../plugins/forge/skills/workflow/blast-radius/SKILL.md) when the diff changes a schema, a public API, the dependencies or a flag.
8. It runs [Opening a PR](../../plugins/forge/skills/workflow/engineering/playbooks/pull-request.md).

A ticket that already has a branch or an open PR resumes where it stopped. A ticket that needs something outside the repository, such as an account or a secret, ends as Blocked, with the obstacle in a comment on the issue.

## Open the PR

The [`pull-request`](../../plugins/forge/skills/github/pull-request/SKILL.md) skill opens one PR per branch, ready for review and with you as the reviewer. Its base is `dev` when the remote has it. When the remote has no `dev` but the repository still names it, the skill stops and reports the missing `dev` instead of using the default branch. Otherwise its base is the default branch. A layer of a stack targets the branch below it. The layers below the top are named `stack/<branch>/<k>`, and a workflow skips them with `if: ${{ !startsWith(github.head_ref, 'stack/') }}` on its first job, so only the top PR, which holds every change, spends CI minutes. The skill links each layer into the [stack](https://docs.github.com/en/pull-requests/get-started/about-stacked-prs) on GitHub with the `gh stack` extension. After a push to a lower layer it rebases the layers above. The skill splits a new branch with two or more changes into such a stack, one branch and one PR per change in the order of the history. A diagram update does not count as a change. The `refactor` commit of `trim-edge-cases` does, so it becomes a layer of its own. Only the top PR closes the issue. Before every push it runs the `run:` steps of the workflows that trigger on `pull_request` locally and pushes only a green branch, which saves the CI minutes of a red run. It also runs the [`tidy-history`](../../plugins/forge/skills/git/tidy-history/SKILL.md) skill, which folds the history to one commit per change, so a fix from a check folds into the commit it finishes. A pushed branch goes up again with `--force-with-lease`, and a PR you have reviewed keeps its history. When your settings or auto mode deny that push, the reply opens with one `!` line that pushes every branch at once, and the run waits until you have run it. Run `/tidy-history` yourself to tidy the branch of the current worktree at any time. GitHub merges a stack bottom-up and moves the layers left to `dev`. Its description carries a test plan, the steps a reviewer runs in the running app before approving. When the branch changes what the application shows, the skill posts a comment with every changed screen before and after, a web application on desktop and on mobile. It rewrites that comment after each push that changes the screens. When the branch changes what code, a script or a skill outputs, the skill posts a second comment with real examples. Each changed behaviour gets a table of real inputs with the output before and after, and a Tradeoffs section lists the inputs where the new output is worse. After every push the [`mark-viewed.mts`](../../plugins/forge/skills/github/pull-request/scripts/mark-viewed.mts) script marks the files you do not need to read as viewed under your own login, so the PR shows you only code, design and the instructions of skills and agents. It marks tests, documentation, lockfiles, changesets and generated files, plus a file the skill names whose diff is only a rename, a move or formatting. The Notes for the reviewer list the marked files. Then the [ci-watcher](../../plugins/forge/agents/ci-watcher.md) agent watches the checks, for a stack those of the top PR, a failed check goes through `/loop-on-ci`, and the skill runs every test step it can run itself. Its reply names what failed and every assumption it took.

## Approve your own PRs

GitHub lets nobody approve their own PR. When a GitHub App of yours opens it, you can. The app is the author, you are the requested reviewer, and GitHub shows which PRs you approved and which still wait for you. Without the app the skill opens no PR and says what is missing.

1. Create the app under **Settings**, **Developer settings**, **GitHub Apps**, **New GitHub App**. Any name and homepage URL will do. Turn **Webhook** off. Under **Repository permissions** set **Contents** to Read-only, **Pull requests** to Read and write and **Issues** to Read and write. Leave **Only on this account** selected.
2. On the app's page, note the **Client ID** and under **Private keys** generate a key. The browser downloads a `.pem` file.
3. Under **Install App**, install it on your account, for all repositories or the ones the skills work in.
4. Put the key next to the configuration and write the configuration.

   ```sh
   mkdir -p ~/.config/forge
   mv ~/Downloads/<app>.*.private-key.pem ~/.config/forge/github-app.pem
   chmod 600 ~/.config/forge/github-app.pem
   cat > ~/.config/forge/github-app.json <<'EOF'
   {
     "clientId": "<client ID>",
     "privateKey": "github-app.pem"
   }
   EOF
   ```

5. Check it in a repository the app is installed on. The first command prints the app's login, the second `ghs_`, the first four characters of a token. The full token never shows up in the terminal or in a session.

   ```sh
   node skills/github/pull-request/scripts/app-token.mts --login
   node skills/github/pull-request/scripts/app-token.mts | cut -c1-4
   ```

A relative `privateKey` resolves against `~/.config/forge`, or against `$XDG_CONFIG_HOME/forge` when that is set. The [`app-token.mts`](../../plugins/forge/skills/github/pull-request/scripts/app-token.mts) script signs a JSON Web Token with the key and trades it for an installation token of the current repository, valid for an hour. The [`gh-as-app.mts`](../../plugins/forge/skills/github/pull-request/scripts/gh-as-app.mts) script runs `gh` with that token for the repository of the current directory, or of a `--repo` argument, and runs plain `gh` when no app is configured. The [`pull-request`](../../plugins/forge/skills/github/pull-request/SKILL.md) skill creates, edits and comments on the PR through it, and requests you as the reviewer, plus whoever you named. Your commits, the push and the projects stay under your login, because GitHub gives an app no access to the projects of a user. The review that [`pull-request-review`](../../plugins/forge/skills/github/pull-request-review/SKILL.md) posts on the app's PR is a comment of the app, so the approval and the request for changes stay yours.

## Review the PR

```text
/pull-request-review 42
```

The [`pull-request-review`](../../plugins/forge/skills/github/pull-request-review/SKILL.md) skill checks the PR out and runs its test plan against the running app. It drives every step itself, VoiceOver included, which it reads from the accessibility tree. It hands you only the steps that need a physical device, an account it cannot get or another person, each with what it tried and its reason in parentheses. It also runs the steps that need a key from `.env` or the Keychain, a test account, a one-time code or a small paid call on the project's key. Then it posts the result as a comment or a request for changes. A passed step marked `(criterion <n>)` ticks that criterion in the issue, for the criteria no test could prove. The approval stays your own click on GitHub.

## Clean up after the merge

```text
/cleanup-merged
```

Plain words load it too, such as "räum auf", "ist gemergt" or "clean up". GitHub closes an issue by the `Closes` keyword of a PR only when the PR merges into the default branch, so a ticket merged into `dev` stays open. The [`cleanup-merged`](../../plugins/forge/skills/github/cleanup-merged/SKILL.md) skill finds your merged PRs by itself, in the repository of the current folder or, in a workspace of sibling repositories, in every repository one level below it.

1. It ticks the criteria that ticked steps of the PR's test plan prove, closes the issue and sets it to Done on the board.
2. It closes an epic once its last sub-issue is closed.
3. It removes the worktree of the PR's branch, the local branch and the branch on GitHub. For the top layer of a stack that merged into `dev` or the default branch it also removes the `stack/<branch>/<k>` layers below it.
4. It fast-forwards the main checkout when it is on `dev` or the default branch.

A worktree with uncommitted changes to tracked files and a branch with commits the PR does not hold stay, and the reply says why, together with the issues the PR only refers to. Removing a worktree deletes the build output inside it. When a folder outlives its worktree on files git cannot delete, the reply names it with the error git printed.

## Release dev to the default branch

```text
/release
```

The [`release`](../../plugins/forge/skills/github/release/SKILL.md) skill opens one PR from `dev` to the default branch, or updates the open one. Run it in a repository, or in a folder of repositories to release each one whose `dev` is ahead. Name repositories to release only those, such as `/release api db`. It ships `dev` as it is and pushes nothing. The description lists the merged PRs it ships and closes their issues, because GitHub closes an issue only once its PR reaches the default branch. It names every workflow or deploy the merge starts, with a link to its runs. The test plan holds only what production shows for the first time, such as the deploy run, and never a step the shipped PRs already ran. Your GitHub App opens it like any other PR, so you approve and merge it.

## Plan a day of tickets

```text
/today-issues
```

The [`today-issues`](../../plugins/forge/skills/github/today-issues/SKILL.md) skill reads the open tickets of the board and asks for today's three budgets: how long sessions may run, how long you answer their questions, and how long you review PRs. It also asks which Sizes run today. Naming some, such as XS and S, pulls tickets of those Sizes from Backlog too. A questions budget of none plans an auto run, which leaves out every ticket with an open decision or with work only you can do. Asked what can run overnight, it plans an auto run of XS and S tickets with complete criteria and no open blocker. It ranks the tickets and groups them into tracks that run side by side, one table per track. Tickets that change code in the same repository, named by their `repo: <name>` label, share a track. A ticket that does not fit a budget lands under Not today with the reason. The skill only reads, except for epics whose sub-issues are all closed. It asks you once whether to tick their success criteria and close them. The skill also starts without the slash command when you ask which ticket comes next or what can run overnight. Started that way, the session asks you before it starts a ticket, changes the board or closes an issue. Start each ticket of the plan with its URL:

```text
/engineering https://github.com/<owner>/<repo>/issues/42
```

Work the ticket does not name gets no new issue right away. An agent on Fable first decides whether the work is needed and whether it belongs in this branch. Work that is not needed is dropped, and small work in code the ticket already changes lands in the branch as its own commit. Only work the ticket lists under Out of scope, or work in another repository, becomes a new issue. For the rest, the session asks you before it opens the pull request whether each piece joins it.

In an auto run, add `auto`. The session then asks nothing. A ticket that needs your decision ends as Blocked, with the question in a comment on the issue. Work it would have asked you about waits in the pull request for your call.

```text
/engineering https://github.com/<owner>/<repo>/issues/42 auto
```

Back to the [guide index](./README.md).
