---
name: pull-request
description: pull-request, the rules for every GitHub pull request. Use whenever the user wants to open a pull request, wants a pull request template, or when a task ends with opening one. Use it before every `gh pr create` you run, even when the user did not name the pull-request skill.
allowed-tools: Bash(node ${CLAUDE_SKILL_DIR}/scripts/gh-as-app.mts *), Bash(node ${CLAUDE_SKILL_DIR}/scripts/app-token.mts *), Bash(node ${CLAUDE_SKILL_DIR}/scripts/mark-viewed.mts *)
argument-hint: "[base] [#issue] [reviewer]"
---

Rules for every GitHub pull request you create. A pull request carries a test plan, the steps a reviewer runs in the running application before approving, in the format of [pull_request_template.md](../templates/assets/pull_request_template.md) of the templates skill. This skill opens it ready for review without stopping, always as the user's GitHub App and with the user as reviewer, so the user can approve it. It opens a branch with several changes as a stack, one pull request per change. Then it gets the checks green, runs its own test steps and reports every decision it took as an assumption.

## Steps

1. **Ensure `gh`.** Run `gh auth status` and do nothing else until it reports a logged-in account. If `gh` is missing, install it after confirmation, following GitHub's [installation guide](https://raw.githubusercontent.com/cli/cli/trunk/README.md#installation). If nobody is logged in, ask the user to run `! gh auth login`, wait for them, then run `gh auth status` again. If the user declines, stop and say what is missing. Then run `node ${CLAUDE_SKILL_DIR}/scripts/app-token.mts --login`, with Node 24 or newer, which runs TypeScript directly. `${CLAUDE_SKILL_DIR}` is the folder of this file. Write it out in the command, because the shell does not know it. It prints the login of the user's GitHub App, such as `app/<slug>`, which opens every pull request, so the user can approve it. No output means no app is configured. Then stop and say that `~/.config/forge/github-app.json` with `clientId` and `privateKey` is missing. When it fails, stop and quote its error. Never open a pull request under the user's login.

   **As the app.** Every `gh pr` command of this skill that writes to the pull request, the reviewer included, runs through the `gh-as-app.mts` script, in place of `gh`. The script creates the app's token for the repository of the current directory, or of a `--repo` argument, and runs `gh` with it and with the remaining arguments. Write `${CLAUDE_SKILL_DIR}` out in the command. The push, `gh stack`, the projects and the reads stay with the user's login, because GitHub gives an app no access to the projects of a user.

   ```sh
   node ${CLAUDE_SKILL_DIR}/scripts/gh-as-app.mts pr <command> …
   ```
2. **Ensure the template.** Read [templates](../templates/SKILL.md) and follow it for the pull request template. Its reply folds into this skill's reply. If the user asked only for a template, this is the end. The body of this pull request follows the asset of the templates skill.
3. **Read the branch.** When `gh pr view --json number,url,state,title,body,baseRefName` finds an open pull request for the branch, steps 4 to 7 revise it in place of opening one. The base is the branch the user or the calling playbook named, otherwise the `baseRefName` of that open pull request, otherwise `dev` when the remote has it and the current branch is another one. A remote without `dev` that the repository still names, in a workflow trigger on `dev`, a dependabot `target-branch`, its `CLAUDE.md` or `AGENTS.md`, or the base of its recent pull requests, stops the run. Report the missing `dev` and never fall back to the default branch. Otherwise the default branch. Run `git fetch origin <base>`, then read `git status --porcelain`, `git log origin/<base>..HEAD` and `git diff origin/<base>...HEAD`. Stop and say why when the current branch is the base or has no commit beyond it. Uncommitted changes stay out of the pull request.
4. **Find the issue.** Look in the prompt, the branch name and the `Refs`, `Closes`, `Fixes` and `Resolves` trailers of the commits. Read it with `gh issue view <number> --json number,title,body,labels,milestone,projectItems,url`. A branch without an issue gets a pull request without one. Then bring the diagrams up to date. Run the Update steps of the `diagrams` skill for the files of the diff, and commit each diagram that changed with the `commit` skill, `docs: update the <topic> diagram`, with this issue in its footer. A branch that touches no file a diagram links skips this.

   **Split.** Prefer five narrow PRs to one large PR. Each commit is a future PR: landable, ordered to tell the story. For a branch without an open pull request, tidy the history now with the `tidy-history` skill, naming the base of step 3. When the branch then holds two or more commits beyond the base, not counting diagram updates, open it as a stack with one layer per commit, in the order of the history. A diagram update goes into the top layer. The branch itself is the top layer, so the issue keeps its link to it. Each layer below gets the branch `stack/<branch>/<k>` at its commit, `<k>` counting from 1 at the bottom. The `stack/` prefix tells the workflows to skip a lower layer, so only the top layer, which holds every commit of the stack, spends CI minutes.

   ```sh
   git branch stack/<branch>/<k> <commit>
   ```

   Steps 5 and 6 then run once per layer from the bottom up, and step 7 once per layer after all are open. In them `<branch>` is the layer's branch and its base is the layer below. The bottom layer's base is the base of step 3. A layer's diff, title and body cover only its own commits. Step 7 fixes a lower layer in a worktree of its own and removes it afterwards. Never split a branch that already has an open pull request.
