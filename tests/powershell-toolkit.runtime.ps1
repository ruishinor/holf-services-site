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
    $failed=$false;try{Invoke-Tool 'Verify-FileHash' @{Path=(Join-Path $junction 'a.txt')}}catch{$failed=$true}
    Assert-True $failed 'Explicit file path traversed junction'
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
    $empty=Join-Path $work 'empty';[void][IO.Directory]::CreateDirectory($empty)
    Assert-True (@(Invoke-Tool 'Storage-Analyzer' @{Path=$empty}).Count -eq 0) 'Empty storage result incorrect'
    Assert-True (@(Invoke-Tool 'Find-Duplicates' @{Path=$empty}).Count -eq 0) 'Empty duplicate result incorrect'
    Assert-True (@(Invoke-Tool 'Compare-Folders' @{Path=$empty;OtherPath=$empty}).Count -eq 0) 'Empty comparison incorrect'
    & (Join-Path $kit 'Compare-Folders.ps1') -Path $empty -OtherPath $empty
    $r=@(Invoke-Tool 'System-Info')
    Assert-True (@($r|Where-Object { $_.PSObject.Properties['Windows'] }).Count -eq 1) 'System information missing OS'
    $r=@(Invoke-Tool 'Network-Diagnostics')
    Assert-True (@($r|Where-Object Name).Count -gt 0) 'Network adapter inventory empty'
    $r=@(Invoke-Tool 'Inspect-Ports')
    foreach($row in $r){Assert-True ($row.Port -ge 1 -and $row.Port -le 65535) 'Invalid listening port'}
    $gitRoot=Join-Path $work 'git repo';[void][IO.Directory]::CreateDirectory($gitRoot)
    & git.exe -C $gitRoot init --quiet
    if($LASTEXITCODE -ne 0){throw 'Git fixture init failed'}
    $r=@(Invoke-Tool 'Git-Status-Overview' @{Path=$gitRoot})
    Assert-True ($r.Count -gt 0) 'Git status missing'
    $sub=Join-Path $gitRoot 'nested';[void][IO.Directory]::CreateDirectory($sub)
    $failed=$false;try{Invoke-Tool 'Git-Status-Overview' @{Path=$sub}}catch{$failed=$true}
    Assert-True $failed 'Git accepted wrong repository root'
    $report=Join-Path $out 'battery.html'
    try {
        Invoke-Tool 'Battery-Report' @{OutputPath=$report}
        Assert-True ((Get-Item -LiteralPath $report).Length -gt 0) 'Battery report empty'
    } catch {
        if($_.Exception.Message -notmatch 'Windows could not generate a battery report|Windows did not produce a battery report'){throw}
        Assert-True (!(Test-Path -LiteralPath $report)) 'Failed battery report left output'
        Write-Host 'Battery hardware report not available on this runner; failure path verified.'
    }
    $textRoot=Join-Path $work 'text fixtures';[void][IO.Directory]::CreateDirectory($textRoot)
    $doc=Join-Path $textRoot 'README.md'
    $bom=[Text.UTF8Encoding]::new($true,$true)
    $original="Written with ChatGPT"+[Environment]::NewLine+"Keep this line"+[Environment]::NewLine
    [IO.File]::WriteAllText($doc,$original,$bom)
    $originalHash=(Get-FileHash -LiteralPath $doc).Hash
    [IO.File]::WriteAllText((Join-Path $textRoot 'LICENSE.txt'),'ChatGPT required notice')
    [IO.File]::WriteAllText((Join-Path $textRoot '.env'),'ChatGPT private fixture')
    $r=@(Invoke-Tool 'Scan-LocalAIMentions' @{Path=$textRoot})
    Assert-True (@($r|Where-Object RelativePath -eq 'README.md').Count -gt 0) 'AI scan missed fixture'
    Assert-True (@($r|Where-Object RelativePath -eq '.env').Count -eq 0) 'AI scan included environment file'
    Assert-True ((Get-FileHash -LiteralPath $doc).Hash -eq $originalHash) 'Scan changed original'
    $saved=Join-Path $out 'wording-backup'
    $argsForSanitize=@{Path=$textRoot;RelativeFile=@('README.md');Find='Written with ChatGPT';Replacement='Draft';BackupPath=$saved}
    $r=@(Invoke-Tool 'Sanitize-LocalAIMentions' $argsForSanitize)
    Assert-True ($r.Count -eq 1 -and $r[0].Matches -eq 1) 'Sanitizer preview incorrect'
    Assert-True ((Get-FileHash -LiteralPath $doc).Hash -eq $originalHash) 'Preview modified original'
    Assert-True (!(Test-Path -LiteralPath $saved)) 'Preview created backup unexpectedly'
    $argsForSanitize.Apply=$true
    Invoke-Tool 'Sanitize-LocalAIMentions' $argsForSanitize | Out-Null
    Assert-True ((Get-FileHash -LiteralPath (Join-Path $saved 'README.md')).Hash -eq $originalHash) 'Backup did not preserve original bytes'
    Assert-True ([IO.File]::ReadAllText($doc) -ceq $original.Replace('Written with ChatGPT','Draft')) 'Sanitizer changed unexpected content'
    $bytes=[IO.File]::ReadAllBytes($doc)
    Assert-True ($bytes[0] -eq 239 -and $bytes[1] -eq 187 -and $bytes[2] -eq 191) 'Sanitizer lost UTF-8 BOM'
    $failed=$false
    try {Invoke-Tool 'Sanitize-LocalAIMentions' @{Path=$textRoot;RelativeFile=@('LICENSE.txt');Find='ChatGPT';Replacement='';Apply=$true;BackupPath=(Join-Path $out 'protected-backup')}}catch{$failed=$true}
    Assert-True $failed 'Protected notice was not rejected'
    $invalidClone=Join-Path $out 'invalid-clone'
    foreach($tool in @('Scan-GitHubAIMentions','Sanitize-GitHubAIMentions')){
        $failed=$false
        try{Invoke-Tool $tool @{Repository='https://example.invalid/not-github';ClonePath=$invalidClone}}catch{$failed=$true}
        Assert-True ($failed -and !(Test-Path -LiteralPath $invalidClone)) 'Invalid GitHub identifier was accepted'
    }
    # Exercise the real GitHub clone command with an isolated local Git fixture.
    [IO.File]::WriteAllText((Join-Path $gitRoot 'README.md'),'Written with ChatGPT')
    & git.exe -C $gitRoot add -- README.md
    if($LASTEXITCODE -ne 0){throw 'Git fixture add failed'}
    & git.exe -C $gitRoot -c user.name=Fixture -c user.email=fixture@example.invalid -c commit.gpgsign=false commit -m fixture --quiet
    if($LASTEXITCODE -ne 0){throw 'Git fixture commit failed'}
    $configNames=@('GIT_CONFIG_COUNT','GIT_CONFIG_KEY_0','GIT_CONFIG_VALUE_0','GIT_TERMINAL_PROMPT')
    $prior=@{}
    foreach($name in $configNames){$prior[$name]=[Environment]::GetEnvironmentVariable($name,'Process')}
    try{
        $fixtureUri=([Uri]::new($gitRoot)).AbsoluteUri
        $env:GIT_CONFIG_COUNT='1'
        $env:GIT_CONFIG_KEY_0='url.'+$fixtureUri+'.insteadOf'
        $env:GIT_CONFIG_VALUE_0='https://github.com/fixture/sample.git'
        $env:GIT_TERMINAL_PROMPT='0'
        $remoteScan=Join-Path $out 'remote scan'
        $r=@(Invoke-Tool 'Scan-GitHubAIMentions' @{Repository='fixture/sample';ClonePath=$remoteScan})
        Assert-True (@($r|Where-Object RelativePath -eq 'README.md').Count -gt 0) 'GitHub clone scan missed fixture'
        $remoteEdit=Join-Path $out 'remote edit'
        $remoteBackup=Join-Path $out 'remote backup'
        Invoke-Tool 'Sanitize-GitHubAIMentions' @{Repository='fixture/sample';ClonePath=$remoteEdit;RelativeFile=@('README.md');Find='Written with ChatGPT';Replacement='Draft';BackupPath=$remoteBackup;Apply=$true} | Out-Null
        Assert-True ([IO.File]::ReadAllText((Join-Path $remoteEdit 'README.md')) -ceq 'Draft') 'GitHub sanitizer failed'
        Assert-True ([IO.File]::ReadAllText((Join-Path $gitRoot 'README.md')) -ceq 'Written with ChatGPT') 'GitHub sanitizer changed origin'
    }finally{
        foreach($name in $configNames){[Environment]::SetEnvironmentVariable($name,$prior[$name],'Process')}
    }
    # Everyday inspection fixtures: no external data or destructive cleanup.
    $inspect=Join-Path $work 'inspection [2]'
    [void][IO.Directory]::CreateDirectory($inspect)
    $emptyFolder=Join-Path $inspect 'empty'
    $hiddenFolder=Join-Path $inspect 'not empty'
    [void][IO.Directory]::CreateDirectory($emptyFolder)
    [void][IO.Directory]::CreateDirectory($hiddenFolder)
    $utf8=[Text.UTF8Encoding]::new($false)
    $file1=Join-Path $inspect 'notes.txt'
    $file2=Join-Path $inspect 'other.TXT'
    $archive=Join-Path $inspect 'backup.zip'
    $hidden=Join-Path $hiddenFolder 'hidden.txt'
    [IO.File]::WriteAllText($file1,"Needle"+[Environment]::NewLine+"needle",$utf8)
    [IO.File]::WriteAllText($file2,'other',$utf8)
    [IO.File]::WriteAllBytes($archive,[byte[]](1,2,3))
    [IO.File]::WriteAllText($hidden,'hidden',$utf8)
    [IO.File]::SetAttributes($hidden,[IO.FileAttributes]::Hidden)
    $withoutExt=Join-Path $inspect 'README'
    [IO.File]::WriteAllText($withoutExt,'Needle',$utf8)
    $utf16File=Join-Path $inspect 'wide.md'
    [IO.File]::WriteAllText($utf16File,'Needle',[Text.UnicodeEncoding]::new($false,$true))
    [IO.File]::WriteAllText((Join-Path $inspect '.env'),'Needle',$utf8)
    [IO.File]::WriteAllBytes((Join-Path $inspect 'binary.txt'),[byte[]](0,255,1))
    [IO.File]::SetLastWriteTimeUtc($archive,[DateTime]::UtcNow.AddDays(-200))
    $junction=Join-Path $inspect 'linked'
    New-Item -ItemType Junction -Path $junction -Target $other | Out-Null
    $r=@(Invoke-Tool 'Find-LinkedEntries' @{Path=$inspect})
    Assert-True ($r.Count -eq 1 -and $r[0].FullName -eq $junction) 'Linked entries not correctly reported'
    $r=@(Invoke-Tool 'Find-EmptyFolders' @{Path=$inspect})
    Assert-True ($r.Count -eq 1 -and $r[0].FullName -eq $emptyFolder) 'Empty folder finder counted hidden or linked directory incorrectly'
    $r=@(Invoke-Tool 'Storage-ByFileType' @{Path=$inspect})
    $txt=@($r|Where-Object Extension -eq '.txt')
    Assert-True ($txt.Count -eq 1 -and $txt[0].Files -eq 4) 'Extension grouping did not include hidden/case-insensitive files'
    Assert-True (@($r|Where-Object Extension -eq '[no extension]').Count -eq 1) 'Missing no-extension group'
    $expectedTotal=(Get-ChildItem -LiteralPath $inspect -File -Force | Measure-Object Length -Sum).Sum+(Get-Item -LiteralPath $hidden -Force).Length
    Assert-True (($r|Measure-Object Bytes -Sum).Sum -eq $expectedTotal) 'Storage grouping followed a link or miscounted files'
    $r=@(Invoke-Tool 'Search-TextFiles' @{Path=$inspect;Text='Needle'})
    Assert-True ($r.Count -eq 4) 'Literal search did not find expected UTF-8 and UTF-16 lines'
    Assert-True (@($r|Where-Object {$_.PSObject.Properties['Line']}).Count -eq 0) 'Default search exposed matching content'
    $r=@(Invoke-Tool 'Search-TextFiles' @{Path=$inspect;Text='Needle';CaseSensitive=$true;ShowText=$true})
    Assert-True ($r.Count -eq 3 -and $r[0].Line -ceq 'Needle') 'Case-sensitive text search incorrect'
    $r=@(Invoke-Tool 'Search-TextFiles' @{Path=$inspect;Text='Needle';MaxMatches=1})
    Assert-True ($r.Count -eq 1) 'Text search match limit failed'
    $r=@(Invoke-Tool 'Find-Files' @{Path=$inspect;ArchivesAndInstallers=$true;OlderThanDays=180;SortBy='Largest';Top=1})
    Assert-True ($r.Count -eq 1 -and $r[0].FullName -eq $archive) 'Archive/age filter incorrect'
    $r=@(Invoke-Tool 'Find-Files' @{Path=$inspect;SortBy='Largest';Top=1})
    Assert-True ($r.Count -eq 1 -and $r[0].Length -eq (Get-ChildItem -LiteralPath $inspect -File -Force|Measure-Object Length -Maximum).Maximum) 'Largest file ranking incorrect'
    $r=@(Invoke-Tool 'Find-Files' @{Path=$inspect;ModifiedWithinDays=7})
    Assert-True (@($r|Where-Object FullName -eq $archive).Count -eq 0) 'Recent filter included old file'
    # Make two known, equal-size candidates rather than relying on prior rename fixtures.
    [IO.File]::WriteAllText((Join-Path $inspect 'dup-a.txt'),'duplicate',$utf8)
    [IO.File]::WriteAllText((Join-Path $inspect 'dup-b.txt'),'duplicate',$utf8)
    $failed=$false;try{Invoke-Tool 'Find-Duplicates' @{Path=$inspect;MaxFilesToHash=1}}catch{if($_.Exception.Message -notmatch 'Too many candidates'){throw};$failed=$true}
    Assert-True $failed 'Hashing limit was not enforced'
    Assert-True (@(Invoke-Tool 'Find-Duplicates' @{Path=$inspect;MinimumMB=1}).Count -eq 0) 'Duplicate minimum size ignored'
    $inside=Join-Path $inspect 'inventory.csv'
    $failed=$false;try{Invoke-Tool 'Export-FileInventory' @{Path=$inspect;OutputPath=$inside}}catch{if($_.Exception.Message -notmatch 'outside'){throw};$failed=$true}
    Assert-True ($failed -and !(Test-Path -LiteralPath $inside)) 'Inventory allowed output inside source'
    $limitedCsv=Join-Path $out 'limited.csv'
    $failed=$false;try{Invoke-Tool 'Export-FileInventory' @{Path=$inspect;OutputPath=$limitedCsv;MaxFiles=1}}catch{if($_.Exception.Message -notmatch 'File limit exceeded'){throw};$failed=$true}
    Assert-True ($failed -and !(Test-Path -LiteralPath $limitedCsv)) 'Inventory cap failed'
    $newCsv=Join-Path $out 'expanded-inventory.csv'
    Invoke-Tool 'Export-FileInventory' @{Path=$inspect;OutputPath=$newCsv}
    $r=@(Import-Csv -LiteralPath $newCsv)
    Assert-True ($r.Count -ge 10 -and $null -ne $r[0].PSObject.Properties['CreatedUtc'] -and $null -ne $r[0].PSObject.Properties['Extension']) 'Expanded inventory columns missing'
    $r=@(Invoke-Tool 'Inspect-FolderPermissions' @{Path=$inspect})
    Assert-True ($r.Count -gt 0 -and ![string]::IsNullOrWhiteSpace($r[0].Owner)) 'Folder ACL report missing owner/rules'
    $r=@(Invoke-Tool 'Find-FolderExecutables' @{Path=$inspect})
    Assert-True ($r.Count -eq 0) 'Process path boundary produced false match'
    $exePath=(Get-Process -Id $PID).Path
    if(!$exePath){throw 'Cannot resolve current PowerShell executable for test'}
    $r=@(Invoke-Tool 'Find-FolderExecutables' @{Path=[IO.Path]::GetDirectoryName($exePath)})
    Assert-True (@($r|Where-Object ProcessId -eq $PID).Count -eq 1) 'Process finder missed current PowerShell'
    # Temp preview is read-only. Use the oldest allowed cutoff, avoiding actual cleanup.
    $r=@(Invoke-Tool 'Preview-UserTemp' @{OlderThanDays=36500;Top=1})
    Assert-True ($r.Count -le 1) 'Temp preview ignored display limit'
    [IO.Directory]::Delete($junction);$junction=$null
    $cmds=Get-Content -LiteralPath (Join-Path $repo 'src/content/powershell-commands.json') -Raw -Encoding UTF8 | ConvertFrom-Json
    foreach($cmd in $cmds){
        $tokens=$null;$errors=$null
        [void][System.Management.Automation.Language.Parser]::ParseInput($cmd.command,[ref]$tokens,[ref]$errors)
        if($errors.Count){throw "Invalid quick command: $($cmd.title): $($errors -join '; ')"}
    }
    # Verify behavior of the actual published quick commands, not rewritten test equivalents.
    function Invoke-Quick([string]$Title,[string[]]$Answers){
        $cmd=$cmds | Where-Object title -eq $Title
        if(@($cmd).Count -ne 1){throw "Quick command identity missing: $Title"}
        $queue=New-Object 'System.Collections.Generic.Queue[string]'
        foreach($answer in $Answers){$queue.Enqueue($answer)}
        function Read-Host { param([string]$Prompt) if(!$queue.Count){throw 'Unexpected prompt'}; return $queue.Dequeue() }
        & ([scriptblock]::Create($cmd.command))
    }
    $r=@(Invoke-Quick 'File checksum' @(''))
    Assert-True ($r.Count -eq 0) 'Blank quick command did not cancel'
    $r=@(Invoke-Quick 'File checksum' @('"'+$file1+'"'))
    Assert-True ($r.Count -eq 1 -and $r[0].Hash -eq (Get-FileHash -LiteralPath $file1).Hash) 'Quoted literal quick-command path failed'
    $blankLines=Join-Path $out 'blank lines.txt'
    [IO.File]::WriteAllText($blankLines,('first'+[Environment]::NewLine+[Environment]::NewLine+'third'),$utf8)
    Assert-True ((Invoke-Quick 'Count text lines' @($blankLines)) -eq 3) 'Quick command did not count blank lines'
    $headerOnly=Join-Path $out 'header.csv';[IO.File]::WriteAllText($headerOnly,'a,b',$utf8)
    $r=@(Invoke-Quick 'CSV column names' @($headerOnly))
    Assert-True ($r.Count -eq 1 -and $r[0] -is [string]) 'Header-only CSV not handled'
    $failed=$false
    try{Invoke-Quick 'Git working-tree status' @($sub)}catch{if($_.Exception.Message -notmatch 'repository root'){throw};$failed=$true}
    Assert-True $failed 'Quick Git command accepted a nested directory'
    $previousGitDir=[Environment]::GetEnvironmentVariable('GIT_DIR','Process')
    try{
        $env:GIT_DIR='not-the-requested-repository'
        $failed=$false
        try{Invoke-Tool 'Git-Status-Overview' @{Path=$gitRoot}}catch{if($_.Exception.Message -notmatch 'Git environment override'){throw};$failed=$true}
        Assert-True $failed 'Git status ignored an environment override'
    }finally{[Environment]::SetEnvironmentVariable('GIT_DIR',$previousGitDir,'Process')}
    $insideTree=Join-Path $inspect 'tree.txt'
    $failed=$false
    try{Invoke-Tool 'Export-FolderTree' @{Path=$inspect;OutputPath=$insideTree}}catch{if($_.Exception.Message -notmatch 'outside'){throw};$failed=$true}
    Assert-True ($failed -and !(Test-Path -LiteralPath $insideTree)) 'Folder tree wrote into source'
    $json=Join-Path $out 'valid.json';[IO.File]::WriteAllText($json,'{"a":1}',$utf8)
    $r=@(Invoke-Quick 'Check a JSON file' @($json))
    Assert-True ($r.Count -eq 1 -and $r[0] -is [string]) 'JSON quick command failed valid input'
    $badJson=Join-Path $out 'invalid.json';[IO.File]::WriteAllText($badJson,'{"a":',$utf8)
    $failed=$false;try{Invoke-Quick 'Check a JSON file' @($badJson)}catch{$failed=$true}
    Assert-True $failed 'JSON quick command accepted invalid syntax'
    Write-Host "PowerShell $($PSVersionTable.PSVersion): portable runtime checks passed."
}finally{
    Pop-Location
    if($junction -and (Test-Path -LiteralPath $junction)){[IO.Directory]::Delete($junction)}
    Remove-Item -LiteralPath $work -Recurse -Force
}
# Reaching here means all assertions and cleanup succeeded. An intentionally tested native failure may leave LASTEXITCODE nonzero.
exit 0
