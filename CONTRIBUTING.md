# Contributing

Use short English kebab-case branch names and Conventional Commits, such as `feat(web): add main menu`.

| Branch                                                  | Start from    | Open a PR into                                |
| ------------------------------------------------------- | ------------- | --------------------------------------------- |
| `feature/*`, `fix/*`, `refactor/*`, `docs/*`, `chore/*` | `development` | `development`                                 |
| `release/*` (optional stabilization)                    | `development` | `production`, then sync back to `development` |
| `hotfix/*`                                              | `production`  | `production`, then sync back to `development` |

The routine release path is a PR from `development` into `production`. The owner reviews and merges PRs. Keep auto-merge disabled for the initial scaffold. Configure the permanent branches to require pull requests and passing CI and to block force pushes and deletion where GitHub supports it.

The pre-commit hook formats and lints staged files. The commit-msg hook validates Conventional Commits. Run `pnpm check` before pushing. Use semantic versioning from the root manifest and tag approved releases as `v<version>`.
