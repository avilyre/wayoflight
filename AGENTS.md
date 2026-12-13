# Repository instructions

- Work in the existing checkout in isolated cloud tasks. Create a worktree only when the user requests one.
- Write code, comments, commits, and documentation in English. Write player-facing copy in Brazilian Portuguese.
- Keep web features mobile-first and reuse the existing tokens and primitives. Keep official game rules and authoritative state in the API.
- Keep source dependencies within each app. The web dependency direction is app → features → shared. Group backend code by domain and introduce layers as responsibilities grow.
- Use the pinned pnpm version, keep the lockfile current, and run `pnpm check` before opening a PR. Run the container smoke checks for deployment changes.
- Open feature PRs against `development` and leave merge approval and execution to the owner.
- Give API errors stable domain codes, document their status and meaning in the architecture guide, and assert both status and code in tests. Display the code on error toasts. Keep success and inline validation messages text-only.
- Use native buttons for in-game menu actions. Use Solid for primary actions, Outline for secondary actions, and Ghost for quiet actions where the design calls for it. Use the shared page header for circular back navigation and the shared Button loading state for pending actions.

## Infrastructure and deployment

- Keep one versioned deployment configuration per environment at the provider's conventional path. Remove superseded configuration in the same PR.
- Validate deployment configuration in CI before merge. Keep automatic deploys behind successful validation.
- Document the cause of a deploy failure before adding configuration. Keep infrastructure changes separate from gameplay changes.
- Preserve applied migration history and TLS verification when changing deployment infrastructure.
- Keep the Dockerfile as the hosted startup contract. Run migrations before starting the API and keep schema selection independent of hosting metadata.
- Keep CI focused on validation. Document provider settings and required variables in the deployment guide.
