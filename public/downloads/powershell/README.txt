SimpleUtility | PowerShell Toolkit v1.1.1
Developed by Holf Services - https://holf.services
GitHub: https://github.com/ruishinor
LinkedIn: https://www.linkedin.com/in/alexander-holf/
Suggestions or similar challenges? https://holf.services/en/contact/

WHAT IS THIS?
PowerShell lets you give Windows written instructions. A script (.ps1)
is a file with instructions already written for you. You can use it
without learning to code.

HOW TO RUN A SCRIPT
1. Read the tool description and open the source code in a text editor.
   Compare the file fingerprint (SHA-256) with the official website.
2. If you downloaded a ZIP, right-click it and choose Extract All.
3. Find the saved .ps1 file in File Explorer. Right-click it and choose
   Copy as path. Open Windows PowerShell from the Start menu.
4. Type & followed by a space, paste the copied path (keep its quotes) and press
   Enter. Example: & "C:\Tools\Storage-Analyzer.ps1"
   Use your real file path, not this example.
5. Answer the questions. Check any proposed changes before approving them.

Works with Windows PowerShell 5.1 and PowerShell 7 on Windows. Some tools
require Git or access to the network. The scripts are in English.
No toolkit installation is required.

IF WINDOWS BLOCKS THE FILE
These scripts are unsigned. Review the code and verify the published
fingerprint first. Get-ExecutionPolicy -List shows the rules on your PC.
On your own PC, if the rules allow it, Unblock-File on that one reviewed
file removes the download marker. Never bypass workplace rules or
disable the rules for all scripts.

FOR REPEATED USE
Use explicit parameters and -NonInteractive to provide answers up front.
Read the param block in the source for the available options.
For tools that preview changes, -Apply approves the plan in unattended
mode. -WhatIf is supported by Batch-Rename and Project-Snapshot.

Press Ctrl+C to stop. Changes already made may remain. A scan can stop
if access is denied. Most scans skip linked files and folders.
Check reports and ZIPs before sharing; they may contain private data.
Non-commercial use only; see LICENSE.txt.

Each script works on its own. Collection ZIPs contain the scripts,
this guide, Start-Here.txt, the quick-command reference, license,
changelog and SHA-256 fingerprints.
The catalog below describes the complete repertoire; a smaller collection contains a subset.

Storage-Analyzer.ps1 - Storage Analyzer
See what is taking up space in a folder or drive.
Shows up to 20 groups. File sizes are not always the same as space used on disk. Linked files and folders are skipped. If a folder cannot be read, the scan stops.

Find-Duplicates.ps1 - Duplicate File Finder
Find files that appear to have the same contents, even when their names differ.
Checks up to 300 possible matches by default; narrow the folder or change the limit if needed. Two names may point to the same file on disk. Nothing is deleted.

Find-Files.ps1 - File Finder
Find files by name, size or age. Sort the results by size, name or date.
The result limit only limits the list you see, not the scan. A file ending in .zip or .exe is not necessarily safe to delete.

Batch-Rename.ps1 - Batch File Renamer
Give a group of files a new name and number in one go.
Works in the selected folder, not its subfolders. If interrupted, some files may already have their new names.

Export-FolderTree.ps1 - Folder Structure Exporter
Save a text list showing where files are inside a folder.
Save to a new .txt file outside the folder being checked. Empty folders are omitted. Filenames can reveal private information.

Export-FileInventory.ps1 - File Inventory
Save a list of filenames, sizes and dates that you can open in a spreadsheet.
Stops above 50,000 files by default. Choose a new .csv file outside the folder being scanned, or accept the suggested temporary file. No report is made for an empty folder.

Compare-Folders.ps1 - Folder Comparison
See which files match, differ or are missing in two folders.
Does not compare empty folders or file permissions. Linked entries are skipped. Conflicting names that differ only in case stop the check.

Backup-Folder.ps1 - Folder Backup
Pack the files in a folder into a new ZIP file.
Not a full Windows backup. It omits links, empty folders and access rules. Unreadable files can stop the backup. Open and check the ZIP before relying on it.

System-Info.ps1 - Computer Information
See your Windows version, processor, memory and local disk space.
Shows local fixed disks and reported hardware information, not a complete hardware inventory.

Network-Diagnostics.ps1 - Internet Troubleshooter
See whether your network connections are active and test a chosen address.
Leave the address blank for local checks only. A successful TCP connection does not prove that a website or app works.

