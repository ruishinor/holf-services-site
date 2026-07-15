# Holf Services Website Redesign

## End-to-End Remediation and Implementation Plan

Version: 1.0
Status: Implementation-ready
Primary objective: Stabilize, complete and release the existing redesign without expanding the product beyond its present purpose.

---

# 1. Project mandate

The site is Alexander Holf’s personal professional website, operated by the legal entity Holf Services.

The site must support four conversions, in this practical order:

1. Consulting and project work.
2. Professional collaboration.
3. Relevant employment.
4. Community participation through Polaris and related work.

The first three should share one professional contact pathway rather than competing as separate homepage calls to action. Community participation should remain a distinct pathway.

The site must communicate that Alexander works across preparedness, operations, coordination, community leadership and practical software development. It must not imply unsupported experience, product maturity, security, scale, commercial success or technical capability.

The site must remain:

* Static.
* Bilingual.
* Privacy-minimal.
* Accessible according to current best practices, with WCAG 2.2 AA as the working direction.
* Maintainable without a CMS.
* Conservative in what project and operational information it exposes.
* Visually grounded and civilian rather than tactical, corporate or artificial.
* Built on the existing Astro architecture.

---

# 2. Definition of production-ready

The redesign is production-ready only when all of the following are true:

* The complete intended redesign is committed and recoverable.
* The full validation command passes.
* The production build completes successfully.
* All media metadata matches the files actually committed.
* Drawn by Sound has replaced VibratoFlow throughout the public site.
* The SwipeClean portrait has been replaced with an appropriate visual.
* Mobile navigation, language switching and all three themes work.
* Theme state survives navigation, reload, Privacy/Personvern, Back and Forward.
* Native browser history behaves normally.
* The custom previous-page control has a deterministic fallback.
* The portrait-first mobile homepage sequence remains intact.
* Project names remain visible without hover.
* Images preserve their original composition.
* No arbitrary cropping or edge-clipping effects remain.
* No horizontal overflow is present at supported widths.
* No browser console errors or uncaught page errors occur.
* Keyboard navigation works across links, buttons, drawer controls and theme controls.
* Article thumbnails correspond to their linked source articles.
* The footer has been replaced.
* `info@holf.services` is directly visible and usable.
* Project cards are grouped and composed without the isolated-card empty-strip defect.
* Public copy is plain, defensible and natural in both languages.
* Production headers, routes, redirects, sitemap, metadata and privacy statements have been checked against the deployed site.
* A rollback point exists for the exact released commit.

A successful build alone does not satisfy this definition.

---

# 3. Global execution rules

## 3.1 Sequential dependency rule

No module may begin until the preceding module’s exit gate has passed.

The order is mandatory because later changes depend on stable source control, correct media references and known routing behaviour.

## 3.2 Change-control rule

Use one stabilization branch for the complete remediation. Preserve logical separation through commits rather than creating unnecessary parallel branches.

Recommended branch:

`stabilization/redesign-production-2026-07`

Each module should produce one or more focused commits. Do not combine unrelated media, copy, routing and test changes in one commit.

## 3.3 Validation rule

Every material behavioural change must include its validation in the same module and normally in the same commit.

Do not defer tests until the end.

## 3.4 Evidence rule

Do not claim that a requirement is complete because code appears to support it. Requirements involving browser behaviour must be verified through an executable test or documented manual acceptance check.

## 3.5 Scope rule

The following are explicitly outside scope:

* Replacing Astro.
* Adding React, Vue or another application framework.
* Adding a CMS.
* Adding a database.
* Adding authentication.
* Adding analytics without a separate decision.
* Adding a contact-form backend.
* Adding a service worker or PWA.
* Adding search.
* Adding user accounts.
* Adding a large component library.
* Rebuilding the brand from scratch.
* Creating fake product interfaces.
* Publishing detailed operational or security-sensitive project information.
* Introducing new projects solely to fill layout space.
* Creating additional themes beyond Light, Dark and Classic.
* Adding motion or animation systems beyond the current restrained interactions.
* Adding a dynamic image service or CDN merely to solve local media sizing.
* Migrating internal repository names unless required for the public website.

---

# 4. Module 0 — Baseline preservation and recoverability

## 4.1 Bottleneck identification

The current redesign exists primarily as an uncommitted working tree. This is the largest project-level risk.

Any remediation attempted before creating a recoverable checkpoint could make it difficult to distinguish:

* Existing redesign work.
* New remediation work.
* Accidental deletion.
* Generated output.
* Unintended formatting changes.
* Necessary rollback content.

The project must first establish a precise, recoverable baseline.

## 4.2 Anti-complexity guardrails

Do not:

* Rebase the redesign onto another branch during this module.
* Restructure the Git history.
* Split the redesign into historical pseudo-commits.
* rename files for cleanliness before the checkpoint.
* run broad formatters across the repository.
* merge into `main`.
* tag this checkpoint as a release.

The purpose is preservation, not improvement.

## 4.3 Implementation and validation

### Implementation steps

1. Confirm the expected repository root.
2. Confirm the current branch and commit.
3. Record the current `git status`.
4. Review `.gitignore`.
5. Ensure the following are not accidentally staged:

   * `node_modules`.
   * build output that should remain generated.
   * local environment files.
   * browser traces.
   * temporary screenshots.
   * editor metadata.
   * local logs.
6. Create the stabilization branch from the existing redesign branch.
7. Stage the intended redesign snapshot.
8. Inspect:

   * staged file list.
   * staged diff summary.
   * deleted files.
   * untracked files.
   * large binary files.
9. Commit the snapshot with an explicit status label.

Recommended message:

`chore: checkpoint current redesign before production remediation`

10. Push the branch.
11. Confirm that local and remote hashes match.

### Validation checks

* Working tree is clean after the checkpoint commit.
* Remote branch exists.
* Remote branch points to the same commit.
* No secrets or local environment files are committed.
* The site can still be installed and built from the checkpoint.
* The checkpoint is clearly described as unvalidated.

### Tests

Run only baseline-safe checks:

* `npm ci`
* existing static analysis command
* existing build command

Record failures without changing source during this module.

## 4.4 Adversarial review

Potential failure: a generated file may be mistaken for source and committed.

Correction:

* Compare generated directories against the existing `.gitignore`.
* Do not add build output solely because it is present in the ZIP.
* Preserve only source and intentionally versioned assets.

Potential failure: the checkpoint could accidentally be presented as a release.

Correction:

* Do not merge it.
* Do not create a semantic version tag.
* State “unvalidated checkpoint” in the pull-request description or branch notes.

Potential failure: secrets could be present in ignored or newly tracked files.

Correction:

* Search staged filenames and staged text for common credential patterns.
* Stop immediately if private keys, tokens, `.env` values or provider credentials appear.

## 4.5 Failure handling

If the working tree cannot be cleanly checkpointed:

1. Stop.
2. Create a local archive of the repository excluding `node_modules`.
3. Record the hash of the archive.
4. Identify the blocking file or Git state.
5. Resolve the Git-state issue without modifying application content.
6. Repeat the staged-diff inspection.

If the pushed branch hash differs from local:

1. Stop.
2. Do not continue on the branch.
3. fetch the remote.
4. inspect divergence.
5. resolve the discrepancy before any remediation work.

## 4.6 Retrospective analysis

This module adds no user-facing value. It provides the recoverability required for every later module.

Long-term alignment: strong.
Current-status improvement: establishes the first reliable source-control checkpoint for the redesign.

## Module 0 exit gate

Proceed only when:

* The redesign is committed.
* The branch is pushed.
* The working tree is clean.
* The checkpoint can be rebuilt.
* No secret exposure is detected.

