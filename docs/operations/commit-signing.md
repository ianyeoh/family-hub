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