5. **Write the title and the body** in English, whatever language the existing pull requests use. The headings stay as the template writes them, because the `pull-request-review` skill finds the test plan by them. The title is a Conventional Commits subject for the whole branch, as the `commit` skill writes one, since a squash merge turns it into the commit message. Then write one value per section, in template order, each filled the way its comment says, the comments left out.
   - Content comes only from the repository, the diff, the commits, the issue and the conversation.
   - The prose follows [technical-writing](../../docs/technical-writing/SKILL.md), every layer except Diátaxis.
   - The person running the session is the author, so the body ends with its last section and carries no line naming an AI and no session link.
   - **Diagram** shows the change when the branch changes a flow or a structure, however small the change is, as the planned state of the `diagrams` skill, with its legend and its consequences. A `flowchart`, a `stateDiagram-v2` and a `classDiagram` carry the line `%%{init: {"htmlLabels": false, "flowchart": {"htmlLabels": false}}}%%` right before the keyword. Without it Mermaid draws each label as HTML in a box it measured at 100 % zoom, and Safari and Chrome cut the text off at any other zoom. Any other branch leaves the section out.
   - **Scope** is always filled. It names what the branch covers and what it leaves out on purpose, one to three short items. A case the code does not handle because it does not occur in normal use is no such item, and no other section names it.
   - **Tradeoffs** holds only a rejected alternative a reviewer would otherwise ask about, such as the design the [architect](../../workflow/architect/SKILL.md) skill rejected. A branch without a real choice leaves the section out. A case where the new output is worse goes into the examples comment of step 6, not here.
   - **Blast radius** holds the one or two sentences the template comment asks for. They condense the result of the [blast-radius](../../workflow/blast-radius/SKILL.md) skill when it ran, otherwise they come from the diff.
   - **Automated coverage** names the tests that exercise the change, added, changed or already there, and the CI checks that run them.
   - **Prerequisites** take the block of each platform whose paths the diff touches, from [assets/prerequisites/](assets/prerequisites/). `ios.md` for an app built with Xcode, `web.md` for an application in the browser, `api.md` for a service called over the network, `cli.md` for a command line tool or a library. A change that fits none gets a plain list of what the reviewer needs. Every value comes from the repository, such as the scheme from the Xcode project or the start command from `package.json`.
   - **Steps** come from the diff and from the acceptance criteria and the verification of the issue, minus what the automated coverage proves. A reviewer follows each step without reading the code, and each starts where the step before it ended. A step against an API carries its request under the checkbox as an `http` code block with method, URL, headers and body, and its expected result names the status and the response. A step is written for an agent to run. Only a step that needs what an agent cannot get ends its checkbox line with `(tried: <what you tried>) (needs a person: <reason>)`, such as `(tried: the Simulator, which has no camera) (needs a person: a physical iPhone for the camera)`. That is a physical device or its sensors, an account or a payment an agent cannot get, or the action or the judgment of another person, such as how a sound or a vibration feels. An agent gets these itself, so a step that needs one carries no marker:
     - a key or a credential in the repository's `.env` files, in the Keychain through `security find-generic-password`, or in a test project
     - a test account it signs in to through an admin API
     - a one-time code or a magic link it reads itself, such as from the database or the logs of a test project
     - a small paid call on a key the project already uses

     Before you mark a step, try to get what it needs, and name in `(tried: …)` every source you checked and every command you ran. Never read or write production data for a step without the user's word. A step that proves a criterion of the issue still unticked under Acceptance criteria or Done when names it after the expected result as `(criterion <n>)`, `<n>` its place among the checkboxes there, ahead of `(tried: <what you tried>)`, so the `pull-request-review` skill ticks it in the issue once the step passes. A VoiceOver step names the label, the value, the hint or the traits an element must have, which an agent reads from the accessibility tree and checks with `performAccessibilityAudit()`, so it needs no person. When no step is left, such as for a refactoring, documentation or a change the tests prove completely, Steps holds the sentence with the reason and Prerequisites are left out.
   - **Notes for the reviewer** are left out when empty.
   - **Collapsed sections.** Tradeoffs, Automated coverage and Prerequisites put their content under the heading into `<details>` … `</details>`, with a one-line `<summary>` of the gist and a blank line after it. Code in the summary is `<code>`, not backticks. Notes for the reviewer collapse the review history, into `<details><summary>Review history</summary>` … `</details>`, and the files marked as viewed, as a list of paths, into `<details><summary>Marked as viewed (<count>)</summary>` … `</details>`.
   - **A pull request that already exists** is revised from what it says. Read its title and body first, then bring every section up to date with the branch and keep what still holds, whoever wrote it.
   - Write no sentence, collapsed or not, whose removal changes neither what the reviewer does nor how they judge a step.
   - Metadata. The assignee is the user's login from `gh api user --jq .login`. The reviewer is the user, plus whoever the user named. Label and milestone are the issue's. A pull request never goes into a project, because the issue is the item on the board and its Development section already links the pull request.
