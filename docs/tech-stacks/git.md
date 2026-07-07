# Git — Zero to Hero

## What It Is & Why Use It

**Git** is a distributed version control system (VCS) that tracks changes to files over time. Every developer has a full copy of the repository history, enabling offline work, fast operations, and resilient collaboration.

### Why use it
- **History & time travel** — every change is recorded; you can inspect, revert, or blame any line.
- **Branching** — cheap, isolated lines of development for features/fixes.
- **Collaboration** — merge work from many contributors safely.
- **Distributed** — no single point of failure; every clone is a backup.

### Where it fits in a fullstack app
Git is the foundation of the entire workflow: it stores your code, drives CI/CD triggers (push/PR events), enables code review, and (via GitOps) can even be the source of truth for infrastructure.

---

## Installation / Quick Start

### macOS
```bash
brew install git
git --version
```

### Linux
```bash
sudo apt-get update && sudo apt-get install -y git   # Debian/Ubuntu
sudo dnf install -y git                               # Fedora/RHEL
git --version
```

### First-time setup
```bash
git config --global user.name  "Your Name"
git config --global user.email "you@example.com"
git config --global init.defaultBranch main
git config --global pull.rebase false      # merge on pull (or 'true' to rebase)
git config --global core.editor "vim"
git config --list
```

### Starting a repo
```bash
git init                          # new local repo
git clone <url>                   # copy a remote repo
git clone <url> myfolder          # clone into a named folder
```

---

## Git Internals

Understanding the model demystifies everything.

### The three areas
```
Working Directory  →  Staging Area (Index)  →  Repository (.git)
   (your files)         (git add)                (git commit)
```

- **Working directory** — the files you edit.
- **Staging area (index)** — a snapshot you're preparing for the next commit.
- **Repository** — committed history stored in `.git/`.

### Objects (content-addressed by SHA-1/SHA-256)
| Object | What it is |
| --- | --- |
| **blob** | File contents |
| **tree** | Directory listing (blobs + subtrees) |
| **commit** | Snapshot: points to a tree + parent commit(s) + author/message |
| **tag** | Named pointer to a commit (annotated tags are objects) |

A **commit** is a full snapshot (not a diff), referencing a tree and its parent(s). A **branch** is just a movable pointer (a 41-byte file) to a commit. `HEAD` points to the current branch/commit.

```bash
git cat-file -p HEAD          # inspect the current commit object
git rev-parse HEAD            # show the commit SHA
git log --oneline --graph --all
```

---

## Core Workflow

```bash
git status                    # what's changed / staged
git add file.txt              # stage a file
git add -p                    # interactively stage hunks
git add .                     # stage everything
git commit -m "Add feature"   # commit staged changes
git commit -am "Fix bug"      # stage tracked + commit
git commit --amend            # edit the last commit

git diff                      # unstaged changes
git diff --staged             # staged changes
git log --oneline -10         # recent history
git show <sha>                # show a commit's changes
```

### Undoing things
```bash
git restore file.txt          # discard working-dir changes
git restore --staged file.txt # unstage (keep changes)
git reset --soft HEAD~1       # undo commit, keep changes staged
git reset --mixed HEAD~1      # undo commit, keep changes unstaged (default)
git reset --hard HEAD~1       # undo commit AND discard changes (destructive!)
git revert <sha>              # create a NEW commit that undoes <sha> (safe on shared history)
git clean -fd                 # delete untracked files/dirs
```

**`reset` vs `revert`:** `reset` moves the branch pointer (rewrites history — dangerous on shared branches). `revert` adds a new inverse commit (safe for pushed/shared history).

---

## Branching

```bash
git branch                    # list branches
git branch feature-x          # create branch
git switch feature-x          # switch (modern) — or: git checkout feature-x
git switch -c feature-x       # create + switch
git branch -d feature-x       # delete (safe; must be merged)
git branch -D feature-x       # force delete
git branch -m old new         # rename
```

