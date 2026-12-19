param([string]$Sdk = "$PSScriptRoot\..\..\WebView2", [string]$Destination = "$PSScriptRoot\..\..\..\outputs")
$ErrorActionPreference = 'Stop'
$build = "$PSScriptRoot\..\..\winbuild"
New-Item -ItemType Directory -Force -Path $build,$Destination | Out-Null
$web = "$PSScriptRoot\..\web"
$lib = "$Sdk\lib\net462"
$core = "$lib\Microsoft.Web.WebView2.Core.dll"
$forms = "$lib\Microsoft.Web.WebView2.WinForms.dll"
Copy-Item -LiteralPath $core,$forms,"$Sdk\runtimes\win-x64\native\WebView2Loader.dll","$Sdk\LICENSE.txt","$Sdk\NOTICE.txt" -Destination $build -Force
$zip = "$build\..\webview.zip"
Compress-Archive -Path $web,"$build\*.dll","$build\*.txt" -DestinationPath $zip -Force -CompressionLevel Fastest
$wpf = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\WPF'
& "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /optimize+ /platform:x64 /codepage:65001 "/win32icon:$PSScriptRoot\icon.ico" "/out:$Destination\ALOMS MUSIC.exe" "/resource:$zip,assets" /r:System.Web.dll /r:System.Web.Extensions.dll /r:System.Net.Http.dll /r:System.IO.Compression.dll /r:System.IO.Compression.FileSystem.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll "/r:$wpf\PresentationCore.dll" "/r:$wpf\WindowsBase.dll" "/r:$core" "/r:$forms" "$PSScriptRoot\Player.cs" "$PSScriptRoot\NativeDeck.cs"
if ($LASTEXITCODE) {throw 'Error al compilar para Windows'}
Get-Item "$Destination\ALOMS MUSIC.exe" | Select-Object Name,Length
