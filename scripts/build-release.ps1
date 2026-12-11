param(
    [string]$KeyStore = "$env:USERPROFILE\.nightport-signing\nightport-release.jks",
    [string]$JavaHome = 'C:\Program Files\Java\jdk-17',
    [string]$SdkPath = "$env:LOCALAPPDATA\Android\Sdk",
    [string]$BuildTools = '36.0.0',
    [ValidateRange(2,2100000000)][int]$VersionCode = 2,
    [ValidatePattern('^[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?$')][string]$VersionName = '0.6.1-rc.2'
)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$keyPath = (Resolve-Path -LiteralPath $KeyStore).Path
if ($keyPath.StartsWith(([IO.Path]::GetFullPath($project).TrimEnd('\') + '\'), [StringComparison]::OrdinalIgnoreCase)) { throw 'Signing key must be outside the checkout' }
$apksigner = Join-Path $SdkPath "build-tools\$BuildTools\apksigner.bat"
$keytool = Join-Path $JavaHome 'bin\keytool.exe'
foreach ($required in @($apksigner, $keytool, (Join-Path $JavaHome 'bin\java.exe'))) {
    if (-not (Test-Path -LiteralPath $required)) { throw "Missing build tool: $required" }
}
$saved = @{}
$names = @('JAVA_HOME','ANDROID_HOME','NIGHTPORT_RELEASE_STORE','NIGHTPORT_RELEASE_ALIAS','NIGHTPORT_RELEASE_STORE_PASSWORD','NIGHTPORT_RELEASE_KEY_PASSWORD','NIGHTPORT_VERSION_CODE','NIGHTPORT_VERSION_NAME')
foreach ($name in $names) { $saved[$name] = [Environment]::GetEnvironmentVariable($name, 'Process') }
function Plain([Security.SecureString]$Secure) {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Secure)
    try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
}
$storeSecret = Read-Host 'Keystore password' -AsSecureString
$keySecret = Read-Host 'Key password (the password for alias nightport-release)' -AsSecureString
Push-Location $project
try {
    $env:JAVA_HOME = $JavaHome
    $env:ANDROID_HOME = $SdkPath
    $env:NIGHTPORT_RELEASE_STORE = $keyPath
    $env:NIGHTPORT_RELEASE_ALIAS = 'nightport-release'
    $env:NIGHTPORT_RELEASE_STORE_PASSWORD = Plain $storeSecret
    $env:NIGHTPORT_RELEASE_KEY_PASSWORD = Plain $keySecret
    $env:NIGHTPORT_VERSION_CODE = [string]$VersionCode
    $env:NIGHTPORT_VERSION_NAME = $VersionName
    & .\gradlew.bat :app:assembleRelease --no-configuration-cache --no-daemon --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Release build failed; no APK installed or published' }
    $apk = Join-Path $project 'app\build\outputs\apk\release\app-release.apk'
    & $apksigner verify --verbose --print-certs $apk
    if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed' }
    # Compare raw DER certificate bytes to avoid locale-dependent keytool output.
    $cert = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString() + '.cer')
    try {
        & $keytool -exportcert -alias nightport-release -keystore $keyPath -storepass:env NIGHTPORT_RELEASE_STORE_PASSWORD -file $cert
        if ($LASTEXITCODE -ne 0) { throw 'Could not export signing certificate' }
        $expected = (Get-FileHash -LiteralPath $cert -Algorithm SHA256).Hash.ToLowerInvariant()
        $certOutput = @(& $apksigner verify --print-certs $apk)
        if ($LASTEXITCODE -ne 0 -or -not ($certOutput -match ('certificate SHA-256 digest: ' + $expected))) { throw 'APK signer does not match the selected keystore' }
    } finally { if (Test-Path -LiteralPath $cert) { Remove-Item -LiteralPath $cert } }
    $metadata = [ordered]@{ versionName=$VersionName; versionCode=$VersionCode; apkSha256=(Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant(); certificateSha256=$expected; sourceRevision=(& git rev-parse HEAD | Out-String).Trim(); validation='signature and checksum only; mobile proving not run' }
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    [IO.File]::WriteAllText((Join-Path (Split-Path $apk -Parent) 'release-verification.json'), ($metadata | ConvertTo-Json), $utf8)
    Write-Output "Verified signed APK: $apk"
    Write-Output 'No app was installed or uninstalled. Test the release APK before publishing.'
} finally {
    Pop-Location
    foreach ($name in $names) { [Environment]::SetEnvironmentVariable($name, $saved[$name], 'Process') }
    $storeSecret.Dispose()
    $keySecret.Dispose()
}