---

# 5. Module 1 — Media integrity, composition preservation and public naming

## 5.1 Bottleneck identification

The current validation gate fails because four replaced images retain stale registry dimensions.

Media references are also inconsistent because:

* Drawn by Sound is still publicly named VibratoFlow.
* The related filename still uses `vibratoflow`.
* SwipeClean uses an unrelated portrait.
* Exact duplicate assets exist.
* A hover-scale interaction can clip image edges.
* At least one article image is excessively large.
* The present registry does not prevent all avoidable media drift.

Until media identity and references are corrected, later content and layout work will be built on unstable paths.

## 5.2 Anti-complexity guardrails

Do not:

* Add a third-party image CDN.
* Add runtime image processing.
* Add an asset-management service.
* Generate multiple artistic variants for every image.
* Create arbitrary crops.
* rebuild the media component from scratch.
* migrate all media formats merely for consistency.
* create a fake SwipeClean interface.
* rename the internal software repository unless separately required.

Use the existing media registry and component.

## 5.3 Implementation and validation

### 5.3.1 Correct replaced-image metadata

Update the registry to match the committed files:

* `polaris-sunset.webp`: 1344 × 1800.
* `alexander-holf-portrait.webp`: 523 × 661.
* `beredskap101.webp`: 483 × 726.
* current `vibratoflow.webp`: 760 × 547 before rename.

Do not alter the image files merely to make them match stale metadata.

### 5.3.2 Rename VibratoFlow to Drawn by Sound

Rename the public media file:

`vibratoflow.webp` → `drawn-by-sound.webp`

Update:

* Media registry key.
* Project data.
* Norwegian project title.
* English project title.
* Alt text.
* Project cards.
* Project-detail headings.
* Metadata.
* Open Graph references.
* Sitemap output.
* Tests.
* Any article or cross-project references.
* Public route slugs.

Expected public routes:

* `/en/projects/drawn-by-sound/`
* `/no/prosjekter/drawn-by-sound/`

Add permanent redirects from the old public routes:

* `/en/projects/vibratoflow/`
* `/no/prosjekter/vibratoflow/`

The public name `VibratoFlow` must no longer appear in rendered pages.

Internal repository references can remain unchanged where changing them creates no user benefit.

### 5.3.3 Replace the SwipeClean portrait

Use the following decision sequence:

1. Search the project assets for a genuine, current and safe-to-publish SwipeClean screenshot.
2. Verify that it reflects the actual product rather than an obsolete or speculative interface.
3. Use it only if it is sufficiently legible in the card without cropping.
4. Where no suitable screenshot exists, create one restrained static vector or concept illustration.

The fallback concept visual should communicate:

* A photo collection.
* Swipe-based review.
* Local cleanup or removal.
* Privacy or device-local handling only where that is actually part of the product.

It must not include:

* Fake performance numbers.
* Fake user counts.
* Fake app-store ratings.
* Unsupported interface screens.
* Unsupported AI features.
* A portrait.
* Generic cleaning equipment.
* A design that implies production maturity beyond the current project.

The visual should be labelled internally as a concept asset. Public copy may state “concept visual” where misinterpretation is otherwise likely.

### 5.3.4 Preserve image composition

Retain `contain` or natural-size presentation for images requiring full composition.

Remove scale-based hover or focus effects that can clip image edges inside `overflow: hidden` containers.

Permitted adjustments:

* Proportional resizing.
* Web-safe compression.
* Metadata removal.
* Format conversion.
* Small neutral canvas padding where needed.
* Background treatment around the complete image.
* Container-height changes.

Prohibited adjustments:

* Arbitrary centre cropping.
* Subject-removing crops.
* Stretching.
* Edge clipping on hover.
* Reframing that changes the meaning or composition.

### 5.3.5 Resolve duplicates

Use file hashes to identify exact duplicates.

For each duplicate:

* Select one canonical source path.
* Update all references.
* Remove the redundant copy.

Retain separate files only when they are intentionally different presentation derivatives.

### 5.3.6 Control oversized media

Optimize the approximately 6.8 MB article image.

Requirements:

* Preserve composition.
* Preserve sufficient reading quality.
* Use an appropriate dimensions ceiling based on actual rendered width.
* Prefer WebP or AVIF only when browser support and current pipeline support are already adequate.
* Do not add a runtime conversion dependency.

Add a media byte-size budget to the existing validation script.

Recommended initial thresholds:

* Standard card image: warning above 500 KB.
* Standard card image: failure above 1 MB.
* Article hero image: warning above 1 MB.
* Article hero image: failure above 2 MB.

Exceptions must be explicitly documented in the registry rather than silently ignored.

### 5.3.7 Extend media validation

Extend the existing media check to fail on:

* Missing files.
* Incorrect width.
* Incorrect height.
* Duplicate public identifiers.
* Registry paths that do not exist.
* Public media files that are unintentionally unregistered.
* Exact duplicate files without an explicit exception.
* Files above the configured hard byte limit.
* Old `vibratoflow` public media references.
* SwipeClean still referencing the portrait.

### Unit and integration tests

Add or update tests for:

* Correct dimensions for all four replaced assets.
* Existence of `drawn-by-sound.webp`.
* Absence of public `vibratoflow.webp` references.
* Redirects from both old language routes.
* Public title rendered as Drawn by Sound.
* SwipeClean image is not the portrait.
* Images retain `object-fit: contain` or natural presentation where required.
* No project-card image scale transform on hover or focus.
* Media registry has no duplicate paths or identifiers.
* Byte-size thresholds.

## 5.4 Adversarial review

Potential failure: renaming routes could break external links.

Correction:

* Add permanent redirects.
* Test old and new routes.
* Ensure the old routes do not produce duplicate canonical pages.

Potential failure: a generated SwipeClean visual could be mistaken for a real screenshot.

Correction:

* Avoid realistic phone mockups unless based on the actual product.
* Prefer a symbolic vector.
* Record the asset as a concept visual.

Potential failure: `contain` could create inconsistent card appearance.

Correction:

* Adjust the media container rather than crop the source.
* Use consistent background and padding rules.
* Allow content-type-specific aspect containers where necessary.

Potential failure: strict byte budgets could reject a necessary high-detail image.

Correction:

* Allow explicit, documented exceptions.
* Do not weaken the global check without identifying the exceptional asset.

## 5.5 Failure handling

If the Drawn by Sound route rename causes build collisions:

1. Stop.
2. Confirm no old and new page files generate the same route.
3. Keep the new route as canonical.
4. implement provider-level or static redirect configuration.
5. Rebuild and inspect generated paths.

If no appropriate SwipeClean visual is available:

1. Use a temporary plain project mark containing the project name.
2. Do not keep the portrait.
3. Mark the concept visual as an unresolved release item.
4. Generate the final static vector before the release module.

If media validation reports additional mismatches:

1. Treat the file as source of truth.
2. Confirm the replacement was intentional.
3. Update registry metadata only after manually opening the file.
4. Do not batch-accept mismatches without inspection.

## 5.6 Retrospective analysis

This module restores confidence in the media system without abandoning composition preservation.

Long-term alignment: strong.
Current-status improvement: restores the validation gate’s media foundation and completes the public rename.

## Module 1 exit gate

Proceed only when:

* Media validation passes.
* Drawn by Sound is public everywhere.
* Old routes redirect correctly.
* SwipeClean no longer uses the portrait.
* No arbitrary image clipping remains.
* Duplicate and oversized-media findings are resolved or explicitly documented.

---

