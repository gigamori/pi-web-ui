# Contributing

Thank you for helping. This repository holds `@gigamori/pi-web-ui`, the chat UI components of
[pi-studio](https://github.com/gigamori/pi-studio). It is a fork of `packages/web-ui` of the
[pi repository](https://github.com/earendil-works/pi); see [PROVENANCE.md](PROVENANCE.md).

## License of contributions

By opening a pull request you agree that your contribution is licensed under the MIT License,
the same license as this repository (see [LICENSE](LICENSE)).

## Before you open a pull request

Run the same checks as CI from the repository root (Node.js 24):

```bash
npm ci --ignore-scripts
npm run build
npx tsc --noEmit
npx biome lint --error-on-warnings .
(cd example && npx tsc --noEmit)
```

- `npm run check` rewrites files with Biome; the commands above only report.
- Update `README.md` for a change to the public API or a component, and `CHANGELOG.md` for a
  change that users of the components can see.

## What to leave to the maintainer

- Do not change `version` in `package.json`.
- Avoid changing `package-lock.json`, `.github/` and `scripts/ci/` unless the change is the point
  of the pull request; say so in the description when it is.

## How pull requests are merged

Pull requests are merged by squash after the `ci-gate` check passes.

## Security issues

Do not open a public issue. See [SECURITY.md](SECURITY.md).
