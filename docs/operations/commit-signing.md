# Commit signing

Every commit is signed with an SSH key. Set this up once per developer.

1. `ssh-keygen -t ed25519 -C "<email>" -f ~/.ssh/family-hub-signing`
2. `git config --global gpg.format ssh`
3. `git config --global user.signingkey ~/.ssh/family-hub-signing.pub`
4. `git config --global commit.gpgsign true`
5. `git config --global tag.gpgsign true`
6. Add the line `<email> <contents of the .pub file>` to `~/.ssh/allowed_signers`.
7. `git config --global gpg.ssh.allowedSignersFile ~/.ssh/allowed_signers`
8. Upload the `.pub` file in GitHub under Settings, SSH and GPG keys, New SSH key, Key type `Signing Key`.
9. Check with `git log --show-signature -1`.

## What CI checks

The `signed-commits` job runs on every pull request. It lists the pull request's commits from the GitHub API and fails when any commit has `commit.verification.verified` other than `true`. It does not run `git verify-commit` and does not read the committer name.

- A commit is verified only when its signing key is uploaded to the author's GitHub account as a Signing Key, and the committer email is a verified email on that account.
- GitHub signs Dependabot commits and the commits it creates in the web interface (squash and merge, rebase and merge, web edits), so they verify. The job does not skip bots or labels.
- A rebase or amend that is not re-signed leaves the commit unsigned and the job red. Rebase with signing on.
- The job reads the pull request with the workflow `GITHUB_TOKEN`. No personal access token is used.
- A failed run prints `<sha> not verified (<reason>)` per commit, for example `unsigned` or `unknown_key`.

Branch protection and required status checks are unavailable on a private repository on the GitHub Free plan. This job is the only gate, and the repository owner reads its result before merging.