6. **Open the pull request**, ready for review and without asking. Tidy the history with the `tidy-history` skill, naming the base of step 3 and that this skill rebases the layers above. A layer of a split skips the tidy, which step 4 ran. Then run the local check, push the branch and create the pull request, the body from a quoted heredoc. A flag without a value is left out.

   **Local check.** A red run costs CI minutes, so the branch is green before it leaves the machine. Read every workflow under `.github/workflows` that triggers on `pull_request`, and run each of its `run:` steps locally in the order of the file, with the `env` the step sets. Run the steps of a job the workflow skips for this pull request too, such as browser tests that only run on the way into `main`. Leave out a step that installs a tool or a dependency the machine already has. Push only when every step passes, and fix what fails first. A stack runs it once, on the top layer. A step that cannot run locally, such as one that needs a secret, is left out, and step 8 names it.

   ```sh
   git push --set-upstream origin <branch>

   node ${CLAUDE_SKILL_DIR}/scripts/gh-as-app.mts pr create \
     --base <base> \
     --title "<title>" \
     --assignee <assignee> \
     --reviewer <reviewer> \
     --label <label> \
     --milestone "<milestone>" \
     --body-file - <<'EOF'
   <body>
   EOF
   ```

   Pass `--reviewer` once per reviewer. Report a rejected push and stop. Never force it. A failure without a URL may have left the pull request behind, so check `gh pr view` before creating again.

   For a pull request that already exists, push the same way and write the title and the body back in place of creating. Add the reviewers it lacks the same way. GitHub tells nobody about an edited description, so when the test plan changed, add a comment that names the steps that are new, changed or gone.

   ```sh
   node ${CLAUDE_SKILL_DIR}/scripts/gh-as-app.mts pr edit <number> \
     --title "<title>" \
     --add-reviewer <reviewer> \
     --body-file - <<'EOF'
   <body>
   EOF

   node ${CLAUDE_SKILL_DIR}/scripts/gh-as-app.mts pr comment <number> --body-file - <<'EOF'
   <changes to the test plan>
   EOF
   ```

   **Viewed files.** After every push of this run, mark the files the user does not need to read as viewed. GitHub keeps this state per account, so the script runs with the user's own login and never through `gh-as-app.mts`. Pass `--also <path>` for a file whose whole diff changes no behaviour and no appearance, such as a pure rename or move, an import path that follows a rename, or formatting only. In doubt the file stays for review. When the `marked` list it prints differs from the one in the Notes for the reviewer, write the body back with `pr edit`.

   ```sh
   node ${CLAUDE_SKILL_DIR}/scripts/mark-viewed.mts <number> [--also <path>]...
   ```

   **In Review.** Set the Status of the issue in the Linked issue section to In Review, in every project that holds the issue and has that option. A pull request without an issue skips this. The query below returns one node per project that holds the issue, with the ids the edit needs. The node's `id` is the item, `project.id` the project, `field.id` the Status field, and the option named In Review gives the option id. Run the edit once per node. If the query fails for a missing `project` scope, ask the user to run `! gh auth refresh -s project`.

   ```sh
   gh api graphql \
     -f url=<issue-url> \
     -f query='query($url: URI!) {
       resource(url: $url) {
         ... on Issue {
           projectItems(first: 10) {
             nodes {
               id
               project {
                 id
                 field(name: "Status") {
                   ... on ProjectV2SingleSelectField { id options { id name } }
                 }
               }
             }
           }
         }
       }
     }'

   gh project item-edit \
     --project-id <project-id> \
     --id <item-id> \
     --field-id <field-id> \
     --single-select-option-id <option-id>
   ```

   **Stack.** A pull request whose base is the branch of another open pull request, `gh pr list --head <base> --state open --json number`, is a layer of a stack. The `gh stack` extension links and rebases the layers. When `gh extension list` lacks `github/gh-stack`, install it after confirmation, or without one in an unattended run such as an auto run of the Ticket playbook.

   ```sh
   gh extension install github/gh-stack
   ```

   - **Link** a layer this run opened. Read the stack number of the pull request below. When it has one, append the branch to that stack, otherwise create the stack from both. The trunk is `dev` when the remote has it, otherwise the default branch, since step 3 stops on a missing `dev` that the repository names. Exit code 9 means stacked pull requests are off for the repository, and the pull request stays on its base unlinked.

     ```sh
     gh api repos/<owner>/<repo>/pulls/<below> --jq '.stack.number // empty'

     gh stack link <stack-number> <branch>
     gh stack link --base <trunk> <base> <branch>
     ```
   - **Rebase the layers above** after every push of this run, those of step 7 included, when `gh pr list --base <branch> --state open --json number` lists a pull request. From the branch's worktree, drop the local copy of the stack, which can lack a layer added since and then rebase nothing above it, import the stack from GitHub by the pull request of this branch, rebase every layer above it, also those checked out in other worktrees, and push them. `unstack --local` exits with 2 when no local stack holds the branch, which is fine. The push forces with lease, which this skill allows only here.

     ```sh
     gh stack unstack --local
     gh stack checkout <number>
     gh stack rebase --upstack
     gh stack push
     ```

     Exit code 3 is a conflict, which `gh stack rebase --abort` undoes. A worktree with uncommitted changes makes the rebase refuse before it changes anything. Either way the layers above stay as they were.

     When a permission rule or auto mode denies a command, never retry it or a variant of it. The reply opens with one `! <command>` line for the user to paste, which runs from any folder and covers every branch and path at once. Then wait for the user.

   **Before and after.** When the diff changes what the application shows, post one comment with every changed screen before and after, in the format of [assets/before-after.md](assets/before-after.md). When you are unsure, capture.
   - **Capture** the base and the head, each in its own worktree with the application running. Drop every pair whose images are identical.
     - A web application gets `desktop` at the viewport the prerequisites name, otherwise 1280x800, and `mobile` at 360x800. Use the `control-ui` skill, or `playwright screenshot --channel chrome --viewport-size <width>,<height> <url> <file>` through the one-off runner of the `package-manager` skill. Chrome's own `--headless --screenshot` renders a page at least 500 pixels wide and never shows the mobile view.
     - An iOS app runs on the simulator of the prerequisites, `<device>` its UDID from `xcrun simctl list devices`. `xcrun simctl bootstatus <device> -b` boots it and waits until it is ready, then `xcrun simctl status_bar <device> override --time 9:41` keeps the clock equal. Build, install and launch the app from each worktree before its images, the base first, so every image shows the app of its own worktree. Before a build, run `df -h <worktree>`. With less than 20 GB free under `Avail`, do not start the build and report the shortage instead. Then set up the State of the prerequisites, open each screen and take its image.

       ```sh
       xcodebuild build \
         -scheme <scheme> \
         -destination "platform=iOS Simulator,id=<device>" \
         -derivedDataPath <worktree>/DerivedData

       xcrun simctl uninstall <device> <bundle-id>
       xcrun simctl install <device> <worktree>/DerivedData/Build/Products/<configuration>-iphonesimulator/<app>.app
       xcrun simctl launch <device> <bundle-id>

       xcrun simctl io <device> screenshot <file>
       ```

     - Any other platform uses the tool of its test steps.
   - **Upload** the images to `pr-<number>/<head7>/` on the orphan branch `pr-assets`, created on the first upload. Commit and push with `--no-verify`, because the repository's hooks also run there. Never force the push. Then delete the local `pr-assets` branch, so the user's repository keeps no copy of it. Link each image as `https://github.com/<owner>/<repo>/blob/<full-sha>/<path>?raw=true`, with the full SHA of the `pr-assets` commit.
   - **Post.** The pull request has one such comment, found by its first line `<!-- forge:before-after -->`. Replace its body on every revision, otherwise post it. When no pair is left or the capture fails, write the marker and one line with the reason instead. Step 8 names the reason.
   - **Check**, before step 7. When the first command below prints a file, the second must print 1. When the second prints 0, capture and post now.

     ```sh
     git diff --name-only origin/<base>...HEAD \
       | grep -iE '(View|ViewController|Screen|Cell|Sheet|Modifier)\.swift$|\.(storyboard|xib|css|scss|sass|less|vue|svelte)$|\.xcassets/|(^|/)(ui|design|theme|components|pages|views|screens|layouts|styles)/'

     gh pr view <number> --json comments \
       --jq '[.comments[] | select(.body | startswith("<!-- forge:before-after -->"))] | length'
     ```

   **Examples.** When the diff changes what code, a script or a skill outputs or writes, such as text, data, a response, a message or a file, post one comment with real examples of each changed behaviour, in the format of [assets/examples.md](assets/examples.md). A change only to screens has its before and after comment instead. A refactoring that keeps every output gets no comment.
   - **Collect** the rows from a real run of the base and the head, each in its own worktree, on real inputs of the repository, such as its fixtures, its test data, its own files or the requests of the test plan. Never invent an input. Two to five rows per behaviour, the typical case first, then the edge cases the diff touches. Drop every row whose outputs are equal. When the output cannot be run, such as a rule of a skill, take real texts the rule applies to from the repository or from its issues and pull requests, and show them as the rule writes them now. The source line then says that the rule was applied by hand.
   - **Tradeoffs** holds the rows of real inputs where the head is worse than the base or loses something, such as an acronym a lowercase rule now writes in lowercase, one line each. Without such a row the section is left out.
   - **Post.** The pull request has one such comment, found by its first line `<!-- forge:examples -->`. Replace its body on every revision, otherwise post it. When the run fails, write the marker and one line with the reason instead. Step 8 names the reason.