### Remotes
```bash
git remote -v                       # list remotes
git remote add origin <url>
git fetch origin                    # download refs, don't merge
git pull origin main                # fetch + merge (or rebase)
git push origin feature-x           # push a branch
git push -u origin feature-x        # push + set upstream tracking
git push origin --delete feature-x  # delete remote branch
```

---

## Merge vs Rebase

Both integrate changes from one branch into another — differently.

### Merge
Creates a **merge commit** joining two histories. Preserves the true history (non-linear).

```bash
git switch main
git merge feature-x
```
```
      A---B---C  feature-x
     /         \
D---E-----------M  main   (M = merge commit)
```

- **Fast-forward** merge: if main hasn't diverged, the pointer just moves forward (no merge commit).
- Use `--no-ff` to force a merge commit and preserve branch topology.

### Rebase
Replays your commits on top of another branch, producing a **linear history** (rewrites commit SHAs).

```bash
git switch feature-x
git rebase main
```
```
Before:  D---E---F---G  main
              \
               A---B  feature-x

After:   D---E---F---G  main
                      \
                       A'---B'  feature-x  (replayed)
```

### Interactive rebase (clean up history)
```bash
git rebase -i HEAD~3           # squash/reword/reorder last 3 commits
# In the editor: pick / reword / edit / squash / fixup / drop
```

**Golden rule of rebase:** never rebase commits that have been pushed and shared — you rewrite history others depend on. Rebase local/private branches; merge shared ones.

| | Merge | Rebase |
| --- | --- | --- |
| History | Non-linear, preserves reality | Linear, clean |
| Commits | Adds merge commit | Rewrites (new SHAs) |
| Safe on shared branches | Yes | No |
| Traceability | High | Cleaner but altered |

---

## Resolving Conflicts

Conflicts happen when two branches change the same lines.

```bash
git merge feature-x
# CONFLICT (content): Merge conflict in app.py
```

Git marks conflicts in the file:
```
<<<<<<< HEAD
current branch's version
=======
incoming branch's version
>>>>>>> feature-x
```

Resolve:
```bash
# 1. Edit the file, remove markers, keep the correct content
# 2. Stage the resolved file
git add app.py
# 3. Continue
git merge --continue          # or: git rebase --continue
# Abort if things go wrong:
git merge --abort             # or: git rebase --abort

# Helpful tools
git mergetool
git config merge.conflictstyle diff3   # show common ancestor too
git checkout --ours file      # keep our version
git checkout --theirs file    # keep their version
```

---

## Workflows

### GitFlow
Long-lived branches: `main` (releases), `develop` (integration), plus `feature/*`, `release/*`, `hotfix/*`.
- Good for scheduled releases, versioned products.
- Downsides: complex, long-lived branches cause painful merges.

```bash
git switch develop
git switch -c feature/login
# ... work, commit ...
git switch develop && git merge feature/login
```

### Trunk-Based Development
Everyone commits to (or short-lived branches off) a single `main` trunk; merge frequently (often daily), guarded by CI and feature flags.
- Good for continuous delivery, fast-moving teams.
- Requires strong automated testing and feature flags.

### GitHub Flow
Simple: branch off `main`, open a PR, get review + CI, merge, deploy. Great default for web apps with continuous deployment.

---

## Tags

Tags mark specific points (usually releases).

```bash
git tag                          # list tags
git tag v1.2.0                   # lightweight tag
git tag -a v1.2.0 -m "Release 1.2.0"   # annotated (recommended)
git show v1.2.0
git push origin v1.2.0           # push a tag
git push origin --tags           # push all tags
git tag -d v1.2.0                # delete local tag
git push origin --delete v1.2.0  # delete remote tag
git checkout v1.2.0              # inspect a tagged state (detached HEAD)
```

Annotated tags are full objects (author, date, message, can be signed) — use them for releases. Follow **semver**: `MAJOR.MINOR.PATCH`.

---

## Power Tools

