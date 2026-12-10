param(
    [ValidateSet('nullifier','rollback','membership','merkle','map','map-lifecycle','private-counter','scenario','multicircuit','hello')]
    [string]$Fixture = 'map',
    [switch]$RebuildApk,
    [switch]$Usb,
    [string]$SdkPath = "$env:LOCALAPPDATA\Android\Sdk",
    [string]$JavaHome = 'C:\Program Files\Java\jdk-17',
    [string]$Serial,
    [string]$Distro,
    [string]$Manifest,
    [string]$Origin
)
$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
if ($Usb -and $Origin) { throw 'Usb and Origin cannot be combined' }
$wslArgs = @()
if ($Distro) { $wslArgs += @('-d', $Distro) }
$wslInputPath = $project.Replace('\', '/')
$linuxRoot = & wsl.exe @wslArgs --exec wslpath -a $wslInputPath
if ($LASTEXITCODE -ne 0) { throw 'WSL path conversion failed' }
$linuxRoot = ($linuxRoot | Out-String).Trim()

if ($RebuildApk -or $Usb) {
    $adb = Join-Path $SdkPath 'platform-tools\adb.exe'
    if (-not (Test-Path -LiteralPath $adb)) { throw "ADB not found. Specify -SdkPath: $SdkPath" }
    if (-not $Serial) {
        $devices = @(& $adb devices | Where-Object { $_ -match '^\S+\s+device$' } | ForEach-Object { ($_ -split '\s+')[0] })
        if ($devices.Count -ne 1) { throw 'Connect exactly one authorized device, or specify -Serial' }
        $Serial = $devices[0]
    }
    if ($RebuildApk) {
        if (-not (Test-Path -LiteralPath "$JavaHome\bin\java.exe")) { throw 'Specify a valid -JavaHome' }
        $env:JAVA_HOME = $JavaHome
        Push-Location $project
        try {
            & .\gradlew.bat :app:assembleDebug --console=plain
            if ($LASTEXITCODE -ne 0) { throw 'APK build failed' }
            & $adb -s $Serial install -r '.\app\build\outputs\apk\debug\app-debug.apk'
            if ($LASTEXITCODE -ne 0) { throw 'APK installation failed' }
        } finally { Pop-Location }
    }
    if ($Usb) {
        & $adb -s $Serial reverse tcp:8787 tcp:8787
        if ($LASTEXITCODE -ne 0) { throw 'adb reverse failed' }
    }
}
$sessionArgs = @('--fixture', $Fixture)
if ($Usb) { $sessionArgs += '--usb'; if ($Serial) { $sessionArgs += @('--serial', $Serial) } }
if ($Origin) { $sessionArgs += @('--origin', $Origin) }
# Manifest is a WSL path, or a path relative to the project root.
if ($Manifest) { $sessionArgs += @('--manifest', $Manifest) }
& wsl.exe @wslArgs --cd $linuxRoot --exec bash -ic 'source scripts/wsl-entry.sh' nightport @sessionArgs
if ($LASTEXITCODE -ne 0) { throw 'NightPort session failed; see output above' }
