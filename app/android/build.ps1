param(
    [switch]$TestBuild,
    [switch]$Unsigned,
    [string]$Sdk = $env:ANDROID_HOME,
    [string]$Jdk = $env:JAVA_HOME,
    [string]$Destination = "$PSScriptRoot\..\..\..\outputs",
    [string]$SigningDirectory = "$PSScriptRoot\..\..\signing"
)
if (!$Sdk) { $Sdk = "C:\Program Files (x86)\Android\android-sdk" }
if (!$Jdk) { $Jdk = "C:\Program Files (x86)\Android\openjdk\jdk-17.0.14" }
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath("$PSScriptRoot\..\..\androidbuild")
$keyDir = [IO.Path]::GetFullPath($SigningDirectory)
$gradle = [IO.Path]::GetFullPath("$PSScriptRoot\..\..\toolchain\gradle-8.9\bin\gradle.bat")
if (!(Test-Path $gradle)) { $gradle = (Get-Command gradle -ErrorAction Stop).Source }
$apk = Join-Path ([IO.Path]::GetFullPath($Destination)) 'ALOMS MUSIC.apk'
New-Item -ItemType Directory -Force -Path "$PSScriptRoot\res\drawable",$Destination | Out-Null
Copy-Item -LiteralPath "$PSScriptRoot\..\web\icon.png" -Destination "$PSScriptRoot\res\drawable\icon.png" -Force
$env:JAVA_HOME = $Jdk
$env:ANDROID_HOME = $Sdk
if (!$env:GRADLE_USER_HOME) { $env:GRADLE_USER_HOME = [IO.Path]::GetFullPath("$root\..\gradle-cache") }
$tools = "$Sdk\build-tools\35.0.0"
function Confirm-BuildStep([string]$StepName) {
    if ($LASTEXITCODE -ne 0) {throw "Error en $StepName"}
}
$extraArgs = @()
if ($TestBuild) { $extraArgs += "-PalomsTest" }
& $gradle @extraArgs -p $PSScriptRoot --project-cache-dir "$root\gradle-project-cache" --console=plain assembleRelease
Confirm-BuildStep "compilación Media3"
$unsignedApk = Get-ChildItem -LiteralPath "$root\media3\outputs\apk\release" -Filter '*-unsigned.apk' | Select-Object -First 1
if (!$unsignedApk) { throw 'Falta el APK compilado' }
if ($Unsigned) {
    Copy-Item -LiteralPath $unsignedApk.FullName -Destination (Join-Path $Destination 'ALOMS MUSIC unsigned.apk') -Force
    return
}
New-Item -ItemType Directory -Force -Path $keyDir | Out-Null
$store = "$keyDir\aloms.p12"
$pwfile = "$keyDir\password.txt"
if (!(Test-Path -LiteralPath $store)) {
    $password = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N")
    [IO.File]::WriteAllText($pwfile,$password)
    & "$Jdk\bin\keytool.exe" -genkeypair -keystore $store -storetype PKCS12 -storepass:file $pwfile -alias aloms -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=ALOMS Music"
    Confirm-BuildStep "generación de firma"
}
& "$Jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" sign --v4-signing-enabled false --ks $store --ks-pass "file:$pwfile" --out $apk $unsignedApk.FullName
Confirm-BuildStep "firma"
& "$Jdk\bin\java.exe" -jar "$tools\lib\apksigner.jar" verify --verbose $apk
Confirm-BuildStep "verificación"
& "$tools\zipalign.exe" -c 4 $apk
Confirm-BuildStep "validación de alineación"
Get-Item $apk | Select-Object Name,Length
