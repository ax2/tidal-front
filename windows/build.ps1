$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot '..')
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
& $csc /nologo /optimize+ /target:winexe /platform:anycpu /resource:dist\TidalFront.html,game /out:dist\TidalFront.exe windows\Launcher.cs
if ($LASTEXITCODE) {throw "Build failed"}
$p = Start-Process -FilePath (Resolve-Path 'dist/TidalFront.exe') -ArgumentList '--verify' -Wait -PassThru -WindowStyle Hidden
if ($p.ExitCode -or (Get-FileHash dist/TidalFront.html).Hash -ne (Get-FileHash dist/verified/TidalFront.html).Hash) {throw "Payload mismatch"}
Compress-Archive -LiteralPath 'dist/TidalFront.exe','dist/TidalFront.html','LICENSE','THIRD_PARTY.txt','README.md' -DestinationPath dist/TidalFront-Windows.zip -Force
Get-FileHash dist/TidalFront-Windows.zip

