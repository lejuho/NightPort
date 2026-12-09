param([string]$Distro = 'Ubuntu-24.04', [switch]$Plain, [ValidateSet('en','ko')][string]$Lang)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$linuxRoot = & wsl.exe -d $Distro --exec wslpath -a $project.Replace('\','/')
if ($LASTEXITCODE -ne 0) { throw 'Unable to locate this checkout in WSL.' }
$linuxRoot = ($linuxRoot | Out-String).Trim()
$uiArgs = @()
if ($Plain) { $uiArgs += '--plain' }
if ($Lang) { $uiArgs += @('--lang', $Lang) }
& wsl.exe -d $Distro --cd $linuxRoot --exec bash -ic 'source scripts/ui-entry.sh' nightport @uiArgs
if ($LASTEXITCODE -ne 0) { throw 'NightPort launcher exited with an error. See the message above.' }
