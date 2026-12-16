$ErrorActionPreference = 'Stop'
$url = 'https://silentrun.vercel.app/downloads/silentrun-0.2.0.vsix'
$out = Join-Path $env:TEMP 'silentrun-0.2.0.vsix'
Write-Host 'Downloading SilentRun...'
Invoke-WebRequest -Uri $url -OutFile $out
Write-Host 'Installing into VS Code...'
code --install-extension $out --force
Remove-Item -Force -ErrorAction SilentlyContinue $out
Write-Host 'SilentRun installed. Open or reload VS Code to enter your API key.'
