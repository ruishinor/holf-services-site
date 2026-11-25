SimpleUtility | PowerShell Toolkit v1.1.0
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

Storage-Analyzer.ps1 - Storage Analyzer
Find out what is taking up space on your computer.
Shows up to 20 groups. Sizes are file lengths, not physical disk allocation. Links are skipped; access errors can stop the scan.

Find-Duplicates.ps1 - Duplicate File Finder
Find files with the same contents, even if their names are different.
Stops if the candidate count exceeds the default limit of 300. You can adjust it. Matching hashes are not proof of recoverable space; hard links may share storage. No deletion.

Find-Files.ps1 - File Finder
Find files by name, size or age, and show the largest or most recently changed first.
Read-only. Archive or installer extensions do not establish that files are safe to delete. The full scan occurs before the display limit.

Batch-Rename.ps1 - Batch File Renamer
Rename a group of files in one go, using a name and a number.
Non-recursive; numbering and prefix only. A failure can leave earlier renames applied.

Export-FolderTree.ps1 - Folder Structure Exporter
Save a text list of your files and folders.


Export-FileInventory.ps1 - File Inventory
Make a spreadsheet-friendly list of your files, sizes and dates.
By default, refuses to export more than 50,000 files; adjust the limit explicitly. Blank interactive output selects a unique temporary filename. Output must be outside the scanned folder.

Compare-Folders.ps1 - Folder Comparison
See what is the same, missing or different in two folders.
Does not synchronize or change either folder.

Backup-Folder.ps1 - Folder Backup
Make a ZIP copy of the files in a folder.
Not a system image; excludes links, empty directories, ACLs and locked files. Protect archives containing private data.

System-Info.ps1 - Computer Information
See your Windows version, processor, memory and disk space.


Network-Diagnostics.ps1 - Internet Troubleshooter
Check your network connection and whether a chosen address can be reached.
Optional network traffic to the selected host; no third-party endpoint by default.

Battery-Report.ps1 - Battery Report
Create a report about your laptop battery.
Requires a supported battery; the Windows report may include device identifiers.

Verify-FileHash.ps1 - File Hash Verifier
Check whether a file matches a known digital fingerprint.
A matching checksum verifies equality with the expected value, not publisher trust.

Dev-Environment-Check.ps1 - Developer Environment Check
See which common coding tools are available on your computer.
File versions can differ from CLI-reported versions.

Inspect-Ports.ps1 - Port Inspector
See which programs are waiting for local network connections.
Local inspection only.

Check-EnvironmentFile.ps1 - Environment File Checker
Compare setting names in two environment files without showing their values.
Supports ordinary single-line assignments; not a full dotenv parser.

Find-PotentialSecrets.ps1 - Local Secret Scanner
Look for possible passwords, tokens or keys accidentally left in project files.
Heuristic only; skips large files, generated folders and unsupported extensions. False positives and negatives possible.

Project-Snapshot.ps1 - Project Snapshot
Pack selected project files into a ZIP for someone to review.
Explicit files only; path and heuristic content checks cannot guarantee absence of secrets. Review contents before sharing.

Git-Status-Overview.ps1 - Git Status Overview
See your current Git branch and which files have changed.
Requires Git on PATH and the repository root. Status displays filenames, which may be sensitive.

Scan-LocalAIMentions.ps1 - Scan AI Mentions — Local Folder
Find possible AI-related wording inside files in a local folder.
Heuristic matches only; excludes dependencies, generated folders, likely secret files, links, unsupported encodings and files over 1 MiB. Scans current contents, not history.

Sanitize-LocalAIMentions.ps1 - Sanitize AI Mentions — Local Folder
Replace exact unwanted wording in selected local files, with original copies saved.
Only explicitly chosen eligible UTF-8 files; protected attribution/policy/lock files are excluded from edits. Preview by default in automation; explicit approval required. Preserve required disclosures and test changes. Partial updates can remain if interrupted.

Scan-GitHubAIMentions.ps1 - Scan AI Mentions — GitHub
Download a GitHub repository and find possible AI-related wording.
Requires Git and network access; creates a new local clone of the default branch. Uses existing Git authentication; never pushes or changes GitHub. Heuristic matches only; excludes dependencies, generated folders, likely secret files, links, unsupported encodings and files over 1 MiB. Scans current contents, not history.

Sanitize-GitHubAIMentions.ps1 - Sanitize AI Mentions — GitHub
Download a GitHub repository and replace exact wording in files you choose.
Requires Git and network access; creates a new local clone of the default branch. Uses existing Git authentication; never pushes or changes GitHub. Only explicitly chosen eligible UTF-8 files; protected attribution/policy/lock files are excluded from edits. Preview by default in automation; explicit approval required. Preserve required disclosures and test changes. Partial updates can remain if interrupted.

Storage-ByFileType.ps1 - Storage by File Type
See which kinds of files take up the most space in a folder.
Measures file lengths, not physical disk allocation. Extensions are labels, not verified file formats. Links are skipped; access errors stop the scan.

Inspect-FolderPermissions.ps1 - Folder Permissions
See who owns a folder and which access rules Windows has assigned.
Shows configured rules, not the effective access of a particular user or proof that a write will succeed. May require permission to read the ACL.

Find-FolderExecutables.ps1 - Programs Running from a Folder
Find programs whose executable files are inside a folder you choose.
Does not detect every open file handle. Some process paths are unavailable; an empty result does not establish that cleanup is safe.

Find-EmptyFolders.ps1 - Empty Folder Finder
Find folders that contain no files or other folders.
Does not follow links or junctions. Empty folders may be intentional. Access errors stop the scan.

Find-LinkedEntries.ps1 - Linked Files and Folders
Find symbolic links, junctions and other special linked entries without following them.
Some reparse points are not links. Reported targets may be missing. Does not resolve hard links or follow targets.

Search-TextFiles.ps1 - Search Inside Text Files
Find a word or phrase inside documents, logs and source files.
UTF-8 and BOM-marked UTF-16 text only; supported extensions and files up to 5 MiB; skips common dependency/generated folders, environment and likely credential files, and links. Stops at the match limit. Line output can reveal private data.

Preview-UserTemp.ps1 - Preview Old Temporary Files
See how much space older files in your Windows user temporary folder take up.
No deletion. File age does not prove it is disposable. Hard links and compression can make actual reclaimable disk space different. Links are skipped; permission errors stop the scan.
