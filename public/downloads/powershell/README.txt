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
