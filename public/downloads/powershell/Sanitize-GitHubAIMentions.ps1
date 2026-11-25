<#
.SYNOPSIS
Sanitize AI Mentions — GitHub
.NOTES
Developed by Holf Services. Version 1.1.1. Windows PowerShell 5.1 / PowerShell 7.
HOLF SERVICES NON-COMMERCIAL SOFTWARE LICENSE
Version 1.0

Copyright (c) 2026 Alexander Holf (Holf Services).
All rights reserved except as expressly granted below.

1. Scope
This license applies to the software, its source code, interface, and
accompanying documentation and examples supplied by Holf Services (the
"Software"), to the extent Holf Services holds the necessary rights.
Separately licensed third-party materials remain subject to their own terms.

2. Permission
You may use, copy, study, modify, and redistribute the Software, including
making it available online, free of charge, solely for non-commercial purposes,
subject to the conditions below. You may share modified versions under these
same terms, but may not grant recipients broader rights in the original Software.

3. Non-commercial use
Non-commercial use means use not primarily intended for or directed toward
commercial advantage, business operations, or monetary compensation.
Personal projects, independent learning, non-commercial educational activities,
and non-commercial community projects are permitted. Use in paid client work,
commercial products or services, internal business operations, or other
commercial activity requires separate prior written permission from Holf Services.
A free-to-access service may still be commercial if it serves a commercial purpose.

4. Attribution and redistribution
Retain the copyright and license notices in all copies and substantial portions
of the Software, including modified versions. Preserve existing third-party
notices where applicable. If you publish, distribute, publicly host, demonstrate,
or otherwise make the Software or a modified version publicly accessible,
provide clear, reasonably visible attribution in the interface or accompanying
material:

    Developed by Holf Services — https://holf.services

For publicly shared reports, diagrams, checklists, or other outputs created with
the Software, include the same credit in the output or accompanying publication.
Private use and private outputs do not require a visible attribution statement,
provided the Software's copyright and license notices are retained.
If you distribute a modified version, identify it as modified and do not imply
that Holf Services endorses your changes or your use of the Software.

5. Your content
You retain whatever rights you have in the data, text, and other content you
supply. Holf Services does not claim ownership of that content or the original
content you create with the Software. The attribution obligation above applies
to publicly shared outputs; it does not transfer ownership of those outputs.

6. Commercial permission
For commercial use or other permissions outside this license, contact Holf
Services at https://holf.services/en/contact/ before proceeding.

7. Termination
Your rights under this license terminate automatically if you violate its terms.
Recipients who received copies from you retain their rights if they comply with
this license. No other rights are granted by implication.

8. Disclaimer
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO WARRANTIES OF MERCHANTABILITY, FITNESS
FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. TO THE MAXIMUM EXTENT PERMITTED
BY APPLICABLE LAW, THE COPYRIGHT HOLDER SHALL NOT BE LIABLE FOR ANY CLAIM,
DAMAGES, OR OTHER LIABILITY ARISING FROM THE SOFTWARE OR ITS USE. NOTHING IN
THIS LICENSE EXCLUDES OR LIMITS RIGHTS OR LIABILITY THAT CANNOT LAWFULLY BE
EXCLUDED OR LIMITED.

