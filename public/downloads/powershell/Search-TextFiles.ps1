<#
.SYNOPSIS
Search Inside Text Files - Find a word or phrase inside documents, logs and source files.
.NOTES
Developed by Holf Services. Version 1.1.0. Windows PowerShell 5.1 / PowerShell 7.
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
    [string]$Path,
    [string]$Text,
    [ValidateRange(1,100000)][int]$MaxMatches=100,
    [switch]$CaseSensitive,
    [switch]$ShowText,
    [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
function Read-Required([string]$Value,[string]$Prompt) {
    if ([string]::IsNullOrWhiteSpace($Value)) {
        if ($NonInteractive) { throw "Required: $Prompt" }
        $Value = Read-Host "$Prompt (blank cancels)"
    }
    if ([string]::IsNullOrWhiteSpace($Value)) { throw [OperationCanceledException]::new('Cancelled.') }
    return $Value
}
function Assert-OrdinaryPath([string]$Full) {
    $current=$Full
    while ($current) {
        $item=Get-Item -LiteralPath $current -Force
        if ($item.PSProvider.Name -ne 'FileSystem' -or ($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw "Linked or non-filesystem path: $current" }
        $parent=[IO.Path]::GetDirectoryName($current)
        if (!$parent -or $parent -eq $current) { break }
        $current=$parent
    }
}
function Get-Folder([string]$Value) {
    $value=(Read-Required $Value 'Folder path').Trim().Trim('"')
    $item=Get-Item -LiteralPath $value -Force
    if (!$item.PSIsContainer -or $item.PSProvider.Name -ne 'FileSystem') { throw 'Choose an existing filesystem folder.' }
    Assert-OrdinaryPath $item.FullName
    return $item.FullName
}
function Get-Entries([string]$Root,[string[]]$Exclude=@()) {
    $pending=New-Object 'System.Collections.Generic.Stack[string]'
    $pending.Push($Root)
    $seen=0
    while ($pending.Count) {
        $folder=$pending.Pop()
        Assert-OrdinaryPath $folder
        foreach ($item in (Get-ChildItem -LiteralPath $folder -Force -ErrorAction Stop)) {
            if ($item.Name -in $Exclude) { continue }
            $seen++
            if (!$NonInteractive -and $seen % 250 -eq 0) { Write-Host "  Inspecting entries... $seen" }
            $item
            if ($item.PSIsContainer -and !($item.Attributes -band [IO.FileAttributes]::ReparsePoint)) { $pending.Push($item.FullName) }
        }
    }
}
function Get-OrdinaryFiles([string]$Root,[string[]]$Exclude=@()) {
    Get-Entries $Root $Exclude | Where-Object { !$_.PSIsContainer -and !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) }
}
function Show-ProgressLine([int]$Done,[int]$Total) {
    if ($NonInteractive -or !$Total) { return }
    $percent=[int][Math]::Floor(100*$Done/$Total)
    $previous=[int][Math]::Floor(100*($Done-1)/$Total)
    if ($Done -eq 1 -or $Done -eq $Total -or [Math]::Floor($percent/10) -gt [Math]::Floor($previous/10)) {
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

try {
    if (!$NonInteractive) { Write-Host 'SimpleUtility | Search Inside Text Files | v1.1.0' }

    $folder=Get-Folder $Path
    $Text=Read-Required $Text 'Word or phrase'
    $exclude=@('.git','node_modules','.venv','venv','dist','build','coverage','.next','.vercel','__pycache__')
    $extensions=@('.txt','.md','.rst','.log','.ps1','.psm1','.py','.json','.csv','.yaml','.yml','.ini','.toml','.xml','.html','.css','.js','.jsx','.ts','.tsx','.cs','.java','.go','.rs','.sql','.sh','.astro')
    $found=0;$scanned=0;$skipped=0;$limited=$false
    foreach($file in (Get-OrdinaryFiles $folder $exclude)){
        if($file.Name -like '.env*' -or $file.Name -match '(?i)(credential|secret|private[-_]?key)' -or $file.Length -gt 5MB -or ($file.Extension -notin $extensions -and $file.Name -notin @('README','LICENSE','Dockerfile','Makefile'))){$skipped++;continue}
        Assert-OrdinaryPath $file.FullName
        $bytes=[IO.File]::ReadAllBytes($file.FullName)
        if($bytes.Length -gt 5MB){$skipped++;continue}
        $encoding=[Text.UTF8Encoding]::new($false,$true);$offset=0
        if($bytes.Length -ge 3 -and $bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191){$offset=3}
        elseif($bytes.Length -ge 2 -and $bytes[0] -eq 255 -and $bytes[1] -eq 254){$encoding=[Text.UnicodeEncoding]::new($false,$true,$true);$offset=2}
        elseif($bytes.Length -ge 2 -and $bytes[0] -eq 254 -and $bytes[1] -eq 255){$encoding=[Text.UnicodeEncoding]::new($true,$true,$true);$offset=2}
        try{$content=$encoding.GetString($bytes,$offset,$bytes.Length-$offset)}catch [Text.DecoderFallbackException]{$skipped++;continue}
        if($content.IndexOf([char]0) -ge 0){$skipped++;continue}
        $scanned++;$lineNumber=0
        $comparison=if($CaseSensitive){[StringComparison]::Ordinal}else{[StringComparison]::OrdinalIgnoreCase}
        foreach($line in ($content -split '\r\n|\n|\r')){
            $lineNumber++
            if($line.IndexOf($Text,$comparison) -lt 0){continue}
            $found++
            $row=[ordered]@{Path=$file.FullName;LineNumber=$lineNumber}
            if($ShowText){$row.Line=$line}
            [pscustomobject]$row
            if($found -ge $MaxMatches){$limited=$true;break}
        }
        if($limited){break}
    }
    Write-Host "Matching lines: $found | Files searched: $scanned | Files skipped: $skipped"
    if($limited){Write-Host 'Match limit reached. Further eligible files may not have been searched.'}

} catch [OperationCanceledException] {
    if ($NonInteractive) { throw }
    Write-Host 'Cancelled. No files changed.'
} finally { Write-Footer }