Battery-Report.ps1 - Battery Report
Create a report about your laptop battery.
Requires battery-report support on your PC. The report may include device details. It is not a physical battery health test.

Verify-FileHash.ps1 - File Hash Verifier
Make a digital fingerprint of a file, or compare it with one you already have.
Enter the expected fingerprint if you want a match result. A match does not prove a file is safe.

Dev-Environment-Check.ps1 - Developer Environment Check
See which common programming tools Windows can find.
Finding a program does not prove it works or is configured correctly. File version numbers may differ from the program's own version.

Inspect-Ports.ps1 - Port Inspector
Find which programs are waiting for local network connections.
Local TCP only. Processes may close during the check. It does not stop any programs.

Check-EnvironmentFile.ps1 - Environment File Checker
Compare setting names in two configuration files without showing their values.
Supports simple single-line NAME=value settings, not every environment-file format. Does not check whether values are correct.

Find-PotentialSecrets.ps1 - Local Secret Scanner
Look for possible passwords and access keys accidentally left in project files.
Only checks supported files up to 1 MiB and skips common generated folders. It can miss secrets or flag harmless text. Review before sharing.

Project-Snapshot.ps1 - Project Snapshot
Pack selected project files into a ZIP for someone to review.
Selected files only, up to 1 MiB each and 100 MiB total. Pattern checks cannot find every secret. Review the archive before sharing.

Git-Status-Overview.ps1 - Git Status Overview
See your current Git branch and which project files have changed.
Requires Git and the top folder of the repository. Does not fetch, commit or push. Filenames may be private. Git environment overrides are rejected.

Scan-LocalAIMentions.ps1 - Scan AI Mentions — Local Folder
Find possible references to AI in text and code on your PC.
Only supported UTF-8 files up to 1 MiB; common generated folders, likely secret files and links are skipped. Matches need human review. Git history is not searched.

Sanitize-LocalAIMentions.ps1 - Sanitize AI Mentions — Local Folder
Replace exact wording in files you choose, with copies of the originals saved.
Only selected UTF-8 files up to 1 MiB. Protected notices and common policy or lock files cannot be edited. Keep required credits and truthful disclosures. If interrupted, earlier edits may remain.

Scan-GitHubAIMentions.ps1 - Scan AI Mentions — GitHub
Download a copy of a GitHub project and find possible AI references in its files.
Requires Git, network access and any necessary existing sign-in. Checks supported UTF-8 files up to 1 MiB, skipping common generated folders and likely secret files. Does not scan history or change GitHub.

Sanitize-GitHubAIMentions.ps1 - Sanitize AI Mentions — GitHub
Download a GitHub project and replace exact wording in the files you select.
Requires Git, network access and any necessary existing sign-in. Selected UTF-8 files up to 1 MiB only; protected notices are excluded. Keep required credits and truthful disclosures. No commit or push. Partial edits can remain.

Storage-ByFileType.ps1 - Storage by File Type
See which kinds of files take up the most space in a folder.
Shows up to 20 types by default. File endings do not prove the actual format. File size is not always disk space used. Linked entries are skipped.

Inspect-FolderPermissions.ps1 - Folder Permissions
See who owns a folder and which access rules Windows lists.
These are rules, not a test of what a particular person can actually do. You need permission to read them.

Find-FolderExecutables.ps1 - Programs Running from a Folder
Find running programs whose executable files are inside a chosen folder.
Some paths are unavailable. This does not detect all open files. No matches does not mean the folder is safe to remove.

Find-EmptyFolders.ps1 - Empty Folder Finder
Find subfolders that contain nothing, not even hidden files.
Shows up to 100 by default. Does not check the chosen root itself or follow links. Empty folders may still be needed.

Find-LinkedEntries.ps1 - Linked Files and Folders
Find files and folders that may point somewhere else on your PC.
Shows up to 100 by default. Some flagged entries are not links. It does not find hard links or report every target.

Search-TextFiles.ps1 - Search Inside Text Files
Find a word or phrase inside text files, logs and source code.
Supports UTF-8 and UTF-16 with a byte-order marker, up to 5 MiB per file. Skips common generated folders, links and likely secret files. Stops at the match limit. Does not read Word or PDF files.

Preview-UserTemp.ps1 - Preview Old Temporary Files
See how much space older files in your Windows temporary folder take up.
No deletion. Older does not mean safe to remove. File sizes are not guaranteed recoverable space. Unreadable folders stop the scan.