7. **Get it green and test it**, on the pull request this run opened or revised.
   - **Checks.** A lower layer of a stack has no checks, so this runs only for the top layer, whose checks cover the whole stack. Spawn the `forge:ci-watcher` agent with the number and the head SHA of this pull request in its brief and wait for its report, which says whether every check passed and quotes the failure when one did not. When a check failed, read [loop-on-ci](../loop-on-ci/SKILL.md) and follow it on this pull request until every check passes. Commit each fix with the `commit` skill, in the layer whose commit causes the failure, and run the local check of step 6 again before every push. Where loop-on-ci says main, it means the base of step 3, merged without a rebase. When two fixes for the same failure did not turn it green, stop the loop, and step 8 names the failure.
   - **Test steps.** When the test plan holds a step you can run yourself, read [pull-request-review](../pull-request-review/SKILL.md) and follow it on this pull request, without its step 6, which hands steps to a person, and without the confirmation its step 8 asks for after a failed step, because on the app's pull request the result is only a comment. It runs those steps, ticks the passed ones and posts its result. Only a step that step 5 marks `(needs a person: <reason>)` stays for the reviewer. An unattended session runs every other step too.

   After the run, every unticked step that did not fail ends its checkbox line with `(tried: <what you tried>) (needs a person: <reason>)`. A marker without what you tried or without a reason does not count. Add the missing ones with `pr edit` through the script of step 1, until the command below prints only the failed steps.

   ```sh
   gh pr view <number> --json body --jq .body \
     | grep -E '^\s*[-*] \[ \] [0-9]+\.' \
     | grep -vE '\(tried: [^)]+\) \(needs a person: [^)]+\)'
   ```
