# Approved Git History Cleanup — Execution Plan

**Status: PREPARED ONLY — NOT EXECUTED**  
Prepared: 2026-11-21. The repository owner authorized preparation to remove only `.dev-account-2`. This is not authorization to run the rewrite or update GitHub.

## 1. Current situation

- `.dev-account-2` was not opened. No credentials were displayed or used, and no external service was contacted.
- Credential issuer, account status, and revocation remain unconfirmed. Credential revocation must be completed before any rewritten history is pushed.
- The current branch is `staging`. At inspection, the worktree had 100 modified tracked paths, 96 untracked paths, and 0 staged paths. Creating this report adds one untracked report file; preserve all of it.
- No Git history rewrite, stage, commit, reset, clean, stash, checkout, rebase, or push was performed.
- Local metadata identifies 2 affected local branches (`main`, `staging`); 2 affected cached remote-tracking branch refs (`origin/main`, `origin/staging`; `origin/HEAD` is a symbolic pointer); 0 local tags; 53 affected refs under `refs/agents/*` across 3 session groups; and 161 under `refs/cline/*` across 11 session groups. That is 219 affected refs if the symbolic `origin/HEAD` pointer is counted, or 218 direct refs. These are local records, not proof of current GitHub state. Checkpoint refs are local-only and must not be pushed.
- Metadata shows four separate path-add events: the original addition and three later checkpoint additions. No commit IDs or file contents are included here.

## 2. Backup and recovery plan

Do this only after separate execution approval and after choosing a new, encrypted, access-restricted backup location outside the project and preferably outside OneDrive. The full copy contains the sensitive file and all private work; do not upload or share it.

1. Freeze edits and all pushes. Record branch/ref names and a names-only `git status` snapshot in the secure backup. Never record file contents or secret values.
2. Copy the **entire project directory**, including `.git`, ignored files, modified tracked files, and untracked files, with a new destination that does not already exist. Do not use mirror/delete options:

   ```powershell
   $Project = 'C:\Users\akash\OneDrive\Desktop\HRM software'
   $Backup = 'D:\SECURE_BACKUP\HRM-before-history-cleanup'
   if (Test-Path -LiteralPath $Backup) { throw 'Choose a new backup destination; do not overwrite.' }
   robocopy $Project $Backup /E /COPY:DAT /DCOPY:DAT /R:1 /W:1 /XJ /NP /NFL /NDL
   if ($LASTEXITCODE -ge 8) { throw 'Backup copy reported a failure; stop and investigate.' }
   ```

   Replace `D:\SECURE_BACKUP` with an encrypted location selected by the owner. Robocopy codes below 8 are nonfatal status codes; confirm the copy completed and inspect a read-only listing before proceeding. Do not use `/MIR`.
3. In the backup copy, create a Git bundle containing all refs/commits. The bundle does **not** contain dirty working files, so it supplements the full directory copy:

   ```powershell
   git -C $Backup bundle create (Join-Path $Backup 'all-refs.bundle') --all
   git -C $Backup bundle verify (Join-Path $Backup 'all-refs.bundle') *> $null
   if ($LASTEXITCODE -ne 0) { throw 'Bundle verification failed; stop.' }
   ```

   Do not display bundle contents or object IDs. Keep both backups private and retain them until the rewritten repository and user-work recovery have been verified.
4. Create a fresh, isolated rewrite mirror outside the project from the backed-up repository or, after later remote inspection, from the authoritative remote. Never run the rewrite in the live working directory. Confirm the copy includes all intended refs before filtering. Stop if any ref is missing or the backup is incomplete.
5. Keep the original project directory untouched as the recovery source. If validation fails, discard only the isolated rewrite copy after owner review; restore work from the full backup, not by resetting or cleaning the original.

## 3. Exact path-only rewrite command (for later approval)

Run only inside the fresh isolated mirror after confirming `git-filter-repo` is already available and its installed version supports the command. Do not install it as part of this preparation. The command intentionally preserves empty commits so existing ref names can be retained. It removes only this exact repository path:

```powershell
$Rewrite = 'D:\SECURE_BACKUP\HRM-history-rewrite.git'
git -C $Rewrite filter-repo --path .dev-account-2 --invert-paths --prune-empty never
```

If the tool refuses to run, or says the repository is not a fresh clone, stop. Do not add `--force` to bypass its safety check. Confirm the option is supported by the installed tool before execution.

## 4. Verification after rewrite (for later approval)

Run checks only in the isolated rewrite mirror. These commands report counts/status, not file contents or object IDs:

```powershell
$Remaining = @(git -C $Rewrite log --all --full-history --format= --name-only -- .dev-account-2 | Where-Object { $_ -eq '.dev-account-2' })
if ($Remaining.Count -ne 0) { throw 'The path remains reachable in rewritten history.' }

$ObjectPathMatches = @(git -C $Rewrite rev-list --objects --all | ForEach-Object {
  $parts = $_ -split ' ', 2
  if ($parts.Count -eq 2 -and $parts[1] -eq '.dev-account-2') { $parts[1] }
})
if ($ObjectPathMatches.Count -ne 0) { throw 'The path remains in an object reachable from a ref.' }

git -C $Rewrite for-each-ref --format='%(refname)' refs/heads refs/tags refs/remotes refs/agents refs/cline
git -C $Rewrite status --short
```