# 6. Module 2 — Site identity, contact pathway and footer replacement

## 6.1 Bottleneck identification

The current site does not clearly explain the relationship between Alexander Holf and Holf Services. The footer uses weak wording and fails to support the main conversion.

The public email also depends on deployment configuration despite being an intentionally public, required contact address.

This creates avoidable ambiguity at the moment visitors decide whether to make contact.

## 6.2 Anti-complexity guardrails

Do not:

* Build a contact form.
* Add form processing.
* Add a CRM.
* Add booking software.
* Add a chatbot.
* Add multiple competing CTA systems.
* Add a separate corporate Holf Services identity system.
* Create service packages that do not yet exist.
* use an environment variable for an email address that is deliberately public and invariant.

## 6.3 Implementation and validation

### 6.3.1 Establish brand architecture

Use this relationship consistently:

* Alexander Holf is the primary public identity.
* Holf Services is the legal entity operating the website.
* The site is a personal professional website, not a separate corporate consultancy site.
* Consulting and project work can be accepted through Holf Services without presenting it as a larger organization.

Remove phrases such as:

* “Business umbrella.”
* “The business behind this site.”
* Any wording that implies multiple staff, departments or established service lines.

### 6.3.2 Make the public email deterministic

Store:

`info@holf.services`

in the committed site-content source.

Do not require `PUBLIC_CONTACT_EMAIL` for the primary public email.

Remove the environment-variable dependency unless it serves another verified deployment purpose.

Render the address as:

* Visible text.
* A working `mailto:` link.
* Accessible link text.
* Available in both languages.
* Present on the contact page.
* Present in the pre-footer contact band.

### 6.3.3 Consolidate the professional CTA

Use one primary professional CTA.

English:

`Discuss work or collaboration`

Norwegian:

`Snakk om arbeid eller samarbeid`

This CTA should cover:

* Consulting.
* Project work.
* Collaboration.
* Relevant employment.

Community participation should use a separate Polaris-oriented route or link.

### 6.3.4 Replace the footer

Add a compact contact band above the utility footer.

English:

> Relevant role, project or collaboration?
> [info@holf.services](mailto:info@holf.services)

Norwegian:

> Aktuell rolle, prosjekt eller samarbeid?
> [info@holf.services](mailto:info@holf.services)

Use a compact legal and utility footer.

English:

> Alexander Holf’s personal site. Operated by Holf Services.
> © 2026 Holf Services · Oslo, Norway
> LinkedIn · GitHub · Privacy

Norwegian:

> Alexander Holfs personlige nettsted. Drevet av Holf Services.
> © 2026 Holf Services · Oslo, Norge
> LinkedIn · GitHub · Personvern

Footer requirements:

* No slogan.
* No isolated copyright symbol.
* No large empty columns.
* No “business umbrella.”
* No excessive mobile height.
* No repeated primary navigation.
* No automatic year logic unless already present and reliable.
* “Back to top” may remain as a low-priority utility but must not dominate.

### 6.3.5 Contact-page structure

Order the contact page as:

1. Plain invitation to contact.
2. Email.
3. Relevant areas:

   * Consulting or project work.
   * Collaboration.
   * Relevant employment.
4. LinkedIn.
5. GitHub where useful as work evidence.
6. Community participation route.

Do not imply availability, response times or service scope unless confirmed.

### Tests

Add tests for:

* `info@holf.services` visible on both contact routes.
* `mailto:info@holf.services` valid.
* Contact band visible on representative non-home and home pages.
* Footer text localized correctly.
* Privacy/Personvern links correct.
* No “business umbrella” text rendered.
* No dependency on an absent contact-email environment variable.
* Footer does not create horizontal overflow.
* Footer remains compact at 360 px width.
* Keyboard focus is visible on all footer links.

## 6.4 Adversarial review

Potential failure: presenting consulting first could imply a mature consulting practice.

Correction:

* Use neutral work-and-collaboration language.
* Do not publish service packages, client claims or delivery guarantees.

Potential failure: public email could attract spam.

Correction:

* Accept this as a known consequence of the explicit requirement.
* Do not add fragile JavaScript obfuscation that harms accessibility.
* Use provider-side spam filtering.

Potential failure: footer wording could imply Holf Services owns Alexander’s projects or community work.

Correction:

* State only that Holf Services operates the site.
* Keep project ownership and organizational relationships in relevant project content.

## 6.5 Failure handling

If the mail link is altered by a deployment transformation:

1. Inspect generated HTML.
2. Verify exact `mailto:` output.
3. Remove any environment substitution layer.
4. rebuild and retest.

If the footer becomes too tall on mobile:

1. Remove decorative spacing.
2. collapse metadata to two or three short rows.
3. retain full email visibility.
4. do not solve the problem by shrinking text below accessible sizes.

## 6.6 Retrospective analysis

This module clarifies identity and creates a direct conversion path without adding backend complexity.

Long-term alignment: strong.
Current-status improvement: replaces one of the weakest site components and removes a deployment-dependent contact failure.

## Module 2 exit gate

Proceed only when:

* Brand relationship is unambiguous.
* Public email appears reliably.
* The new footer works in both languages.
* The professional and community contact paths are distinct.
* No contact backend has been introduced.

---

# 7. Module 3 — Project hierarchy, disclosure model and card composition

## 7.1 Bottleneck identification

The current project index treats projects with different maturity and evidence as equally important.

This causes:

* Weak prioritization.
* An isolated final card.
* An empty final strip.
* Excessive equivalence between active work, working tools and concepts.
* Pressure to disclose too much detail in order to justify every project page.

The information architecture must distinguish maturity and purpose without turning the site into a product catalogue.

## 7.2 Anti-complexity guardrails

Do not:

* Add artificial projects to fill the grid.
* Stretch the final project across an entire row.
* Add a filtering system.
* Add tags that require complex interaction.
* Add sorting controls.
* Build a searchable project database.
* Add maturity scores.
* expose private repositories or operational details.
* create technical case-study sections where the concept is more valuable than the implementation breakdown.

## 7.3 Implementation and validation

### 7.3.1 Define project groups

Use three clear groups.

Suggested structure:

1. **Active work and communities**
2. **Tools and software**
3. **Concepts and experiments**

The exact membership should be based on current truth, not visual convenience.

Each project should have one explicit public status value drawn from a small controlled set:

* Active.
* Working build.
* In development.
* Concept.
* Paused.
* Archived.

Avoid vague status phrases such as “active private build” unless privacy is itself relevant to the visitor.

### 7.3.2 Recompose the project index

Use group-specific grids.

Example:

* Six higher-priority items in a three-column desktop grid.
* Four lower-priority concepts in a two-column desktop grid.
* One column on narrow mobile.
* Two columns only where minimum card width remains readable.

This resolves the isolated final card without giving it false visual weight.

### 7.3.3 Preserve permanent project titles

Project titles must remain visible in the static card markup.

Do not:

* Reveal titles only on hover.
* overlay titles on images with insufficient contrast.
* require focus or animation to understand the card.

### 7.3.4 Maintain equal card height within rows

Use:

* Grid stretch.
* Full-height card link.
* Flex column for the card body.
* CTA or metadata aligned consistently at the card bottom where appropriate.

Do not force every card on the entire page to the same fixed height. Equalize cards within the same visual group and breakpoint.

### 7.3.5 Replace the public case-study template

Use a conservative public structure:

1. What it is.
2. Why it exists.
3. Current state.
4. Alexander’s contribution.
5. What can be shown publicly.
6. Relevant public link, when appropriate.

Optional sections may include:

* Key concept.
* Intended user.
* Current limitation.
* Next public milestone.

