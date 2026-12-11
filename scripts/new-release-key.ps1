param(
    [string]$KeyStore = "$env:USERPROFILE\.nightport-signing\nightport-release.jks",
    [string]$JavaHome = 'C:\Program Files\Java\jdk-17'
)
$ErrorActionPreference = 'Stop'
$keytool = Join-Path $JavaHome 'bin\keytool.exe'
if (-not (Test-Path -LiteralPath $keytool)) { throw 'Specify -JavaHome containing bin\keytool.exe' }
$target = [IO.Path]::GetFullPath($KeyStore)
$project = [IO.Path]::GetFullPath((Split-Path $PSScriptRoot -Parent)).TrimEnd('\') + '\'
if ($target.StartsWith($project, [StringComparison]::OrdinalIgnoreCase)) { throw 'Keep the signing key outside the source checkout' }
if (Test-Path -LiteralPath $target) { throw 'Signing key already exists; it will not be replaced' }
New-Item -ItemType Directory -Path (Split-Path $target -Parent) -Force | Out-Null
# keytool prompts for passwords and certificate identity in the user's terminal.
& $keytool -genkeypair -keystore $target -storetype JKS -alias nightport-release -keyalg RSA -keysize 3072 -validity 10000
if ($LASTEXITCODE -ne 0) { throw 'Key generation failed; inspect the key path before retrying' }
Write-Output "Created $target. Back up this key and its passwords securely; future app updates require the same key."