8. **Hand over.** Reply with the URL and the title, for a split those of every layer from the bottom up, then every check and every test step that failed or could not run. Then the assumptions, one line each.
   - The base, when the user did not name it.
   - For a layer of a stack, its pull requests bottom to top, or why it is not linked, and the layers above that a rebase left as they were.
   - For a stack, every workflow that triggers on `pull_request` with a job that still runs for a lower layer, and the line `if: ${{ !startsWith(github.head_ref, 'stack/') }}` its first job lacks.
   - The steps the local check left out, and why.
   - The issue and where it was found, or that the pull request has none.
   - The platforms of the prerequisites, and every value the repository did not settle.
   - The uncommitted files left out.
   - The commits before and after the tidy, or why it did not run.
   - When the diff changes what the application shows, the screens with before and after images, or why there are none.
   - When the diff changes an output, the behaviours of the examples comment and its tradeoffs, or why there is none.
   - For an updated pull request, the steps that are new, changed or gone.

   End the reply by saying that the pull request waits for the user's approval.

Done when a new branch with two or more commits beyond its base, not counting diagram updates, is split into one layer per commit as step 4 says, each layer's pull request meets the rest of this list, the pull request exists on GitHub ready for review, opened by the app, with the user and every named reviewer requested, or the open pull request carries the new test plan, with every section filled or left out as step 5 says, the files the script of step 6 marks are viewed for the user and listed in the Notes for the reviewer, the history holds one commit per change with the tree unchanged unless a person had reviewed it, the pull request is in no project, the issue is In Review, the diagrams that link a file of the branch are true for it, the pull request of a visible change carries the before and after comment of the current head, with its images or the reason why there are none, the pull request of a changed output carries the examples comment of the current head, with its real rows or the reason why there are none, the check of step 6 passes, the local check passed before every push, a layer of a stack is linked and the layers above it rebased, or the reply says why not, the checks of the pull request, for a stack those of its top layer, ran through loop-on-ci, the steps an agent can run are tested, every unticked step that did not fail ends with `(needs a person: <reason>)`, and the reply lists the failures and the assumptions.