Do not require public disclosure of:

* Detailed architecture.
* Security controls.
* Sensitive data sources.
* Operational procedures.
* Failure modes that create risk.
* Private users or stakeholders.
* Internal roadmaps.
* Unreleased repositories.
* Exact implementation breakdown where it creates no reciprocal value.

### 7.3.6 Create a disclosure check

For each project, answer before publication:

* Does this information help a relevant visitor understand the work?
* Is it true and current?
* Can it be supported?
* Is it safe to publish?
* Does it expose people, infrastructure, methods or vulnerabilities?
* Would the project still be clear if this detail were removed?

Remove details that do not pass.

### Tests

Add tests for:

* Every project belongs to one valid group.
* Every project uses one valid public status.
* Drawn by Sound appears in the intended group.
* Project titles are present and visible without hover.
* No final isolated-card empty-strip layout at supported desktop widths.
* Card heights within each row remain within an acceptable tolerance.
* Each project route resolves in both languages.
* No public data contains banned internal-only fields.
* No project renders an empty required section.
* No old VibratoFlow label appears.

## 7.4 Adversarial review

Potential failure: grouping could imply that concept projects are inferior or abandoned.

Correction:

* Use neutral headings.
* Explain that concepts represent exploration rather than completed delivery.
* Avoid “miscellaneous” or “other.”

Potential failure: status labels may become stale.

Correction:

* Keep the status vocabulary small.
* Add a documented content-review step before releases.
* Do not include exact “last updated” dates unless they will be maintained.

Potential failure: conservative disclosure could make projects vague.

Correction:

Each project must still state:

* The problem or opportunity.
* The central concept.
* Alexander’s role.
* Current maturity.

Conservatism is not permission to use empty marketing language.

## 7.5 Failure handling

If the project count changes later:

* Allow the grid to reflow naturally.
* Do not introduce filler content.
* Reassess group membership.
* Keep group layout rules content-driven.

If a project lacks safe supporting evidence:

* Keep the description concept-focused.
* State the current status accurately.
* Do not fabricate screenshots, outcomes or links.
* Consider removing it from the featured index while retaining a direct page only when it adds clear value.

## 7.6 Retrospective analysis

This module replaces accidental equality with defensible editorial hierarchy.

Long-term alignment: strong.
Current-status improvement: removes the empty-strip defect and better represents maturity without exposing unnecessary detail.

## Module 3 exit gate

Proceed only when:

* Every project has a justified group and status.
* The final grid composition is intentional.
* Project titles are always visible.
* The public case-study structure is conservative and understandable.
* No unsupported evidence or detail has been added.

---

# 8. Module 4 — Navigation, mobile drawer, language, themes and history

## 8.1 Bottleneck identification

The navigation system includes multiple interacting state mechanisms:

* Mobile drawer state.
* Language-specific routes.
* Three theme values.
* `localStorage`.
* reload behaviour.
* browser Back and Forward.
* custom previous-page behaviour.
* Privacy and Personvern routes.

Partial testing is insufficient because failures can emerge only through sequences of actions.

The core constraint is state consistency across ordinary browser navigation.

## 8.2 Anti-complexity guardrails

Do not:

* Add a client-side router.
* Create global application state.
* introduce a framework store.
* replace native browser history.
* synchronize language preference across unrelated storage mechanisms.
* add more themes.
* add animated route transitions.
* create a custom navigation stack.

Use native links, native history and the existing minimal JavaScript.

## 8.3 Implementation and validation

### 8.3.1 Mobile drawer behaviour

Requirements:

* Menu button opens the drawer.
* Close button closes it.
* Backdrop closes it.
* Escape closes it.
* Selecting any navigation link closes it.
* Focus enters the drawer.
* Focus remains trapped while open.
* Focus returns to the menu button after closure.
* Body scroll is prevented only while the drawer is open.
* Route changes do not leave stale drawer classes or attributes.
* No hidden drawer control remains keyboard-focusable when closed.

### 8.3.2 Navigation-item validation

Test every mobile navigation item in Norwegian and English.

For each item:

1. Open drawer.
2. Activate item.
3. Confirm correct route.
4. Confirm drawer is closed.
5. Confirm correct localized navigation state.
6. Confirm no console or page error.

Do not sample only two routes.

### 8.3.3 Theme controls

Keep the existing theme set:

* Light.
* Dark.
* Classic.

Use one whitelisted storage key.

The theme resolver must:

1. Read the stored value before visible page paint where practical.
2. Accept only `light`, `dark` or `classic`.
3. Fall back to the documented default for invalid or missing values.
4. Apply the theme to the root element.
5. update the active control state.
6. work from desktop controls and the mobile drawer.
7. preserve the value across all normal navigation.

Do not duplicate independent theme logic between desktop and mobile controls.

### 8.3.4 Theme persistence sequence

Automate the following for each theme:

1. Select theme from mobile drawer.
2. Navigate to another main route.
3. Reload.
4. Open Privacy or Personvern.
5. use native Back.
6. use native Forward.
7. navigate to a project.
8. return through the custom previous control.
9. confirm the same theme after every action.

Repeat at least once in each language.

### 8.3.5 Language indicator

Requirement:

* `NO` appears as the language-switch control on English routes.
* `EN` appears as the language-switch control on Norwegian routes.

Verify:

* Desktop header.
* Mobile drawer.
* Home.
* Projects.
* Project details.
* Writing/articles.
* Privacy/Personvern.
* Contact.
* 404 or fallback page where applicable.

The language control must navigate to the corresponding localized page where one exists, not always to the other-language homepage.

### 8.3.6 Localized routes

All primary navigation and CTA links must use localized page routes.

Permitted hash links:

* Skip to main content.
* Back to top.
* Deliberate within-article navigation, where separately justified.

Do not reintroduce homepage jump navigation for primary site sections.

### 8.3.7 Native Back and Forward

Do not intercept global browser Back or Forward.

Test:

* Homepage → project index → project detail → native Back.
* Article index → article → native Back.
* Contact → Privacy → Back → Forward.
* Language route → localized project → Back.
* Direct-entry page followed by browser navigation.

### 8.3.8 Custom previous control

Use one accessible anchor with a deterministic fallback.

Expected behaviour:

* Where a valid same-origin previous page exists in the current session, the control may use `history.back()`.
* When the page was opened directly or from another origin, the anchor fallback must work.
* Project details fall back to the localized project index.
* Other non-home pages fall back to the localized homepage or appropriate parent.

Do not render a separate custom Previous control and parent link when both lead to the same destination.

Use labels that describe the fallback where appropriate:

* `Back to projects`
* `Tilbake til prosjekter`

Reserve generic `Previous page` for contexts where history-based behaviour is genuinely useful.

### Tests

Add Playwright coverage for:

* Drawer open and close by every supported method.
* Every mobile navigation item in both languages.
* Focus trap.
* Focus restoration.
* Scroll locking and restoration.
* All three themes from the drawer.
* All three themes from desktop.
* Theme persistence through the complete sequence.
* NO and EN labels across route types.
* Correct localized destinations.
* Native Back.
* Native Forward.
* Direct-entry custom fallback.
* Same-origin custom previous behaviour.
* No duplicate back controls.
* No stale drawer state after history traversal.

## 8.4 Adversarial review

Potential failure: `history.length` alone can incorrectly imply a useful same-site history entry.

Correction:

* Do not rely only on `history.length`.
* Require a same-origin referrer or a session marker maintained by the site.
* Keep the anchor fallback valid even if JavaScript fails.

Potential failure: theme code could flash the default theme before applying the stored theme.

Correction:

