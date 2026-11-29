# GitHub Profile Card Generator

Developed by Holf Services — https://holf.services

Extract the ZIP, then open `index.html` in a current desktop or mobile browser. No installation is required. The HTML file contains the entire app and is also the editable source. If you modify its inline JavaScript, update the SHA-256 hash in its Content Security Policy (hash the exact UTF-8 characters between `<script>` and `</script>`, including newlines).

1. Import a public GitHub username or URL, or enter your details manually.
2. Choose repositories from the suggestions or enter repository URLs. Rename, move or remove them; three are recommended and six are supported. Suggestions are not pinned repositories.
3. Adjust visibility, background theme and opacity. Upload an optional local photo (PNG, JPEG, WebP; max 10 MB, 24 megapixels, 8192 pixels per side; center crop).
4. Choose resolution and save PNG, SVG or HTML. The PNG has transparent edges and a translucent card surface. The HTML and SVG embed the photo. PNG links are not interactive; SVG link behavior is application-dependent. Copy PNG is optional and browser-dependent.

GitHub import makes unauthenticated requests only to api.github.com and avatars.githubusercontent.com; GitHub may rate-limit or block requests from local files. No authentication, server or telemetry. Local photos and edits remain in memory. Reloading discards the current card. Manual mode does not require a network. Up to five pages of 100 repositories are fetched. The card has a fixed 9:16 export canvas; the card itself adapts to the amount of content, removing empty space when optional sections are hidden. V3 uses a near-opaque (98%) glass surface by default to match the reference; change opacity to 80% or lower for greater translucency. The dark preview is the default; checkerboard and light backgrounds are available. Biography line breaks are preserved, with additional wrapping as needed. Dense content is fitted and exceptionally long text is shortened. A static image cannot blur what is behind it.

The unmodified 16px GitHub mark is from Primer Octicons, used to identify the GitHub profile; see THIRD-PARTY-NOTICES.txt. GitHub is a trademark of GitHub, Inc.; this is an independent tool, not endorsed by GitHub. No external fonts or runtime assets are required. The profile data and photos belong to their respective owners; use them only with appropriate rights. See LICENSE.txt for non-commercial terms and credit requirements for publicly shared outputs. Commercial use requires separate permission.
