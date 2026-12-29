# D-U-I-LIS — CODE GUARD PRO v11 installation pack

This archive is prepared for the repository `gregory-code4u/D-U-I-LIS`. Extract its contents into the repository root, preserving paths. It does not contain or replace any existing HTML, CSS, JavaScript, audio, image, or project configuration files.

## Important
- The repository is currently public. Anyone can still view/download public source. Rulesets do not make a public repository private.
- This package does not include an active `.devcontainer/devcontainer.json`, because that configuration mounts the entire workspace read-only and disables network access; it can interfere with normal development. Enable it separately only if you deliberately want a read-only review environment.
- AI instruction files are policy, not an OS-level security boundary. Do not give AI agents write-capable GitHub tokens, SSH keys, `sudo`, or admin access.
- Do not run `setup/setup.sh` until these files have been merged into `main` and the CODE GUARD workflow has run successfully at least once.

## Recommended installation
1. Create a branch named `security/code-guard-v11` from `main`.
2. Add the files from this archive to that branch, preserving directory structure.
3. Open a pull request and review every added file. The first installation PR will not be checked by the new workflow because `main` does not contain that workflow yet.
4. Merge the installation PR yourself.
5. Run `bash setup/setup.sh gregory-code4u/D-U-I-LIS` from a local trusted terminal with GitHub CLI authenticated as the repository owner. Review the rulesets before confirming.
6. Test with a disposable PR before relying on the protection.

The archive intentionally excludes Python `__pycache__` files.