* Resolve and apply theme in the document head before the page becomes visible.
* Keep the script small and synchronous.
* Test screenshot state immediately after navigation.

Potential failure: Back/Forward cache can restore stale state.

Correction:

* Reconcile active theme and drawer state on `pageshow`.
* Ensure the drawer always returns closed after history restoration unless there is a deliberate reason otherwise.

Potential failure: changing language may discard the corresponding page.

Correction:

* Define route pairs in shared content or route metadata.
* Use homepage fallback only when no localized equivalent exists.

## 8.5 Failure handling

If stored theme data is invalid:

* Remove or ignore it.
* Apply the documented default.
* Keep all controls usable.

If JavaScript fails:

* Navigation links must remain native and usable.
* The drawer fallback may remain limited, but desktop navigation must not depend on JavaScript.
* Custom previous control must still follow its `href`.

If a localized page has no counterpart:

* Link to the other-language homepage.
* Do not generate a broken inferred route.

## 8.6 Retrospective analysis

This module keeps the site’s interaction model native and small while proving the stateful behaviours already in scope.

Long-term alignment: strong.
Current-status improvement: converts partially implemented navigation behaviour into a tested contract.

## Module 4 exit gate

Proceed only when:

* Every drawer link works.
* Every theme works from desktop and mobile.
* Theme persistence passes the full sequence.
* NO and EN labels are correct.
* Native Back and Forward behave correctly.
* Direct-entry fallback works.
* No duplicate or misleading previous controls remain.

---

# 9. Module 5 — Responsive composition, accessibility and browser cleanliness

## 9.1 Bottleneck identification

The site contains a confirmed desktop hero-layout defect and unproven overflow, keyboard and console behaviour.

`overflow-x: hidden` can conceal responsive errors rather than resolve them.

Visual completion requires testing actual rendered states across breakpoints, not only inspecting CSS.

## 9.2 Anti-complexity guardrails

Do not:

* Replace the layout system.
* Add a CSS framework.
* Add complex container-query architecture unless the existing breakpoints cannot solve the defect.
* reverse the required portrait-first mobile order.
* crop the portrait.
* add animation to compensate for poor hierarchy.
* use `overflow-x: hidden` as the primary overflow fix.
* claim WCAG compliance from automated scans alone.

## 9.3 Implementation and validation

### 9.3.1 Preserve mobile hero order

Required order:

1. Portrait.
2. Profile context.
3. Main professional proposition.

Keep this order.

Improve efficiency by:

* Reducing unnecessary vertical gaps.
* Keeping the portrait fully visible.
* Using a concise professional descriptor in the profile block.
* Reducing repeated profile wording.
* Ensuring the proposition begins within a reasonable scroll distance.

Do not remove the portrait-first introduction.

### 9.3.2 Repair the desktop hero profile

Replace implicit auto-placement with explicit grid areas.

Every direct child must have a defined placement at affected desktop widths.

Acceptance criteria:

* No icon/text collision.
* No narrow-column overflow.
* No unintended second-row placement.
* No large unexplained empty region.
* Profile labels remain readable.
* Layout remains stable immediately above and below the breakpoint.

### 9.3.3 Reduce internal-page mobile heading scale

Retain display impact without allowing long headings to consume most of the viewport.

Test long Norwegian and English titles.

Requirements:

* No orphaned one-word lines where reasonably avoidable.
* Page content visible within the first viewport or shortly below it.
* No heading overflow.
* No text smaller than the site’s established accessible body-text floor.

### 9.3.4 Detect horizontal overflow

Remove reliance on visual inspection alone.

At each supported width, test:

* `document.documentElement.scrollWidth`
* `document.documentElement.clientWidth`

The difference must remain within an agreed rounding tolerance, normally one pixel.

Test at:

* 320 px.
* 360 px.
* 390 px.
* 412 px.
* 768 px.
* 1024 px.
* 1280 px.
* 1366 px.
* 1440 px.
* A width immediately below and above each custom breakpoint.

Remove `overflow-x: hidden` temporarily during diagnostic testing to reveal the source of any overflow. Restore it only where justified as a defensive measure after defects are resolved.

### 9.3.5 Keyboard accessibility

Test the entire primary flow using keyboard input only.

Required:

* Skip link becomes visible on focus.
* Header navigation is reachable.
* Menu opens with Enter and Space.
* Drawer items follow logical order.
* Theme controls work with the expected keyboard input.
* Language switch is reachable.
* Focus does not disappear.
* Focus does not enter hidden content.
* Escape closes the drawer.
* Focus returns correctly.
* Project cards activate.
* Contact links activate.
* Footer links activate.
* Focus indicators remain visible in all three themes.

### 9.3.6 Automated accessibility scan

Add a lightweight accessibility scan to representative pages.

Representative coverage:

* Homepage.
* Project index.
* Project detail.
* Article index or article.
* Contact.
* Privacy.
* Mobile drawer open.

Treat automated scanning as a defect detector, not proof of compliance.

### 9.3.7 Console and page-error monitoring

Create a shared Playwright helper that fails tests on:

* `console.error`.
* uncaught `pageerror`.
* failed local resource requests.
* failed same-origin navigation.
* JavaScript syntax errors.

Do not fail automatically on harmless third-party warnings without inspection. Prefer removing third-party dependencies over building broad allowlists.

### 9.3.8 Browser matrix

Minimum release checks:

* Chromium desktop.
* Firefox desktop.
* WebKit desktop.
* Chromium mobile emulation.
* WebKit mobile emulation.

Manual physical checks where available:

* Current iOS Safari.
* Current Android Chrome.
* Windows desktop browser.
* One macOS or WebKit environment where practical.

### Tests

Add:

* Screenshot regression for homepage desktop profile.
* Screenshot regression for mobile portrait/profile/proposition order.
* Overflow test across defined widths.
* Keyboard navigation test.
* Axe or equivalent representative-page scans.
* Console and page-error listener.
* Drawer-open accessibility scan.
* Focus visibility checks in all themes.
* Long-title layout test in both languages.
* Footer layout test.
* Card-grid composition screenshots.

## 9.4 Adversarial review

Potential failure: screenshot tests may become brittle.

Correction:

* Use screenshots only for high-value structural states.
* Use DOM assertions for labels and routes.
* Use bounding-box assertions for overflow and ordering.
* Mask dates or unstable external content where required.

Potential failure: automated accessibility tools may produce false confidence.

Correction:

* Maintain a manual checklist.
* Record tested browsers and assistive-technology limitations.
* Do not state that the site is fully compliant unless separately audited.

Potential failure: keeping portrait first may still delay the proposition excessively.

Correction:

* Measure the scroll distance.
* Compress the profile area.
* Do not reverse the order unless the requirement changes.

## 9.5 Failure handling

If a browser engine produces a layout difference:

1. Reproduce at a fixed viewport.
2. identify the responsible CSS.
3. prefer standards-compliant layout adjustments.
4. avoid browser-specific hacks unless no simpler correction exists.
5. add a regression test for the corrected case.

If console monitoring exposes a third-party failure:

* Determine whether the integration is necessary.
* Remove or defer the integration where possible.
* Do not suppress the error without understanding it.

If automated accessibility checks cannot run in the local environment:

* Run them in CI.
* retain manual keyboard checks locally.
* do not mark the module complete until one reproducible environment passes.

## 9.6 Retrospective analysis

This module converts responsive and accessibility assumptions into verified behaviour while preserving the intended mobile narrative.

Long-term alignment: strong.
Current-status improvement: resolves the known hero failure and establishes repeatable browser-quality checks.

## Module 5 exit gate

