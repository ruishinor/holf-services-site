# Repository development and release instructions

- Canonical integration branch: main. Use focused feature branches and pull requests.
- Read docs/RELEASE.md before changing release or hosting settings or deploying.
- Continue development, local builds and GitHub validation independently of hosting availability. Batch related changes into logical commits and reconcile overlapping PRs before a release.
- Every pushed branch revision must receive GitHub validation. Superseded runs may be cancelled. Do not remove checks to obtain green results.
- Vercel automatic Git deployments are disabled intentionally. Never re-enable them for routine development. Do not create a hosted preview for every commit, or retry a rate-limited build repeatedly.
- Create a protected hosted preview only when it adds meaningful visual, functional or deployment-specific evidence. Identify its exact SHA and maintain one canonical candidate.
- Merge only reviewed, conflict-free changes with successful required GitHub checks. Before production, certify the exact current main SHA with the full release matrix and PowerShell checks, stage a production deployment, verify it, then promote it.
- Preserve existing security settings, deployment protection and a known-good rollback target. Do not claim live production until the canonical domain and deployed SHA are verified.
- No new external credentials are required for the documented dashboard/connected-tool release procedure. Do not commit credentials, provider state, or bypass secrets.
- Report implementation, integration, validation, hosting and production status separately. Disclose verification limitations. No arbitrary waiting periods or commit-count thresholds.
