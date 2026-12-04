<#
Adds (or lists) public hostnames on the pragmati-demo Cloudflare tunnel. Runs on VADPC only.
Reads .env.cloudflare at the repo root. Same token for every new subdomain; no new key needed.

  .\scripts\cf-add-host.ps1 -Name pragmati-demo-api     # creates pragmati-demo-api.vad37.com
  .\scripts\cf-add-host.ps1 -List

Use one level under vad37.com (pragmati-demo-x, not x.pragmati-demo): the free certificate covers *.vad37.com only.
After adding, route the host in deploy/Caddyfile and push.
#>
param([string]$Name, [switch]$List)
$ErrorActionPreference = 'Stop'

$envFile = Join-Path $PSScriptRoot '..\.env.cloudflare'
$cf = @{}
Get-Content $envFile | Where-Object { $_ -match '^\s*([A-Z_]+)=(.*)$' } | ForEach-Object { $cf[$Matches[1]] = $Matches[2] }
$headers = @{ Authorization = "Bearer $($cf.CLOUDFLARE_API_TOKEN)" }
$api = "https://api.cloudflare.com/client/v4/zones/$($cf.CLOUDFLARE_ZONE_ID)/dns_records"
$target = "$($cf.CF_TUNNEL_ID).cfargotunnel.com"

if ($List -or -not $Name) {
    (Invoke-RestMethod -Headers $headers -Uri "${api}?type=CNAME&content=${target}&per_page=100").result |
        Select-Object name, proxied, created_on | Format-Table -AutoSize
    return
}

if ($Name -notmatch '^[a-z0-9-]+$') { throw "Name must be one label like pragmati-demo-api" }
$body = @{ type = 'CNAME'; name = $Name; content = $target; proxied = $true; comment = 'pragmati-ats-prototype tunnel pragmati-demo' } | ConvertTo-Json
$r = Invoke-RestMethod -Method Post -Headers $headers -ContentType 'application/json' -Uri $api -Body $body
"Created $($r.result.name) -> tunnel pragmati-demo. Now add a block for it in deploy/Caddyfile and push."