Proceed only when:

* Hero layout is correct.
* Mobile order remains correct.
* No horizontal overflow is detected.
* Keyboard acceptance passes.
* Representative accessibility scans pass without unresolved serious issues.
* Browser console and page-error tests pass.
* Required browsers have been exercised.

---

# 10. Module 6 — Plain-language content, project safety and article integrity

## 10.1 Bottleneck identification

Current copy tests reject a narrow list of known phrases but do not prove that the public language is natural, precise or useful.

The content also needs to balance:

* Professional credibility.
* Conservative disclosure.
* Bilingual consistency.
* Current project status.
* Article-thumbnail accuracy.
* Avoidance of generic AI language.

This requires editorial review supported by validation, not automated replacement alone.

## 10.2 Anti-complexity guardrails

Do not:

* Introduce a CMS.
* Add AI-generated copy at build time.
* translate mechanically without human review.
* publish internal project plans.
* add generic mission statements.
* inflate the amount of case-study text.
* force exact sentence-for-sentence equivalence between Norwegian and English.
* treat a banned-word list as sufficient editorial review.

## 10.3 Implementation and validation

### 10.3.1 Define copy rules

Public copy must:

* Use plain, common language.
* State concrete work rather than abstract values.
* Avoid repeated claims such as “practical,” “useful,” “real-world” and “community” where evidence can show the point.
* Use necessary professional terminology only where it improves accuracy.
* Avoid language that sounds like a consultancy brochure.
* distinguish completed work, current work and concepts.
* avoid unsupported superlatives.
* avoid vague collective terms such as “we” when Alexander is the responsible individual.
* avoid claims of resilience, readiness or security unless the statement is defined and supported.

### 10.3.2 Conduct page-by-page review

Review in this order:

1. Homepage.
2. Contact.
3. Footer.
4. Project index.
5. Every project page.
6. Community page.
7. Background.
8. Writing index.
9. Article summaries.
10. Privacy and Personvern.
11. Metadata, page titles and social descriptions.
12. Error pages and navigation labels.

For each sentence, determine:

* What does this tell the visitor?
* Is it specific?
* Is it defensible?
* Is it necessary?
* Does it sound natural?
* Is there a simpler version?

### 10.3.3 Maintain bilingual independence

The Norwegian text should read like natural Norwegian.

The English text should be clear for non-native readers.

Do not preserve awkward phrasing merely to keep literal translation symmetry.

Maintain factual parity, not syntactic parity.

### 10.3.4 Validate project disclosure

For each project, mark fields internally as:

* Public.
* Public with reduced detail.
* Private.
* Not applicable.

Do not expose the labels publicly unless useful. Use them to guide content generation.

### 10.3.5 Article-thumbnail integrity

Each article record must include:

* Local thumbnail path.
* Linked source article URL.
* Expected source-image URL or stable image identifier.
* Alt text.
* Last verified date, where maintained.

The site build must remain deterministic and must not depend on live external article availability.

Implement two validation levels:

**Offline validation**

* Article has a local image.
* Card and source URL belong to the same article record.
* Alt text exists.
* Image path resolves.
* No article uses another article’s local image identifier.

**Optional network verification**

A separate command may:

* fetch source article metadata.
* compare the current featured-image URL.
* report mismatches.
* download nothing automatically unless explicitly requested.

Do not make ordinary local builds fail because an external article website is temporarily unavailable.

Run the network verification before release and record the result.

### 10.3.6 Extend content validation

Add minimal schema validation for:

* Required Norwegian and English fields.
* Valid internal routes.
* Valid external URL formats.
* Valid project groups.
* Valid project statuses.
* Valid media identifiers.
* Required alt text.
* No empty primary CTA.
* No old VibratoFlow public references.
* Public email present.
* Privacy links present.
* No internal editorial instructions in rendered copy.

Retain a small banned-phrase check as a regression guard, not the primary review mechanism.

### Tests

Add:

* Bilingual required-field validation.
* Homepage and footer phrase snapshots or explicit assertions.
* No rejected phrase list.
* No internal notes such as “review before launch.”
* Correct public email.
* Correct project status vocabulary.
* Article-to-thumbnail mapping.
* Optional network article verification command.
* Rendered metadata in both languages.
* No empty descriptions or duplicated placeholder text.

## 10.4 Adversarial review

Potential failure: copy could become too sparse after removing abstract language.

Correction:

* Preserve concrete context, purpose and contribution.
* Remove repetition, not necessary substance.

Potential failure: conservative disclosure could imply projects are less developed than they are.

Correction:

* State current maturity accurately.
* Show safe evidence.
* Avoid apologetic language.

Potential failure: network article verification may be unreliable.

Correction:

* Keep it separate from deterministic validation.
* distinguish “could not verify” from “verified mismatch.”
* do not replace local files automatically during release validation.

## 10.5 Failure handling

If Norwegian and English content diverge factually:

1. Stop publication of the affected page.
2. identify the current source fact.
3. correct both language records.
4. add a regression assertion where practical.

If a source article changes or disappears:

* Keep the local thumbnail only if the article remains legitimately linked and the image is still appropriate.
* update or remove the source link if it is no longer valid.
* do not silently redirect to unrelated material.

If a project cannot be safely explained:

* shorten the public page.
* retain only the concept, purpose, role and maturity.
* remove sensitive supporting detail.

## 10.6 Retrospective analysis

This module improves credibility by reducing vague language and preventing disclosure pressure from dictating the project structure.

Long-term alignment: strong.
Current-status improvement: replaces narrow phrase policing with a defensible editorial and validation process.

## Module 6 exit gate

Proceed only when:

* Every page has been reviewed in both languages.
* No rejected or internal copy remains.
* Project disclosure is conservative and useful.
* Article-thumbnail mappings are internally valid.
* External article verification has been run or explicitly documented as unavailable.
* Content-schema checks pass.

---

# 11. Module 7 — Security, privacy, performance and metadata hardening

## 11.1 Bottleneck identification

The site’s static architecture reduces attack surface, but production assurance still depends on:

* Deployment headers.
* Content Security Policy.
* External links and third-party services.
* Privacy wording.
* Asset sizes.
* Metadata.
* Redirect behaviour.
* Dependency state.

These must be checked against actual deployment rather than assumed from local source.

## 11.2 Anti-complexity guardrails

Do not:

* Add a security product.
* Add a cookie banner without non-essential storage.
* Add analytics by default.
* add runtime monitoring scripts that create new privacy obligations.
* add Subresource Integrity where there are no appropriate external scripts.
* claim the site is secure or compliant.
* introduce a backend solely for security headers.
* optimize every metric beyond practical user impact.

## 11.3 Implementation and validation

### 11.3.1 Content Security Policy

Review the current CSP against actual site behaviour.

Objectives:

* Restrict scripts to the site.
* Minimize or remove `'unsafe-inline'` where practical.
* Allow only required image, style, font and connection sources.
* Avoid wildcard sources.
* ensure mail links and ordinary navigation remain unaffected.

Do not force a nonce architecture if the current Astro output cannot support it cleanly without substantial complexity. Document remaining inline requirements.

### 11.3.2 Security headers

Verify production response headers for:

* Content-Security-Policy.
* X-Content-Type-Options.
* Referrer-Policy.
* Permissions-Policy where appropriate.
* frame embedding restriction through CSP `frame-ancestors` or equivalent.
* Strict-Transport-Security on the production HTTPS domain where provider handling is correct.

Avoid obsolete or redundant headers unless required for a known browser target.

### 11.3.3 Privacy

Update Privacy and Personvern to reflect the actual site.

