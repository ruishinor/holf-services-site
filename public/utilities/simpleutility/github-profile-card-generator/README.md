# GitHub Profile Card Generator — V4

Open index.html directly in a regular browser. The initial placeholder card should appear without GitHub or any network connection. If it does not, read the startup status. Import requires network access; manual input and file exports do not.

## Customize the card

In the live preview, open Customize card design. The six project controls are immediately available; expand Typography and photo, Card shape and spacing, or Theme and visibility for more. Reset appearance restores the original settings without deleting your profile, photo or repositories. Changes are immediate and apply to every export. Reloading resets the session.

For optional source-level defaults, search index.html for CARD DESIGN SETTINGS. Change the annotated data-* attributes and reload the file. These are HTML values, not JavaScript, so they do not require a security hash change. Project header, icons, chips, gaps, photo, type and card geometry are adjustable. V4 defaults to slightly smaller project typography and padding.

Advanced edits to the executable script require updating its SHA-256 Content Security Policy hash. In PowerShell, run this from the directory containing index.html (use the actual HTML filename if different):

```powershell
$p = (Resolve-Path '.\index.html').Path
$html = [IO.File]::ReadAllText($p).Replace("`r`n", "`n").Replace("`r", "`n")
$m = [regex]::Match($html, '(?s)<script>(.*?)</script>')
if (-not $m.Success) { throw 'Inline script not found' }
$sha = [Security.Cryptography.SHA256]::Create()
try { $hash = [Convert]::ToBase64String($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($m.Groups[1].Value))) } finally { $sha.Dispose() }
$html = ([regex]'sha256-[A-Za-z0-9+/=]+').Replace($html, ('sha256-' + $hash), 1)
[IO.File]::WriteAllText($p, $html, [Text.UTF8Encoding]::new($false))
```

Do not remove the CSP or enable unsafe-inline scripts. Open Developer Tools (F12), Console, if the startup message remains. GitHub import errors are reported in the import status; use manual input and local photo as fallback.

# Usage

Developed by Holf Services — https://holf.services

Extract the ZIP, then open `index.html` in a current desktop or mobile browser. No installation is required. The HTML file contains the entire app and is also the editable source. If you modify its inline JavaScript, update the SHA-256 hash in its Content Security Policy (hash the exact UTF-8 characters between `<script>` and `</script>`, including newlines).

1. Import a public GitHub username or URL, or enter your details manually.
2. Choose repositories from the suggestions or enter repository URLs. Rename, move or remove them; three are recommended and six are supported. Suggestions are not pinned repositories.
3. Adjust visibility, background theme and opacity. Upload an optional local photo (PNG, JPEG, WebP; max 10 MB, 24 megapixels, 8192 pixels per side; center crop).
4. Choose resolution and save PNG, SVG or HTML. The PNG has transparent edges and a translucent card surface. The HTML and SVG embed the photo. PNG links are not interactive; SVG link behavior is application-dependent. Copy PNG is optional and browser-dependent.

GitHub import makes unauthenticated requests only to api.github.com and avatars.githubusercontent.com; GitHub may rate-limit or block requests from local files. No authentication, server or telemetry. Local photos and edits remain in memory. Reloading discards the current card. Manual mode does not require a network. Up to five pages of 100 repositories are fetched. The card has a fixed 9:16 export canvas; the card itself adapts to the amount of content, removing empty space when optional sections are hidden. V4 uses a near-opaque (98%) glass surface by default to match the reference; change opacity to 80% or lower for greater translucency. The dark preview is the default; checkerboard and light backgrounds are available. Biography line breaks are preserved, with additional wrapping as needed. Dense content is fitted and exceptionally long text is shortened. A static image cannot blur what is behind it.

The unmodified 16px GitHub mark is from Primer Octicons, used to identify the GitHub profile; see THIRD-PARTY-NOTICES.txt. GitHub is a trademark of GitHub, Inc.; this is an independent tool, not endorsed by GitHub. No external fonts or runtime assets are required. The profile data and photos belong to their respective owners; use them only with appropriate rights. See LICENSE.txt for non-commercial terms and credit requirements for publicly shared outputs. Commercial use requires separate permission.

The generator follows the other SimpleUtility packages’ developer footer and exact non-commercial license. The license and third-party notices are also embedded in the standalone HTML source. The exported graphic is not watermarked; for public sharing include “Developed by Holf Services — https://holf.services” in the output or accompanying material.
