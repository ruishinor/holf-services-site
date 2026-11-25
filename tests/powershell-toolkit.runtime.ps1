[CmdletBinding()]
param()
$ErrorActionPreference='Stop'
$repo=Split-Path -Parent $PSScriptRoot
$kit=Join-Path $repo 'public/downloads/powershell'
function Assert-True([bool]$Condition,[string]$Message){if(!$Condition){throw $Message}}
function Invoke-Tool([string]$Name,[hashtable]$Arguments=@{}){
    $script=Join-Path $kit ($Name+'.ps1')
    & $script -NonInteractive @Arguments
}
foreach($script in Get-ChildItem -LiteralPath $kit -Filter '*.ps1'){
    $tokens=$null;$errors=$null
    [void][System.Management.Automation.Language.Parser]::ParseFile($script.FullName,[ref]$tokens,[ref]$errors)
    if($errors.Count){throw "$($script.Name): $($errors -join '; ')"}
}
$work=Join-Path ([IO.Path]::GetTempPath()) ('Holf test '+[char]0x00F8+' '+[guid]::NewGuid().ToString('N'))
$null=New-Item -ItemType Directory -Path $work
$src=Join-Path $work 'source [1]';$other=Join-Path $work 'other';$out=Join-Path $work 'output'
[void][IO.Directory]::CreateDirectory($src);[void][IO.Directory]::CreateDirectory($other);[void][IO.Directory]::CreateDirectory($out)
$junction=$null
Push-Location $out
try{
    $a=Join-Path $src 'a.txt';$b=Join-Path $src 'b.txt'
    [IO.File]::WriteAllText($a,'same data');[IO.File]::WriteAllText($b,'same data')
    [IO.File]::WriteAllText((Join-Path $other 'a.txt'),'same data')
    [IO.File]::WriteAllText((Join-Path $other 'c.txt'),'different')
    $r=@(Invoke-Tool 'Storage-Analyzer' @{Path=$src})
    Assert-True (($r|Measure-Object Bytes -Sum).Sum -eq 18) 'Storage total wrong'
    $r=@(Invoke-Tool 'Find-Duplicates' @{Path=$src})
    Assert-True ($r.Count -eq 2) 'Duplicate grouping wrong'
    $r=@(Invoke-Tool 'Find-Files' @{Path=$src;Pattern='a*'})
    Assert-True ($r.Count -eq 1) 'File finder wrong'
    $r=@(Invoke-Tool 'Compare-Folders' @{Path=$src;OtherPath=$other})
    Assert-True (@($r|Where-Object Status -eq 'Same').Count -eq 1) 'Folder comparison wrong'
    $expected=(Get-FileHash -LiteralPath $a).Hash
    $r=Invoke-Tool 'Verify-FileHash' @{Path=$a;Expected=$expected}
    Assert-True ($r.Match -eq $true) 'Hash verification wrong'
    $csv=Join-Path $out 'inventory.csv';Invoke-Tool 'Export-FileInventory' @{Path=$src;OutputPath=$csv}
    Assert-True (@(Import-Csv -LiteralPath $csv).Count -eq 2) 'CSV rows wrong'
    $tree=Join-Path $out 'tree.txt';Invoke-Tool 'Export-FolderTree' @{Path=$src;OutputPath=$tree}
    Assert-True ((Get-Content -LiteralPath $tree -Raw) -match 'a.txt') 'Tree output missing'
    $zip=Join-Path $out 'backup.zip';Invoke-Tool 'Backup-Folder' @{Path=$src;OutputPath=$zip}
    Expand-Archive -LiteralPath $zip -DestinationPath (Join-Path $out 'expanded')
    Assert-True ([IO.File]::ReadAllText((Join-Path $out 'expanded/a.txt')) -eq 'same data') 'Backup contents wrong'
    $failed=$false;try{Invoke-Tool 'Backup-Folder' @{Path=$src;OutputPath=$zip}}catch{$failed=$true}
    Assert-True $failed 'Backup overwrote existing output'
    $junction=Join-Path $src 'junction'
    New-Item -ItemType Junction -Path $junction -Target $other | Out-Null
    $r=@(Invoke-Tool 'Find-Files' @{Path=$src;Pattern='*'})
    Assert-True ($r.Count -eq 2) 'Traversal followed junction'
    [IO.Directory]::Delete($junction);$junction=$null
    Invoke-Tool 'Batch-Rename' @{Path=$src;Prefix='file';Pattern='*.txt'}
    Assert-True (Test-Path -LiteralPath $a) 'Preview unexpectedly changed files'
    Invoke-Tool 'Batch-Rename' @{Path=$src;Prefix='file';Pattern='*.txt';Apply=$true;WhatIf=$true}
    Assert-True (Test-Path -LiteralPath $a) 'WhatIf unexpectedly changed files'
    Invoke-Tool 'Batch-Rename' @{Path=$src;Prefix='file';Pattern='*.txt';Apply=$true}
    Assert-True (Test-Path -LiteralPath (Join-Path $src 'file-0001.txt')) 'Rename failed'
    $actual=Join-Path $out 'actual.txt';$example=Join-Path $out 'example.txt'
    [IO.File]::WriteAllText($actual,'FIRST=private-value');[IO.File]::WriteAllLines($example,@('FIRST=example','SECOND=example'))
    $r=@(Invoke-Tool 'Check-EnvironmentFile' @{Path=$actual;ExamplePath=$example})
    Assert-True (@($r|Where-Object Status -eq 'Missing in actual').Count -eq 1) 'Environment comparison wrong'
    Assert-True (!(($r|ConvertTo-Json) -match 'private-value')) 'Environment leaked a value'
    $source=Join-Path $src 'main.py';[IO.File]::WriteAllText($source,'print(1)')
    $snapshot=Join-Path $out 'snapshot.zip'
    Invoke-Tool 'Project-Snapshot' @{Path=$src;Files=@('main.py');OutputPath=$snapshot;Apply=$true}
    Expand-Archive -LiteralPath $snapshot -DestinationPath (Join-Path $out 'snapshot')
    Assert-True (Test-Path -LiteralPath (Join-Path $out 'snapshot/main.py')) 'Snapshot missing source'
    $r=@(Invoke-Tool 'Find-PotentialSecrets' @{Path=$src})
    Assert-True ($r.Count -eq 0) 'Unexpected secret finding'
    $r=@(Invoke-Tool 'Dev-Environment-Check')
    Assert-True ($r.Count -ge 5) 'Developer inventory incomplete'
    $failed=$false;try{Invoke-Tool 'Find-Files' @{Path=(Join-Path $work 'missing')}}catch{$failed=$true}
    Assert-True $failed 'Invalid path accepted'
    Write-Host "PowerShell $($PSVersionTable.PSVersion): portable runtime checks passed."
}finally{
    Pop-Location
    if($junction -and (Test-Path -LiteralPath $junction)){[IO.Directory]::Delete($junction)}
    Remove-Item -LiteralPath $work -Recurse -Force
}