State clearly:

* Whether analytics are used.
* Whether cookies or local storage are used.
* Theme preference stored locally.
* Whether newsletter or Kit links send users to a third party.
* Whether external links leave the site.
* How contact email is processed.
* Holf Services as operator.
* Contact email for privacy questions.

Remove all internal launch notes.

Do not add a consent banner solely because theme preference uses local storage, unless a legal review determines otherwise.

### 11.3.4 External links

For links opened in a new tab:

* Use accessible indication where appropriate.
* Apply `rel="noopener noreferrer"` where relevant.
* Do not force new tabs for ordinary navigation without a reason.

Validate all external links before release.

### 11.3.5 Performance budgets

Define pragmatic budgets:

* No single ordinary card image above 1 MB without exception.
* No ordinary article hero above 2 MB without exception.
* No unintended source maps in production.
* No new large JavaScript client bundle.
* No unnecessary third-party scripts.
* No render-blocking external font dependency unless already justified.
* Static HTML remains the dominant delivery model.

Record Lighthouse or equivalent values as diagnostic evidence, not contractual guarantees.

### 11.3.6 Metadata and structured data

Verify:

* Canonical URLs.
* Norwegian/English alternate links.
* Page-specific title and description.
* Open Graph title, description and image.
* Sitemap.
* robots file.
* Drawn by Sound canonical routes.
* Old VibratoFlow redirects.
* Privacy and contact indexing behaviour.
* 404 status.
* Page-appropriate structured data.

Use only necessary schema types:

* `WebSite`.
* `ProfilePage` or `Person` on appropriate profile surfaces.
* `CollectionPage` on indexes.
* `Article` for articles.
* `CreativeWork` where a project genuinely fits.

Do not emit Person schema indiscriminately on every page.

### 11.3.7 Dependencies

Run:

* clean install.
* dependency audit.
* build.
* tests.

Do not upgrade dependencies solely because a newer major version exists. Upgrade only where:

* A known vulnerability requires it.
* Current tooling is unsupported.
* A required fix is unavailable otherwise.

### Tests

Add or perform:

* Production-header verification.
* CSP violation monitoring in browser tests.
* External-link checker.
* No production source maps.
* Asset budget test.
* No unintended third-party requests.
* Structured-data parse check.
* Canonical and alternate-language assertions.
* Redirect status checks.
* 404 status check.
* Privacy content assertions.
* Dependency audit record.

## 11.4 Adversarial review

Potential failure: tightening CSP could break theme initialization or Astro scripts.

Correction:

* Test CSP in preview before deployment.
* identify each required inline block.
* prefer hashes where deployment permits.
* retain narrowly scoped inline permissions only when necessary.

Potential failure: privacy copy could overstate legal compliance.

Correction:

* Describe actual data handling.
* Avoid “GDPR compliant” or equivalent broad claims without legal assessment.

Potential failure: performance work could degrade image quality.

Correction:

* Inspect optimized images visually.
* preserve composition.
* use byte budgets as ceilings, not a reason for destructive compression.

## 11.5 Failure handling

If a required production header cannot be configured in the repository:

* Document the provider setting.
* capture the configured value.
* verify it through an external response.
* include it in release evidence.

If an external link fails:

* confirm whether the failure is temporary.
* remove or replace links that are no longer authoritative.
* do not block the entire build on one transient third-party outage unless the link is critical.

If a dependency audit reports a vulnerability:

1. Determine whether the affected package is used in production or development.
2. identify exploitability in this context.
3. upgrade minimally.
4. rerun the complete validation chain.
5. document remaining risk honestly.

## 11.6 Retrospective analysis

This module hardens the actual production surface without turning a static personal website into a security platform.

Long-term alignment: strong.
Current-status improvement: aligns deployed behaviour, privacy wording and technical claims with reality.

## Module 7 exit gate

Proceed only when:

* Production headers are verified.
* Privacy text matches actual behaviour.
* No unexplained third-party requests occur.
* Performance budgets pass.
* Metadata and redirects are correct.
* Dependency findings are resolved or documented.

---

# 12. Module 8 — CI, release validation, deployment and rollback

## 12.1 Bottleneck identification

The browser suite was previously blocked locally by the environment. Production readiness therefore cannot depend on one workstation’s ability to open the preview server.

A reproducible CI environment must become the authoritative validation environment while preserving local manual checks.

## 12.2 Anti-complexity guardrails

Do not:

* Add multiple overlapping CI systems.
* deploy from unreviewed local state.
* create an elaborate release orchestration service.
* add canary infrastructure.
* add feature flags.
* add an application monitoring platform.
* tag a release before preview acceptance.
* bypass failed checks because the site “looks right.”

## 12.3 Implementation and validation

### 12.3.1 Validation command order

The complete validation pipeline must run in this order:

1. Clean dependency install.
2. Secret and sensitive-file scan.
3. Media validation.
4. Content-schema validation.
5. Static analysis and Astro check.
6. Unit tests.
7. Content tests.
8. Production build.
9. Static-output validation.
10. Browser tests against the production preview.
11. Accessibility scans.
12. Console and page-error checks.
13. Link checks.
14. Asset-budget checks.
15. Production security-header checks after preview deployment where headers are provider-applied.

Stop at the first failed gate.

### 12.3.2 CI browser execution

Use CI-hosted Playwright browsers.

Requirements:

* Install only required browser dependencies.
* Start the production preview.
* Wait for a deterministic health condition.
* Run browser tests.
* retain traces, screenshots and console output on failure.
* terminate the preview process.
* fail the job if the server never becomes ready.

Do not use development mode as release evidence.

### 12.3.3 Preview deployment

Deploy the exact tested commit to a preview environment.

Verify:

* Homepage in both languages.
* Every primary navigation route.
* Every project route.
* Old Drawn by Sound redirects.
* Contact email.
* Footer.
* Privacy and Personvern.
* theme persistence.
* mobile drawer.
* Back and Forward.
* no console errors.
* no horizontal overflow.
* images and thumbnails.
* Open Graph metadata.
* production headers.

### 12.3.4 Manual acceptance

Complete a documented manual pass.

Desktop:

* Current Chromium.
* Firefox.
* WebKit or Safari where possible.

Mobile:

* Current iPhone or iOS simulator.
* Current Android or Android emulation.

Keyboard:

* Full primary journey without mouse.

Content:

* Both languages.
* Contact email.
* project status.
* article links.
* footer wording.
* Drawn by Sound naming.
* SwipeClean visual.

### 12.3.5 Release commit sequence

Recommended logical commit sequence:

1. `chore: checkpoint current redesign before production remediation`
2. `fix: reconcile media assets and rename Drawn by Sound`
3. `feat: replace SwipeClean visual and preserve image composition`
4. `fix: clarify site identity contact path and footer`
5. `refactor: group projects by maturity and simplify public details`
6. `fix: harden navigation themes language and history`
7. `fix: repair responsive layouts and accessibility behaviour`
8. `content: revise public copy in Norwegian and English`
9. `chore: harden security privacy performance and metadata`
10. `test: complete production acceptance coverage`
11. `release: prepare verified redesign`

The final release commit may contain only release metadata or documentation if all functional work was already committed.

### 12.3.6 Pull-request acceptance

The pull request must include:

* Purpose.
* Scope.
* Explicit non-goals.
* Validation results.
* Browser matrix.
* Accessibility limitations.
* Security and privacy notes.
* Before-and-after screenshots.
* Known limitations.
* Rollback commit.
* Deployment preview.
* Confirmation that no sensitive project details were unintentionally added.

### 12.3.7 Production deployment

