# Simple Git guide — Mac and Windows

Use Git to download teammates' changes and upload your own. The commands below are the same on both systems.

## 1. First-time setup

- **Mac:** open Terminal. Run `git --version`; follow the installation prompt if Git is missing.
- **Windows:** install [Git for Windows](https://gitforwindows.org/), then open **Git Bash**.

Set your name and email once. Replace these examples with your own details:

```bash
git config --global user.name "Your Name"
git config --global user.email "your-email@example.com"
```

If you do not have the project yet, clone it once:

```bash
git clone https://github.com/blackwolfhk/Small_Scale_Local_Ambient_Logistics.git
cd Small_Scale_Local_Ambient_Logistics
```

If you already have a Git clone, open its folder in Terminal/Git Bash instead. Run every command below inside that project folder. You need repository write access and GitHub authentication to push; ask the project owner if access is missing.

Set pulls to merge in this project, so everyone follows the conflict steps below:

```bash
git config pull.rebase false
```

This guide assumes the team is working on the shared `main` branch. Check with `git branch --show-current`.

## 2. Before editing: pull

```bash
git status
git pull
```

`git status` shows your local changes. Start with a clean working tree, then `git pull` downloads and combines the latest team changes. If you already have unfinished edits, finish and commit them before pulling.

## 3. After editing: add, commit, push

Save your files and check that your change works. Then run:

```bash
git status
git add .
git commit -m "Fix login error message"
git pull
git push
```

| Command | Meaning |
| --- | --- |
| `git status` | Check which files changed |
| `git add .` | Stage all changes under the current folder for the next commit |
| `git commit -m "message"` | Save a local version with a meaningful description |
| `git pull` | Bring in anything teammates uploaded while you were working |
| `git push` | Upload your committed changes to GitHub |

Replace the example message with what you changed, such as `Add order weight validation` or `Improve tracking status text`.

Check the file list before `git add .`: running the demo may change CSV data, and personal IDE files may appear. If some files are unrelated, stage only your intended files instead, for example `git add client/static/app.js`.

If push is rejected because someone pushed first, run `git pull`, resolve any conflict, then `git push` again. If Git says a branch is protected, ask the project owner for the team's pull request workflow.

## 4. What if there is a conflict?

A conflict means Git needs your help combining edits, often because two people changed the same lines. Stop and read the affected files before continuing.

1. Run `git status` to see the conflicted files.
2. Open each file in your editor. A normal text conflict looks like this:

```text
<<<<<<< HEAD
Your version
=======
Teammate's version
>>>>>>> incoming-commit
```

3. Discuss the intended result with your teammate if needed. Edit the file to keep the correct final content, combining both changes when appropriate.
4. Remove the `<<<<<<<`, `=======` and `>>>>>>>` marker lines. Save and check the result works.
5. Finish the merge and upload:

```bash
git add .
git commit -m "Merge team changes and resolve login conflict"
git push
```

For a deleted/renamed file conflict, use `git status` and agree with your teammate whether the file should exist before staging the result.

To cancel an unfinished merge and return to the state before it started:

```bash
git merge --abort
```

Use this before committing the merge. These steps assume you committed your own work before pulling.

## 5. When do I use git merge?

`git merge` combines another branch into the branch you currently have open. For this simple workflow, `git pull` already fetches and merges incoming changes, so you usually do not need a separate merge command.

If the team later uses branches, an example is:

```bash
git switch main
git pull
git merge feature-login
```

Here `feature-login` must be an existing local branch. Resolve conflicts using the same steps above, check the combined project, then push. Start with a clean working tree.

If a merge-message editor opens: in Vim, press `Esc`, type `:wq`, then Enter to accept and close it. In Nano, press `Ctrl+O`, Enter, then `Ctrl+X`.

## Everyday reminder

**Before work:** `git pull` → **edit and check** → `git add .` → `git commit -m "Describe your change"` → `git pull` → `git push`.

Coordinate before editing the same functions in `server/services.py` or `client/static/app.js`. If something is unclear, share the error with your teammate before trying commands that discard work or force a push.

Reference: [Git pull documentation](https://git-scm.com/docs/git-pull) and [Git merge documentation](https://git-scm.com/docs/git-merge).