### git stash
Shelve uncommitted changes temporarily.
```bash
git stash                     # stash tracked changes
git stash -u                  # include untracked
git stash push -m "wip login"
git stash list
git stash pop                 # apply + remove latest
git stash apply stash@{1}     # apply specific, keep it
git stash drop stash@{0}
```

### git bisect (binary search for a bug)
```bash
git bisect start
git bisect bad                # current commit is broken
git bisect good v1.0.0        # this old one worked
# Git checks out a midpoint; test it, then:
git bisect good   # or  git bisect bad
# ... repeat until Git pinpoints the first bad commit ...
git bisect reset

# Automate with a test script (exit 0 = good, non-zero = bad):
git bisect run ./test.sh
```

### git reflog (recover "lost" commits)
The reflog records where `HEAD` has been — your safety net after a bad reset/rebase.
```bash
git reflog                    # list HEAD history
git reset --hard HEAD@{2}     # jump back to a previous state
git checkout HEAD@{5}         # recover a detached commit
```
Reflog can recover almost anything not yet garbage-collected (default ~90 days).

### git cherry-pick
Apply a specific commit onto the current branch.
```bash
git cherry-pick <sha>
git cherry-pick <sha1> <sha2>
git cherry-pick --continue / --abort
```

### git blame / log
```bash
git blame file.py             # who last changed each line
git log -p file.py            # full history of a file
git log --author="Alice"
git log --since="2 weeks ago"
git log --grep="fix"          # search commit messages
git log -S "functionName"     # find when a string was added/removed (pickaxe)
```

### Rewriting & maintenance
```bash
git commit --fixup=<sha> && git rebase -i --autosquash HEAD~5
git gc                        # garbage collect / optimize
git fsck                      # verify object integrity
```

---

## .gitignore

```gitignore
# Dependencies
node_modules/
__pycache__/
venv/

# Build output
dist/
build/
*.pyc

# Secrets / env
.env
*.pem

# OS / editor
.DS_Store
.idea/
.vscode/
```

Untrack an already-committed file:
```bash
git rm --cached secret.env
echo "secret.env" >> .gitignore
git commit -m "Stop tracking secret.env"
```

---

## Best Practices

1. **Commit small and often** with clear, imperative messages ("Add X", "Fix Y").
2. **Write good commit messages** — short summary (≤50 chars), blank line, body explaining *why*.
3. **Use branches** for features/fixes; keep them short-lived.
4. **Pull/rebase before pushing** to reduce conflicts.
5. **Never rewrite shared history** (`push --force` on shared branches). Use `--force-with-lease` if you must.
6. **Review via Pull/Merge Requests** with CI gates.
7. **`.gitignore` early** — never commit secrets, deps, or build output.
8. **Tag releases** with annotated semver tags.
9. **Keep `main` deployable** at all times.
10. **Use signed commits** (`git commit -S`) where security matters.

---

## Common Pitfalls

- **`git reset --hard` losing work** → recover via `git reflog`.
- **Force-pushing shared branches** → overwrites teammates' work; use `--force-with-lease`.
- **Committing secrets** → they persist in history; must be scrubbed (`git filter-repo`) + rotated.
- **Giant commits** → hard to review/revert; commit atomically.
- **Merge vs rebase confusion** → rebasing public branches breaks collaborators.
- **Detached HEAD surprise** → commits made here are "lost" unless you branch (`git switch -c`).
- **Forgetting to pull** → divergent branches and conflicts.
- **Line-ending issues** across OSes → configure `core.autocrlf`.

---

## Cheat Sheet

```bash
# Setup            # Commit                # Branch
git init           git add -p              git switch -c x
git clone url      git commit -m "msg"     git switch main
git config ...     git commit --amend      git merge x
                                           git rebase main
# Inspect          # Undo                  # Remote
git status         git restore f           git fetch
git log --oneline  git reset --soft H~1    git pull
git diff           git revert <sha>        git push -u origin x
git blame f        git clean -fd           git push --tags

# Recover / search # Stash                 # Tags
git reflog         git stash / pop         git tag -a v1 -m ""
git bisect start   git stash list          git push origin v1
git cherry-pick s  git stash -u            git checkout v1
```

