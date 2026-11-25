<#
.SYNOPSIS
Batch File Renamer - Preview sequential filenames, then explicitly apply; never overwrites.
.NOTES
Developed by Holf Services. Version 1.0.1. Windows PowerShell 5.1 / PowerShell 7.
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
[CmdletBinding(SupportsShouldProcess=$true,ConfirmImpact='Medium')]
param(
    [string]$Path,
    [string]$Prefix,
    [string]$Pattern = '*',
    [switch]$Apply,
    [switch]$NonInteractive
)

$ErrorActionPreference = 'Stop'
function Read-Value([string]$Value,[string]$Prompt) {
    if ([string]::IsNullOrWhiteSpace($Value)) {
        if ($NonInteractive) { throw "Required: $Prompt" }
        $Value = Read-Host "$Prompt (blank cancels)"
    }
    if ([string]::IsNullOrWhiteSpace($Value)) { throw [System.OperationCanceledException]::new('No value supplied.') }
    return $Value.Trim().Trim('"')
}
function Assert-OrdinaryPath([string]$Path) {
    $current = $Path
    while ($current) {
        $item = Get-Item -LiteralPath $current -Force -ErrorAction Stop
        if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw "Path contains a link or junction: $current" }
        $parent = [IO.Path]::GetDirectoryName($current)
        if (!$parent -or $parent -eq $current) { break }
        $current = $parent
    }
}
function Get-LocationPath([string]$Value,[string]$Prompt,[switch]$File) {
    $value = Read-Value $Value $Prompt
    $item = Get-Item -LiteralPath $value -Force -ErrorAction Stop
    if ($item.PSProvider.Name -ne 'FileSystem' -or ($File -and $item.PSIsContainer) -or (!$File -and !$item.PSIsContainer)) { throw "Wrong path type: $value" }
    if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Links and junctions are not accepted as roots.' }
    Assert-OrdinaryPath $item.FullName
    return $item.FullName
}
function Get-NewPath([string]$Value,[string]$Prompt) {
    $value = Read-Value $Value $Prompt
    $provider = $null; $drive = $null
    $full = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($value,[ref]$provider,[ref]$drive)
    if ($provider.Name -ne 'FileSystem') { throw 'Choose a filesystem path.' }
    if (Test-Path -LiteralPath $full) { throw "Output already exists: $full" }
    $parent = Get-Item -LiteralPath ([IO.Path]::GetDirectoryName($full)) -Force
    if (!$parent.PSIsContainer -or ($parent.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Choose an existing ordinary output folder.' }
    Assert-OrdinaryPath $parent.FullName
    return $full
}
function Get-TreeFiles([string]$Root,[string[]]$Exclude = @()) {
    $pending = New-Object 'System.Collections.Generic.Stack[string]'
    $pending.Push($Root)
    $count = 0
    while ($pending.Count -gt 0) {
        $folder = $pending.Pop()
        Assert-OrdinaryPath $folder
        foreach ($item in (Get-ChildItem -LiteralPath $folder -Force -ErrorAction Stop)) {
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { continue }
            if ($item.Name -in $Exclude) { continue }
            if ($item.PSIsContainer) { $pending.Push($item.FullName) }
            else {
                $count++
                if (!$NonInteractive -and ($count % 250 -eq 0)) { Write-Host "  Discovering files... $count found" }
                $item
            }
        }
    }
}
function Show-Step([int]$Done,[int]$Total,[string]$Label) {
    if ($NonInteractive -or $Total -eq 0) { return }
    $percent = [int][Math]::Floor(100 * $Done / $Total)
    $previous = [int][Math]::Floor(100 * ($Done - 1) / $Total)
    if ($Done -eq 1 -or $Done -eq $Total -or [Math]::Floor($percent/10) -gt [Math]::Floor($previous/10)) {
        $filled = [int][Math]::Floor($percent / 5)
        Write-Host ('  {0,-16} [{1}{2}] {3,3}% ({4}/{5})' -f $Label,('#' * $filled),('-' * (20-$filled)),$percent,$Done,$Total)
    }
}
function Show-Bars($Rows,[string]$ValueProperty,[string]$NameProperty) {
    if ($NonInteractive -or @($Rows).Count -eq 0) { return }
    $max = ($Rows | Measure-Object -Property $ValueProperty -Maximum).Maximum
    if (!$max) { return }
    foreach ($row in $Rows) {
        $n = [int][Math]::Round(24 * [double]$row.$ValueProperty / $max)
        Write-Host ('  [{0}{1}] {2:N0}  {3}' -f ('#' * $n),('-' * (24-$n)),$row.$ValueProperty,$row.$NameProperty)
    }
}
function Get-RelativeName([string]$Root,[string]$Full) {
    $prefix = $Root.TrimEnd('\','/') + [IO.Path]::DirectorySeparatorChar
    if (!$Full.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'File is outside selected root.' }
    return $Full.Substring($prefix.Length)
}
function Confirm-Action([string]$Message) {
    if ($NonInteractive) { throw 'Explicit -Apply is required in non-interactive mode.' }
    return ((Read-Host "$Message Type YES to continue") -ceq 'YES')
}
function New-Zip([string]$Destination,[string]$Root,$Files) {
    Add-Type -AssemblyName System.IO.Compression
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $stream = $null; $archive = $null; $created = $false; $success = $false
    try {
        $stream = [IO.File]::Open($Destination,[IO.FileMode]::CreateNew,[IO.FileAccess]::ReadWrite,[IO.FileShare]::None)
        $created = $true
        $archive = [IO.Compression.ZipArchive]::new($stream,[IO.Compression.ZipArchiveMode]::Create,$true)
        $i = 0
        foreach ($file in $Files) {
            Assert-OrdinaryPath $file.FullName
            $name = (Get-RelativeName $Root $file.FullName).Replace('\','/')
            [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($archive,$file.FullName,$name,[IO.Compression.CompressionLevel]::Optimal)
            $i++; Show-Step $i $Files.Count 'Archiving'
        }
        $archive.Dispose(); $archive = $null
        $stream.Dispose(); $stream = $null
        $success = $true
    } finally {
        if ($archive) { $archive.Dispose() }
        if ($stream) { $stream.Dispose() }
        if ($created -and !$success) { [IO.File]::Delete($Destination) }
    }
}
function Write-Footer {
    Write-Host ''
    Write-Host 'Developed by Holf Services | https://holf.services'
    Write-Host 'GitHub: https://github.com/ruishinor | LinkedIn: https://www.linkedin.com/in/alexander-holf/'
    Write-Host 'Found this useful? Suggestions for another kit or a similar solution? Get in touch: https://holf.services/en/contact/'
}

try {
    if (!$NonInteractive) { Write-Host 'SimpleUtility | Batch File Renamer | v1.0.1' }

    $root = Get-LocationPath $Path 'Folder path'
    $Prefix = Read-Value $Prefix 'Filename prefix'
    if (!$NonInteractive -and !$PSBoundParameters.ContainsKey('Pattern')) { $answer=Read-Host 'Filename pattern, e.g. *.jpg (blank = all)'; if($answer){$Pattern=$answer} }
    if ($Prefix.IndexOfAny([IO.Path]::GetInvalidFileNameChars()) -ge 0 -or $Prefix -match '[. ] { throw 'Invalid filename prefix.' }
    $files = @(Get-ChildItem -LiteralPath $root -File -Force | Where-Object { !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and $_.Name -like $Pattern } | Sort-Object Name)
    $i=0
    $plan = @(foreach ($file in $files) {
        $i++; $name = '{0}-{1:D4}{2}' -f $Prefix,$i,$file.Extension
        if ($file.Name -ceq $name) { continue }
        $target = Join-Path $root $name
        if (Test-Path -LiteralPath $target) { throw "Collision: $target. No changes made." }
        [pscustomobject]@{ Source=$file.FullName; Target=$target }
    })
    $plan | Format-Table -AutoSize | Out-Host
    if (!$plan.Count) { Write-Host 'Nothing to rename.'; return }
    if (!$WhatIfPreference -and !$Apply -and ($NonInteractive -or !(Confirm-Action "Rename $($plan.Count) files?"))) { Write-Host 'Preview only; nothing changed.'; return }
    $done=0
    foreach ($row in $plan) {
        # File.Move refuses an existing target even if created since preview.
        if ($PSCmdlet.ShouldProcess($row.Source, ('Rename to '+$row.Target))) {
            Assert-OrdinaryPath $row.Source
            [IO.File]::Move($row.Source,$row.Target)
            $done++; Show-Step $done $plan.Count 'Renaming'
        }
    }
    Write-Host "Renamed $done files. If interrupted, previous renames remain."

} catch [System.OperationCanceledException] {
    if ($NonInteractive) { throw }
    Write-Host 'Cancelled. No further actions taken.'
} finally { Write-Footer }
) { throw 'Invalid filename prefix.' }
    $files = @(Get-ChildItem -LiteralPath $root -File -Force | Where-Object { !($_.Attributes -band [IO.FileAttributes]::ReparsePoint) -and $_.Name -like $Pattern } | Sort-Object Name)
    $i=0
    $plan = @(foreach ($file in $files) {
        $i++; $name = '{0}-{1:D4}{2}' -f $Prefix,$i,$file.Extension
        if ($file.Name -ceq $name) { continue }
        $target = Join-Path $root $name
        if (Test-Path -LiteralPath $target) { throw "Collision: $target. No changes made." }
        [pscustomobject]@{ Source=$file.FullName; Target=$target }
    })
    $plan | Format-Table -AutoSize | Out-Host
    if (!$plan.Count) { Write-Host 'Nothing to rename.'; return }
    if (!$WhatIfPreference -and !$Apply -and ($NonInteractive -or !(Confirm-Action "Rename $($plan.Count) files?"))) { Write-Host 'Preview only; nothing changed.'; return }
    $done=0
    foreach ($row in $plan) {
        # File.Move refuses an existing target even if created since preview.
        if ($PSCmdlet.ShouldProcess($row.Source, ('Rename to '+$row.Target))) {
            Assert-OrdinaryPath $row.Source
            [IO.File]::Move($row.Source,$row.Target)
            $done++; Show-Step $done $plan.Count 'Renaming'
        }
    }
    Write-Host "Renamed $done files. If interrupted, previous renames remain."

} catch [System.OperationCanceledException] {
    if ($NonInteractive) { throw }
    Write-Host 'Cancelled. No further actions taken.'
} finally { Write-Footer }
