SimpleUtility | PowerShell Toolkit v1.0.0
Developed by Holf Services - https://holf.services
GitHub: https://github.com/ruishinor
LinkedIn: https://www.linkedin.com/in/alexander-holf/
Suggestions or similar challenges? https://holf.services/en/contact/

Windows PowerShell 5.1 or PowerShell 7 on Windows. Individual scripts are standalone.
Open the file in a text editor and inspect it. Verify SHA256SUMS.txt against the official site.
Open PowerShell, type & followed by a quoted absolute path, e.g. & "C:\Users\User\Downloads\Storage-Analyzer.ps1".
Use Get-Help on the script path or inspect its param block. Run with -NonInteractive and explicit parameters for automation. -Apply is required to apply previewed actions in unattended mode.
If Windows blocks a trusted, inspected script, consult Get-ExecutionPolicy -List and your organization's policy. Do not disable policy globally. On an unmanaged machine where policy permits, Unblock-File on the exact reviewed file removes its downloaded-file marker.
Use Ctrl+C to interrupt; earlier modifications may remain. All tools skip reparse points during recursive scans. Access errors stop the task rather than silently reporting complete results. Reports and archives can contain private information; review before sharing.
Scripts are English-language. Non-commercial use only; see LICENSE.txt.

Each script remains independently executable. The ZIP contains only the selected collection's scripts plus this documentation, the command reference, license, changelog and checksums. Files are kept at the archive root for compatibility and easy extraction. The catalog below describes the complete repertoire; a smaller collection contains a subset.

Storage-Analyzer.ps1 — Storage Analyzer
Find which folders and files take up the most space.
Reports grouped sizes, not a complete disk usage audit. Links are skipped; access errors can stop the scan.

Find-Duplicates.ps1 — Duplicate File Finder
Identify identical files by size and SHA-256; never deletes.
No files are deleted. Verify matches before removing anything.

Find-Files.ps1 — File Finder
Find files by name wildcard, minimum size and recent modification age.


Batch-Rename.ps1 — Batch File Renamer
Preview sequential filenames, then explicitly apply; never overwrites.
Non-recursive; numbering and prefix only. A failure can leave earlier renames applied.

Export-FolderTree.ps1 — Folder Structure Exporter
Export a readable relative file tree as UTF-8 text.


Export-FileInventory.ps1 — File Inventory
Export relative file paths, sizes and dates as CSV.
No report is created when there are no files.

Compare-Folders.ps1 — Folder Comparison
Compare relative filenames and content hashes; no synchronization.
Does not synchronize or change either folder.

Backup-Folder.ps1 — Folder Backup
Create a new ZIP of ordinary files; excludes links and empty folders.
Not a system image; excludes links, empty directories, ACLs and locked files. Protect archives containing private data.

System-Info.ps1 — Computer Information
Show OS, CPU, memory and storage information without machine identifiers.


Network-Diagnostics.ps1 — Internet Troubleshooter
Inspect local adapter status and optionally test a user-selected host and TCP port.
Optional network traffic to the selected host; no third-party endpoint by default.

Battery-Report.ps1 — Battery Report
Generate an HTML battery report with Windows powercfg.
Requires a supported battery; the Windows report may include device identifiers.

Verify-FileHash.ps1 — File Hash Verifier
Calculate SHA-256 and optionally compare an expected checksum.
A matching checksum verifies equality with the expected value, not publisher trust.

Dev-Environment-Check.ps1 — Developer Environment Check
Check local availability and versions of common developer tools.
File versions can differ from CLI-reported versions.

Inspect-Ports.ps1 — Port Inspector
List local listening TCP ports with owning process names.
Local inspection only.

Check-EnvironmentFile.ps1 — Environment File Checker
Compare variable names in two files; never shows values.
Supports ordinary single-line assignments; not a full dotenv parser.

Find-PotentialSecrets.ps1 — Local Secret Scanner
Flag common potential credentials by relative path and line; never prints values.
Heuristic only; skips large files, generated folders and unsupported extensions. False positives and negatives possible.

Project-Snapshot.ps1 — Project Snapshot
Package explicitly selected source files for review, with sensitive path exclusions.
Explicit files only; path and heuristic content checks cannot guarantee absence of secrets. Review contents before sharing.

Git-Status-Overview.ps1 — Git Status Overview
Inspect a selected repository's branch and working-tree status; omit remote URLs.
Requires Git on PATH; status displays filenames, which may be sensitive.
