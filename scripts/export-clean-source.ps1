param([Parameter(Mandatory=$true)][string]$OutDirectory)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$changes = @(git -C $root status --porcelain --untracked-files=no)
if ($LASTEXITCODE -ne 0) { throw 'Git status failed' }
if ($changes.Count -gt 0) { throw 'Review and commit tracked changes before exporting. Untracked files are excluded. Do not add generated files or secrets.' }
$required = @('report-server/environment-doctor.mjs','report-server/proof-circuits.mjs','scripts/setup-clean-wsl.sh','scripts/reproduce-bboard.sh','scripts/prepare-bboard-fresh.mjs','external/bboard/contract/src/bboard.compact','external/bboard/LICENSE','external/bboard/UPSTREAM.json','external/bboard-onboarding/mobile.tests.json','external/bboard-onboarding/witnesses.mjs','report-server/package-lock.json','native-verifier/Cargo.lock')
foreach ($file in $required) {
    git -C $root cat-file -e "HEAD:$file"
    if ($LASTEXITCODE -ne 0) { throw "Required source is not committed: $file" }
}
$rev = git -C $root rev-parse HEAD
if ($LASTEXITCODE -ne 0) { throw 'Git revision failed' }
if (Test-Path -LiteralPath $OutDirectory) { throw 'Output directory already exists' }
$dest = New-Item -ItemType Directory -Path $OutDirectory
git -C $root archive --format=tar "--output=$($dest.FullName)\source.tar" HEAD
if ($LASTEXITCODE -ne 0) { throw 'Archive failed' }
[IO.File]::WriteAllText((Join-Path $dest.FullName 'SOURCE_REVISION'), $rev.Trim())
Write-Output $dest.FullName
