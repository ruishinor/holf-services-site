# Continuous development, controlled release

This repository uses GitHub for continuous integration and Vercel for deliberate releases. A green CI run is not a live deployment.

## Everyday development

1. Work on a focused branch. Commit related changes together and push whenever a coherent revision is ready.
2. The Validate and PowerShell Toolkit workflows run on pushes (including main) and pull requests. Routine validation retains deterministic build, package, security, accessibility, responsive and functional checks, with Chromium/mobile coverage and selected Firefox/WebKit journeys. Manual Validate dispatch runs the full browser and visual audit, plus advisory live-network checks. Changes to the validation policy itself (workflow, Playwright config, browser runner or workflow contract) automatically run both tiers; an unavailable comparison base conservatively requires the full audit. New revisions may cancel superseded runs of the same ref.
3. Fix actual failures. Prefer observable functionality and usability over exact pixel geometry or implementation details. Keep exact visual baselines in deliberate audits; do not quarantine a functional or security failure merely because it is inconvenient. Use targeted cross-browser checks for changed features, and request the full matrix for shared runtime, browser-sensitive interactions, dependency/platform upgrades or broad layout changes. Record the rationale when selecting additional certification. Keep developing when hosting is unavailable and consolidate overlapping work.
4. Do not create a Vercel preview merely because a commit was pushed. The git.deploymentEnabled setting in vercel.json disables automatic Git deployments on all branches.

## Hosted preview milestone

Use a protected preview when visual review, provider behavior or other deployment-specific verification warrants it. Confirm successful required checks on the exact candidate; use GitHub Actions > Validate > Run workflow on its branch if full pre-merge certification is needed. After dispatch, confirm the run's head SHA is the intended candidate. Run PowerShell Toolkit as well if its required exact-SHA check is missing.

In the [Vercel project dashboard](https://vercel.com/ruishinors-projects-56981c73/holf-services), open Deployments > Create Deployment and enter the full reviewed commit SHA; select the intended non-main branch if prompted. A connected release operator may use the equivalent Vercel deployment API with the exact Git SHA and preview target. Never substitute a newer branch tip without revalidation. Keep the preview protected and noindex. Run the existing verifier from a checkout with the Vercel CLI authenticated and linked to this project:

    npm run preview:verify -- DEPLOYMENT_ID

Review affected routes, both languages, relevant themes, desktop and mobile layouts. Record the SHA and preview URL in the PR; do not use historical preview URLs for acceptance. If quota is exhausted, record the blocker and stop deployment attempts until capacity is available.

## Production release

1. Confirm the consolidated PR is mergeable and its required GitHub checks passed on the current revision. Preserve unrelated work. Do not bypass required GitHub branch rules.
2. Merge to main. Record its exact full SHA and the current known-good production deployment ID. Wait for the required Validate and PowerShell Toolkit workflows to succeed for the resulting main revision. Inspect the actual run's SHA, event and applicable browser step. Review the cumulative diff from the current production revision, not merely the last merge. Require additional targeted or full manual certification when that diff includes shared runtime or significant browser/platform/layout risk, or an unresolved relevant regression. Standalone utilities and routine content changes do not automatically require the exhaustive matrix. An explicit full audit, when required for release, must pass; never waive a known functional or security defect by switching tiers.
3. Confirm in Vercel project settings that automatic assignment of production domains is disabled before creating a staged production deployment. If the setting is unavailable, use the documented Vercel CLI staged production flow from a clean checkout of the certified main SHA instead: authenticate/link the correct existing project, then run vercel deploy --prod --skip-domain. Do not run an ordinary production deploy if staging cannot be guaranteed. Do not introduce CI deployment secrets just for this flow.
4. Create one production-target deployment of the certified main SHA. Wait for READY; confirm project, environment and Git SHA, and ensure the previous live deployment still serves the canonical domain. Verify the staged deployment's affected routes, security headers and relevant behavior before promotion. A protected staged deployment can use the existing preview verifier if its preview/noindex contract applies. Do not promote a preview instead of a production-target build.
5. Check main has not advanced unexpectedly, then explicitly promote the verified production deployment from the dashboard (or connected API). Verify holf.services resolves to that deployment and exact SHA. Run npm run production:verify and check affected routes, including Background, SimpleUtility and the PowerShell Toolkit, when changed. Record the outcome.
6. If a production regression occurs, use the previous known-good immutable production deployment's rollback action; verify the domain and smoke checks again. Do not rebuild the rollback target unnecessarily.

GitHub validation is automated. Hosted deployment and promotion are intentional release-operator actions, not automatic CI jobs. Branch protection and production-domain assignment settings are provider-side gates and must be verified separately. The repository configuration alone cannot prove those gates are enabled.

References: [Vercel Git configuration](https://vercel.com/docs/project-configuration/git-configuration), [Git-reference deployments](https://vercel.com/docs/git), [staging and promotion](https://vercel.com/docs/deployments/promoting-a-deployment).

## Search discoverability at relevant releases

Use the [shared SEO task input](https://github.com/ruishinor/engineering-template/blob/75e094f3cdd6d1104c8a59aa99ec627a26bdc073/.agents/playbooks/seo-discoverability.md) (reviewed reference revision) for a bounded audit or implementation assignment. Apply it to public portfolio routes only. Existing bilingual route contracts, BaseLayout metadata and static-output tests are the starting point; inspect them before changing anything. Do not create generic keyword pages, fabricate credentials or client claims, or expand the portfolio into an unrelated blog.

For changes affecting routes, content metadata or hosting, verify both English and Norwegian canonical paths, reciprocal language alternatives, sitemap coverage, real 404s, legacy redirects, source HTML, and the protected-preview versus canonical-production robots/header distinction. Use existing build, static-output, content and production verification scripts; add focused checks only for an evidenced gap. Evaluate actual recruiter/client search intent separately in both languages and keep authentic background/project descriptions. Search Console or privacy-conscious measurement may be considered with owner authorization; no new tracking by default. Record index eligibility at cutover and later actual search observations separately. These checks supplement existing release procedures, not authorize a deployment or introduce a new mandatory CI job.
