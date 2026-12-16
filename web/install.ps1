$ErrorActionPreference = 'Stop'
$url = 'https://silentrun.vercel.app/downloads/silentrun-0.3.2.vsix'
$out = Join-Path $env:TEMP 'silentrun-0.3.2.vsix'

Write-Host 'Downloading SilentRun...'
Invoke-WebRequest -Uri $url -OutFile $out

Write-Host 'Installing into VS Code...'
code --install-extension $out --force
Remove-Item -Force -ErrorAction SilentlyContinue $out

$secKey = Read-Host 'Enter your API key (press Enter to skip)' -AsSecureString
$bstr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($secKey)
$apiKey = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto($bstr)
[System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)

if ($apiKey -and $apiKey.Trim()) {
    $settingsDir = Join-Path $env:APPDATA 'Code\User'
    $settingsPath = Join-Path $settingsDir 'settings.json'
    New-Item -ItemType Directory -Force -Path $settingsDir | Out-Null
    $json = @{}
    if (Test-Path $settingsPath) {
        try {
            $parsed = Get-Content $settingsPath -Raw | ConvertFrom-Json
            foreach ($p in $parsed.PSObject.Properties) {
                $json[$p.Name] = $p.Value
            }
        } catch {}
    }
    $json['silentMacro.apiKey'] = $apiKey.Trim()
    $json | ConvertTo-Json -Depth 10 | Set-Content -Path $settingsPath -Encoding UTF8
    Write-Host 'API key saved to VS Code settings. Reload VS Code to activate SilentRun.'
} else {
    Write-Host 'SilentRun installed. Reload VS Code to enter your API key.'
}