#>
[CmdletBinding()]
param(
    [string]$Repository,
    [string]$ClonePath,
    [string[]]$RelativeFile,
    [string]$Find,
    [AllowEmptyString()][string]$Replacement,
    [string]$BackupPath,
    [switch]$Apply,
    [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
function Read-Required([string]$Value,[string]$Prompt) {
    if ([string]::IsNullOrWhiteSpace($Value)) {
        if ($NonInteractive) { throw "Required: $Prompt" }
        $Value=Read-Host "$Prompt (blank cancels)"
    }
    if ([string]::IsNullOrWhiteSpace($Value)) { throw [OperationCanceledException]::new('Cancelled.') }
    return $Value
}
function Assert-Ordinary([string]$Full) {
    $current=$Full
    while ($current) {
        $item=Get-Item -LiteralPath $current -Force
        if ($item.PSProvider.Name -ne 'FileSystem' -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Not an ordinary filesystem path: $current" }
        $current=[IO.Path]::GetDirectoryName($current)
    }
}
function Get-Root([string]$Value) {
    $value=(Read-Required $Value 'Folder path').Trim('"')
    $item=Get-Item -LiteralPath $value -Force
    if (!$item.PSIsContainer -or $item.PSProvider.Name -ne 'FileSystem') { throw 'Choose an existing filesystem folder.' }
    Assert-Ordinary $item.FullName
    return $item.FullName
}
function Get-NewDirectoryPath([string]$Value,[string]$Prompt) {
    $value=(Read-Required $Value $Prompt).Trim('"')
    $provider=$null;$drive=$null
    $full=$ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($value,[ref]$provider,[ref]$drive)
    if ($provider.Name -ne 'FileSystem' -or (Test-Path -LiteralPath $full)) { throw 'Choose a new, unused filesystem directory.' }
    $parent=[IO.Path]::GetDirectoryName($full)
    if (!$parent -or !(Test-Path -LiteralPath $parent -PathType Container)) { throw 'The parent folder must already exist.' }
    Assert-Ordinary $parent
    return $full
}
function Get-Relative([string]$Root,[string]$Full) {
    $prefix=$Root.TrimEnd('\','/')+'\'
    if (!$Full.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'File is outside the selected folder.' }
    return $Full.Substring($prefix.Length)
}
function Get-TextCandidates([string]$Root) {
    $pending=New-Object 'System.Collections.Generic.Stack[string]'
    $pending.Push($Root)
    $excluded=@('.git','node_modules','.venv','venv','dist','build','coverage','.next','.vercel','.cache','__pycache__')
    $extensions=@('.md','.txt','.rst','.adoc','.html','.htm','.css','.js','.jsx','.ts','.tsx','.py','.ps1','.psm1','.psd1','.json','.yaml','.yml','.toml','.ini','.cfg','.xml','.cs','.java','.go','.rs','.rb','.php','.sh','.sql','.csv','.c','.h','.cpp','.vue','.svelte','.astro')
    while($pending.Count) {
        $folder=$pending.Pop()
        Assert-Ordinary $folder
        foreach($item in (Get-ChildItem -LiteralPath $folder -Force)) {
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            if ($item.Name -in $excluded -or $item.Name -like '.env*' -or $item.Name -match '(?i)(credential|secret|private[-_]?key)') { continue }
            if ($item.PSIsContainer) { $pending.Push($item.FullName); continue }
            if ($item.Length -le 1MB -and ($item.Extension -in $extensions -or $item.Name -match '^(README|LICENSE|NOTICE|AUTHORS|COPYING|CHANGELOG|CONTRIBUTING|Dockerfile|Makefile)$')) { $item }
        }
    }
}
function Read-TextFile([string]$Full) {
    Assert-Ordinary $Full
    if ((Get-Item -LiteralPath $Full).Length -gt 1MB) { throw "File exceeds 1 MiB: $Full" }
    $bytes=[IO.File]::ReadAllBytes($Full)
    if($bytes.Length -gt 1MB){throw "File exceeds 1 MiB: $Full"}
    $bom=$bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191
    $offset=if($bom){3}else{0}
    $encoding=[Text.UTF8Encoding]::new($bom,$true)
    $value=$encoding.GetString($bytes,$offset,$bytes.Length-$offset)
    if($value.IndexOf([char]0) -ge 0){throw 'Binary or unsupported text encoding.'}
    return [pscustomobject]@{Text=$value;Bytes=$bytes;Encoding=$encoding;Bom=$bom}
}
function Show-Step([int]$Done,[int]$Total) {
    if($NonInteractive -or !$Total){return}
    $percent=[int][Math]::Floor(100*$Done/$Total)
    $previous=[int][Math]::Floor(100*($Done-1)/$Total)
    if($Done -eq 1 -or $Done -eq $Total -or [Math]::Floor($percent/10) -gt [Math]::Floor($previous/10)){
        $filled=[int][Math]::Floor($percent/5)
        Write-Host ('  [{0}{1}] {2}% ({3}/{4})' -f ('#'*$filled),('-'*(20-$filled)),$percent,$Done,$Total)
    }
}
function Write-Footer {
    Write-Host ''
    Write-Host 'Developed by Holf Services | https://holf.services'
    Write-Host 'GitHub: https://github.com/ruishinor | LinkedIn: https://www.linkedin.com/in/alexander-holf/'
    Write-Host 'Found this useful? Suggestions for another kit or a similar solution? Get in touch: https://holf.services/en/contact/'
}

function Copy-GitHubRepository {
    $name=(Read-Required $Repository 'GitHub repository (owner/name)').Trim()
    if ($name -notmatch '^[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+$' -or $name.EndsWith('.git') -or $name.EndsWith('/.') -or $name.EndsWith('/..')) { throw 'Use owner/name, without a URL, token or .git suffix.' }
    $destination=Get-NewDirectoryPath $ClonePath 'New local folder for the repository copy'
    $git=Get-Command git.exe -CommandType Application -ErrorAction Stop | Select-Object -First 1
    $url='https://github.com/'+$name+'.git'
    Write-Host "Downloading $url to $destination (network access)."
    & $git.Source -c core.hooksPath=NUL clone --depth 1 --single-branch --no-tags --no-recurse-submodules -- $url $destination | Out-Host
    if($LASTEXITCODE -ne 0){throw 'Git clone failed. Inspect the destination before trying again.'}
    $revision=& $git.Source -C $destination rev-parse HEAD
    if($LASTEXITCODE -ne 0){throw 'Could not verify the cloned commit.'}
    Write-Host "Repository copy: $destination | Commit: $revision"
    return (Get-Root $destination)
}

try {
    if (!$NonInteractive) { Write-Host 'SimpleUtility | Sanitize AI Mentions - GitHub | v1.1.1' }
    $root=Copy-GitHubRepository

    if (!$RelativeFile) {
        $RelativeFile=@((Read-Required '' 'Selected relative filenames, separated by semicolons') -split ';' | ForEach-Object {$_.Trim()})
    }
    $Find=Read-Required $Find 'Exact text to replace (case-sensitive)'
    if (!$PSBoundParameters.ContainsKey('Replacement')) {
        if ($NonInteractive) { throw 'Specify -Replacement explicitly, including an empty string to remove text.' }
        $Replacement=Read-Host 'Replacement text (blank removes the exact text)'
    }
    if($Find -ceq $Replacement){throw 'Find and replacement must differ.'}
    $available=@{}
    foreach($item in (Get-TextCandidates $root)){
        $key=Get-Relative $root $item.FullName
        if($available.ContainsKey($key)){throw "Ambiguous case-sensitive filenames: $key"}
        $available[$key]=$item.FullName
    }
    $plan=@(foreach($name in ($RelativeFile|ForEach-Object {$_.Replace('/','\')}|Sort-Object -Unique)){
        $name=$name.Replace('/','\')
        if (!$available.ContainsKey($name)) {throw "Not an eligible file: $name"}
        $leaf=[IO.Path]::GetFileName($name)
        if ($leaf -match '(?i)^(LICENSE|LICENCE|NOTICE|AUTHORS|COPYING|COPYRIGHT|CREDITS|THIRD[-_ ]?PARTY|package-lock|pnpm-lock|yarn\.lock|AGENTS|CONTRIBUTING)(?:[._-]|$)') {throw "Protected attribution, policy or lock file: $name"}
        $full=$available[$name]
        $data=Read-TextFile $full
        $count=[regex]::Matches($data.Text,[regex]::Escape($Find)).Count
        if(!$count){continue}
        $changed=$data.Text.Replace($Find,$Replacement)
        [pscustomobject]@{RelativePath=$name;FullPath=$full;Original=$data;NewText=$changed;Matches=$count}
    })
    foreach($row in $plan){[pscustomobject]@{RelativePath=$row.RelativePath;Matches=$row.Matches}}
    if(!$plan.Count){Write-Host 'No exact matches. Nothing changed.';return}
    Write-Host 'Preview only shows filenames and counts. Review the original text and preserve required attribution, notices, accurate disclosures and code behavior.'
    if(!$Apply){
        if($NonInteractive -or (Read-Host 'Type YES to apply the exact replacements') -cne 'YES'){Write-Host 'Preview only. No existing files changed.';return}
    }
    $backup=Get-NewDirectoryPath $BackupPath 'New backup folder outside the selected repository or folder (same drive)'
    $prefix=$root.TrimEnd('\','/')+'\'
    if($backup.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase) -or [IO.Path]::GetPathRoot($backup) -ne [IO.Path]::GetPathRoot($root)){throw 'Choose a backup folder outside the source, on the same drive.'}
    foreach($row in $plan){
        $current=Read-TextFile $row.FullPath
        if([Convert]::ToBase64String($current.Bytes) -cne [Convert]::ToBase64String($row.Original.Bytes)){throw "File changed since preview: $($row.RelativePath). Nothing changed."}
    }
    [void][IO.Directory]::CreateDirectory($backup)
    $done=0
    try{
        foreach($row in $plan){
            Assert-Ordinary $row.FullPath
            $current=Read-TextFile $row.FullPath
            if([Convert]::ToBase64String($current.Bytes) -cne [Convert]::ToBase64String($row.Original.Bytes)){throw "File changed since preview: $($row.RelativePath)"}
            $saved=Join-Path $backup $row.RelativePath
            [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($saved))
            $temp=Join-Path ([IO.Path]::GetDirectoryName($row.FullPath)) ('.holf-'+[guid]::NewGuid().ToString('N')+'.tmp')
            try{
                $stream=[IO.File]::Open($temp,[IO.FileMode]::CreateNew)
                try {
                    $bytes=$row.Original.Encoding.GetBytes($row.NewText)
                    if($row.Original.Bom){$preamble=$row.Original.Encoding.GetPreamble();$stream.Write($preamble,0,$preamble.Length)}
                    $stream.Write($bytes,0,$bytes.Length)
                }finally{$stream.Dispose()}
                [IO.File]::Replace($temp,$row.FullPath,$saved)
            }finally{if([IO.File]::Exists($temp)){[IO.File]::Delete($temp)}}
            $done++;Show-Step $done $plan.Count
        }
    }catch{
        Write-Host "Stopped after $done completed files. Original copies of changed files are in $backup. Inspect the actual state before retrying."
        throw
    }
    Write-Host "Updated $done files. Original bytes saved in $backup."
    Write-Host 'Review the diff and run relevant project tests before committing or sharing. No Git commit or push performed.'

} catch [OperationCanceledException] {
    if ($NonInteractive) { throw }
    Write-Host 'Cancelled. No further actions taken.'
} finally { Write-Footer }