Deploy only the reviewed commit.

After deployment:

1. Confirm deployed commit identity.
2. rerun production smoke checks.
3. verify headers.
4. verify redirects.
5. confirm no console errors.
6. verify email and external links.
7. confirm sitemap and robots.
8. record the production URL and commit hash.
9. create the release tag.

Recommended tag:

`v1.3.0`

Use that tag only if version 1.3.0 is still the intended release designation and the complete redesign has passed all gates.

### 12.3.8 Rollback

Before production deployment, identify:

* Previous known-good production commit.
* Previous deployment.
* Provider rollback method.
* DNS ownership and configuration.
* How to restore the previous deployment without rebuilding.

Rollback triggers:

* Broken primary navigation.
* Broken language routes.
* Unusable mobile drawer.
* Missing contact details.
* severe layout failure.
* repeated console errors affecting use.
* broken CSP.
* incorrect privacy or identity information.
* missing project routes.
* redirect loop.
* substantial accidental information disclosure.

Rollback must restore the previous deployment first. Root-cause analysis follows after service restoration.

## 12.4 Adversarial review

Potential failure: CI passes while a provider-specific production configuration fails.

Correction:

* Include post-deployment production smoke checks.
* verify headers and redirects against the real domain.

Potential failure: manual acceptance is performed against a different commit.

Correction:

* Display and record the commit hash in preview metadata or deployment records.
* compare it with the tested CI commit.

Potential failure: browser screenshots appear correct while keyboard or history behaviour remains broken.

Correction:

* Keep behavioural tests and manual functional checks separate from screenshots.

Potential failure: the release tag is created before production verification.

Correction:

* Create the tag only after the production smoke test passes.

## 12.5 Failure handling

If CI browser tests fail but local tests pass:

1. Inspect retained trace and screenshot.
2. reproduce using the same browser and viewport.
3. do not merge by overriding the check.
4. correct environment assumptions or application behaviour.
5. rerun the full pipeline.

If preview deployment fails:

* Do not modify production.
* inspect provider logs.
* correct the smallest underlying issue.
* rerun the complete pipeline from the changed commit.

If production smoke testing fails:

* Roll back immediately when a user-facing critical path is affected.
* record the failed commit and symptom.
* correct on the stabilization branch.
* repeat the full release sequence.

## 12.6 Retrospective analysis

This module converts the completed redesign into a reproducible release rather than a one-time local success.

Long-term alignment: strong.
Current-status improvement: provides authoritative validation, production verification and rollback control.

## Module 8 exit gate

The project is complete only when:

* Every preceding module has passed.
* CI is green.
* Preview acceptance is complete.
* Production smoke checks pass.
* Release commit and deployment commit match.
* Rollback is documented.
* Release tag is created after verification.

---

# 13. Consolidated acceptance test matrix

## Navigation and mobile drawer

* Drawer opens from menu button.
* Drawer closes from close button.
* Drawer closes from backdrop.
* Drawer closes with Escape.
* Drawer closes after every route selection.
* Every navigation link works in Norwegian.
* Every navigation link works in English.
* Focus is trapped while open.
* Focus returns after closure.
* Hidden drawer cannot receive focus.
* Body scrolling is restored after closure.

## Themes

For Light, Dark and Classic:

* Select from mobile drawer.
* Select from desktop.
* Navigate to another page.
* Reload.
* Visit Privacy or Personvern.
* use Back.
* use Forward.
* enter a project.
* use custom previous navigation.
* confirm persistence throughout.
* confirm focus contrast.
* confirm no theme flash where testable.

## Language

* NO appears on English routes.
* EN appears on Norwegian routes.
* Language control works in desktop header.
* Language control works in mobile drawer.
* Corresponding page is retained where available.
* Localized fallback works where no counterpart exists.
* Main navigation remains localized.

## History

* Native Back returns to the actual previous page.
* Native Forward returns to the next history entry.
* Direct project entry uses project-index fallback.
* Direct interior-page entry uses sensible fallback.
* Same-site custom previous works.
* JavaScript failure leaves usable fallback links.
* No duplicate back controls.

## Homepage and responsive behaviour

* Mobile starts with portrait.
* Profile context follows.
* Main proposition follows profile context.
* Portrait is not cropped.
* Desktop hero profile does not overlap.
* Internal headings fit mobile.
* No horizontal overflow.
* no hidden clipped content.
* footer remains compact.

## Projects

* Drawn by Sound is public everywhere.
* Old VibratoFlow routes redirect.
* Project titles are visible without hover.
* Card groups reflect maturity.
* Card heights are consistent by row.
* No isolated final-card empty strip.
* SwipeClean does not use the portrait.
* Public project details remain conservative.
* Every project has a valid status.

## Media

* Registry dimensions match actual files.
* No arbitrary cropping.
* No clipping hover scale.
* No unapproved duplicate assets.
* Byte budgets pass.
* Alt text exists.
* Article thumbnails map to their articles.
* Media paths resolve.

## Content

* Plain Norwegian.
* Clear English.
* No rejected artificial phrasing.
* No internal launch notes.
* Public email present.
* Site identity clear.
* No unsupported claims.
* No sensitive detail unintentionally exposed.
* Privacy wording matches actual behaviour.

## Accessibility and browser quality

* Keyboard-only primary journey works.
* Skip link works.
* Focus is visible.
* Theme controls work from keyboard.
* Drawer focus trap works.
* Representative automated scans pass.
* No browser console errors.
* No uncaught page errors.
* No failed local resources.
* Required browser matrix passes.

## Deployment

* Production build passes.
* Static output passes.
* CSP does not break the site.
* Headers verified.
* Redirects verified.
* Canonicals verified.
* Alternate-language links verified.
* Sitemap verified.
* robots file verified.
* 404 behaviour verified.
* deployed commit matches tested commit.
* rollback path confirmed.

---

# 14. Risks requiring explicit ownership

## Content freshness

Project status and public links will become stale unless one person owns periodic review.

Owner: Alexander Holf.

Minimum review cadence:

* Before every release.
* After a project changes public status.
* When an external article or project URL changes.
* At least twice yearly.

## Privacy and legal wording

The implementation can align the notice with observed behaviour, but legal compliance should not be claimed without qualified review where required.

## External article media

Source sites may change featured images or URLs. Local assets preserve site stability but require periodic verification.

## Public email spam

Publishing `info@holf.services` will increase unsolicited email. Provider-side filtering is the appropriate control.

## Project disclosure

The largest non-technical risk is publishing too much information about operational, analytical or security-related work. Every project update must pass the disclosure check.

## Theme maintenance

Every new UI component must be reviewed in Light, Dark and Classic. No fourth theme should be introduced without removing another.

---

# 15. Final anti-overbuilding decision

The project needs no new platform, framework, CMS, backend, design system or interaction model.

The necessary work consists of:

* Preserving the current redesign.
* Correcting media state.
* Completing the public rename.
* Replacing one unsuitable visual.
* Clarifying identity and contact.
* Replacing the footer.
* Grouping projects honestly.
* simplifying public project detail.
* proving navigation, theme, language and history behaviour.
* repairing responsive defects.
* revising copy.
* hardening validation.
* verifying deployment.

Anything beyond this list requires a separate problem statement and demonstrated user need.

# 16. Final implementation principle

The release should not attempt to look larger, more technical or more complete than the underlying work.

Its quality should come from:

* Accurate positioning.
* Clear navigation.
* Real evidence.
* Careful disclosure.
* Functional reliability.
* Strong mobile behaviour.
* Plain language.
* Recoverable engineering practice.

That is sufficient for a credible production release.
