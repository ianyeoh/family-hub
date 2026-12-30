# Secret scanning

gitleaks scans every commit before it is made and every push and pull request in CI. The pinned version is `8.30.1`. The configuration is `.gitleaks.toml` and it adds no allow-list.

## Install

macOS:

```
brew install gitleaks
```

Linux: download `gitleaks_8.30.1_linux_x64.tar.gz` and `gitleaks_8.30.1_checksums.txt` from the [gitleaks releases page](https://github.com/gitleaks/gitleaks/releases/tag/v8.30.1), verify the archive, and put `gitleaks` on `PATH`.

```
echo "551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb  gitleaks_8.30.1_linux_x64.tar.gz" | sha256sum -c -
sudo tar -xzf gitleaks_8.30.1_linux_x64.tar.gz -C /usr/local/bin gitleaks
gitleaks version
```

## Where it runs

| Place | Command |
|---|---|
| Pre-commit hook | `gitleaks git --pre-commit --staged --redact --no-banner --config .gitleaks.toml` |
| CI job `secrets` | `gitleaks git --redact --no-banner --config .gitleaks.toml` over the pushed history or the pull request range |
| Config test | `pnpm test:secrets` |

The hook stops with `gitleaks missing: see docs/operations/secret-scanning.md` when the binary is not on `PATH`.

## After a leak

1. Stop. Do not push.
2. Report it to the repository owner.
3. Rotate the secret. Deleting the commit is not enough.