---

## Interview Questions

**1. What makes Git "distributed"?**
Every clone contains the entire repository history, not just a working snapshot. Developers commit, branch, and inspect history locally and offline; there's no central bottleneck, and every clone is a full backup.

**2. Working directory vs staging area vs repository?**
The working directory holds your editable files. The staging area (index) is the snapshot you're preparing for the next commit (`git add`). The repository (`.git`) stores committed history. This lets you craft precise commits from a subset of changes.

**3. Is a Git commit a diff or a snapshot?**
A snapshot. Each commit references a tree representing the full state of the project at that point (plus parent commit(s) and metadata). Git computes diffs on demand; it stores content efficiently via shared blobs and packing.

**4. Merge vs rebase?**
Merge combines branches with a merge commit, preserving the true, non-linear history. Rebase replays commits onto another base, producing a clean linear history but rewriting commit SHAs. Merge is safe for shared branches; rebase should be limited to local/private history.

**5. What is the golden rule of rebasing?**
Never rebase commits that have been pushed and shared, because rebasing rewrites history and creates divergence for everyone who has the old commits. Rebase only local, unpublished work.

**6. reset vs revert?**
`reset` moves the branch pointer (and optionally changes the index/working tree), rewriting history — dangerous on shared branches. `revert` creates a new commit that undoes a previous one, preserving history — safe for shared/pushed commits.

**7. What is HEAD and a detached HEAD?**
HEAD is a pointer to the current commit/branch you're on. A detached HEAD means HEAD points directly at a commit rather than a branch (e.g., after `git checkout <sha>`); new commits there aren't on any branch and can be lost unless you create a branch.

**8. How do you resolve a merge conflict?**
Git marks conflicting regions with `<<<<<<<`, `=======`, `>>>>>>>`. Edit the file to the correct content, remove the markers, `git add` the resolved file, then `git merge --continue` (or `--rebase --continue`). Abort with `--abort` if needed.

**9. What is git bisect used for?**
Binary-searching commit history to find the commit that introduced a bug. You mark a known good and bad commit; Git checks out midpoints for you to test (or runs a script via `git bisect run`), converging on the first bad commit in log(n) steps.

**10. What is the reflog and why is it a lifesaver?**
The reflog records every movement of HEAD (and branch tips) locally. Even after a bad `reset --hard` or rebase, you can find the previous commit SHA in the reflog and restore it — recovering "lost" work that isn't yet garbage-collected.

**11. Fast-forward vs no-fast-forward merge?**
A fast-forward merge simply advances the branch pointer when there's no divergence (no merge commit). `--no-ff` forces a merge commit even when a fast-forward is possible, preserving the feature branch's topology in history.

**12. How do you undo a pushed commit safely?**
Use `git revert <sha>` to add an inverse commit and push it — this doesn't rewrite shared history. Avoid `reset --hard` + force-push on shared branches.

**13. Lightweight vs annotated tags?**
A lightweight tag is just a pointer to a commit. An annotated tag is a full object storing tagger, date, message, and can be GPG-signed. Use annotated tags for releases.

**14. GitFlow vs trunk-based development?**
GitFlow uses multiple long-lived branches (main/develop/feature/release/hotfix), suited to scheduled, versioned releases but prone to merge pain. Trunk-based keeps everyone on one main branch with short-lived branches and frequent merges, guarded by CI and feature flags — ideal for continuous delivery.

**15. How do you remove a secret accidentally committed to Git?**
Rotate/invalidate the secret immediately (it's compromised). Then rewrite history to purge it with `git filter-repo` (or BFG), force-push the cleaned history, and add the file to `.gitignore`. Deleting it in a new commit alone is insufficient — it remains in history.