Compare the ref-name list with the saved pre-rewrite inventory. Verify expected branches/tags/checkpoint refs are present, no unrelated paths were selected for filtering, and the isolated working tree has no unintended changes. Git object storage can retain unreachable objects until garbage collection; this does not mean they remain in reachable branch history. Do not run garbage collection as part of this plan without a separately reviewed backup and approval.

Also do a names-only audit of tracked environment files, logs, credential-like filenames, local databases, uploads, build output, and private reports before publication. A path-only rewrite of `.dev-account-2` does not remove any other sensitive path. Review findings individually; do not broaden this rewrite without a separate scope decision.

## 5. GitHub coordination procedure (not performed)

Cached `origin/*` refs can be stale. The live GitHub repository, tags, pull-request refs, forks, and caches have not been checked. When explicitly authorized later:

1. Name a repository owner as incident coordinator. Tell collaborators to stop pushes and edits during the agreed maintenance window. Complete credential revocation first.
2. Inspect the actual GitHub remote in a controlled session using names-only output. Record branch, tag, and pull-request ref names and compare them with the local inventory. Do not print object IDs or any path content. If unexpected refs exist, stop and expand the reviewed scope before rewriting.
3. Make a fresh mirror of the authoritative remote, retain an encrypted pre-rewrite mirror, filter only `.dev-account-2`, and run all checks above. Do not use `git push --mirror`, `git push --all`, or a blanket tag push.
4. Coordinate with repository admins to handle branch protection and PR refs. After review and explicit push approval, update only the affected remote branches using `--force-with-lease` against the previously observed remote tips. Update a tag only if live inspection proves that tag contains the path and the owner separately approves changing it. Do not push `refs/agents/*` or `refs/cline/*` checkpoint refs.
5. Re-list remote branch/tag/PR ref names and verify rewritten branches no longer reach the path. Review GitHub Actions artifacts, cached raw-file links, pull requests, forks, and other copies; a history rewrite cannot erase copies held by forks, caches, or people.

Future remote inspection commands (contact GitHub; **not to run now**):

```powershell
git ls-remote --heads --tags origin | ForEach-Object { ($_ -split '\s+')[1] }
git ls-remote origin 'refs/pull/*' | ForEach-Object { ($_ -split '\s+')[1] }
```

These deliberately print only ref names. Do not include raw `ls-remote` output because it also contains object IDs.

## 6. Collaborator impact and synchronization

Rewriting history changes commit identities for commits after the removed path was introduced. Old clones, branches, and forks still contain the old history. A collaborator who merges or pushes an old branch can reintroduce `.dev-account-2`.

After the coordinated update, collaborators should preserve their local work separately, make a fresh clone of the rewritten repository, and manually reapply only reviewed, secret-free changes. They should not merge old branches into rewritten branches or push old clones. Repository admins should review forks and PR branches and provide case-specific instructions. Keep a list of collaborators and confirm synchronization before reopening pushes.

## 7. Required approvals and GO/NO-GO

**GO for preparation only. NO-GO for execution or push.** The owner has authorized this plan, not the rewrite. Before execution, require documented confirmation that affected credentials have been identified and revoked/rotated, separate explicit authorization to run the isolated rewrite, and a later explicit authorization for any GitHub ref update. Any uncertainty in backup completeness, actual remote scope, tool safety, or collaborator coordination means stop.

## Exact commands proposed for a later approved run

The following are examples with destination placeholders. They have **not** been executed. Choose and verify new secure paths before running. The backup and bundle commands come first; the filter command applies only in the isolated rewrite mirror.

```powershell
# Full preservation copy: choose a new encrypted destination outside the project.
$Project = 'C:\Users\akash\OneDrive\Desktop\HRM software'
$Backup = 'D:\SECURE_BACKUP\HRM-before-history-cleanup'
if (Test-Path -LiteralPath $Backup) { throw 'Choose a new backup destination; do not overwrite.' }
robocopy $Project $Backup /E /COPY:DAT /DCOPY:DAT /R:1 /W:1 /XJ /NP /NFL /NDL
if ($LASTEXITCODE -ge 8) { throw 'Backup copy reported a failure; stop and investigate.' }

# Preserve Git commits and refs separately from dirty working files.
git -C $Backup bundle create (Join-Path $Backup 'all-refs.bundle') --all
git -C $Backup bundle verify (Join-Path $Backup 'all-refs.bundle') *> $null
if ($LASTEXITCODE -ne 0) { throw 'Bundle verification failed; stop.' }

# Only after preparing and checking a fresh isolated mirror.
$Rewrite = 'D:\SECURE_BACKUP\HRM-history-rewrite.git'
git -C $Rewrite filter-repo --path .dev-account-2 --invert-paths --prune-empty never
```

No command above has been run. Await separate explicit execution approval after the prerequisites are satisfied.
