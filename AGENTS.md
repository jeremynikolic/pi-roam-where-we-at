# Releases

Every release is tagged on GitHub as `v<version>`, with a GitHub release of the same name.

1. Set the version in `package.json`, `plugin.json` and `package-lock.json` (all three equal).
2. Add a `## [<version>]` heading to `CHANGELOG.md` (the Plugins page shows it as "What's new").
3. `npm run check && npm test`
4. Commit and push, then `git tag -a v<version> -m v<version> && git push origin v<version>`.
5. `gh release create v<version> --title v<version> --notes "<the changelog entry>"`
