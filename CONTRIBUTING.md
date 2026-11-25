# Contributing

Use focused changes on a branch and a pull request against main. Follow [AGENTS.md](AGENTS.md) and [the controlled release procedure](docs/RELEASE.md).

For local verification, use the existing commands:

    npm ci
    npm run validate

GitHub Actions validates pushed revisions and pull requests, including the PowerShell toolkit on Windows. Routine development does not trigger hosted deployments. Preserve the shared bilingual components, security controls and unrelated functionality. For responsive or visual work, include relevant browser checks and screenshots where available; distinguish measured outcomes from design recommendations.

Merge only after reviewing the current diff and required checks. Follow the release procedure for explicit preview and production deployments.
