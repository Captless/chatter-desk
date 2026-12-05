# Chatter Desk agent rules

Read `README.md`, `CHANGELOG.md`, and the `version` in `package.json` at the
start of every session. They are the source of truth for behavior, history, and
version.

Version control is mandatory:

- Any implementation, fix, or push must leave version records current.
- Add a `CHANGELOG.md` entry for user-visible changes; bump `package.json`
  version using semver:
  - patch: bug fix,
  - minor: backward-compatible feature,
  - major: breaking change.
- Settings displays `packageJson.version`; never hardcode the version in UI.
- Commit bodies state the version and a short summary of the change.
- Update `README.md` when behavior, setup, or deployment changes.

Before commit or push, run `npm run typecheck`, `npm run lint`,
`npm run test:run`, and `npm run build`. Never force-push.
