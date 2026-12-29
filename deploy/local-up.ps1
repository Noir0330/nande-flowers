$ErrorActionPreference = "Stop"

function New-RandomHex([int]$ByteCount) {
  $bytes = New-Object byte[] $ByteCount
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  return [BitConverter]::ToString($bytes).Replace("-", "").ToLowerInvariant()
}

Push-Location (Join-Path $PSScriptRoot "..")
try {
  $config = Join-Path $PSScriptRoot ".local.config"
  if (-not (Test-Path $config)) {
    @(
      "STARTER_DB_PASSWORD=$(New-RandomHex 24)"
      "STARTER_SESSION_SECRET=$(New-RandomHex 48)"
      "STARTER_S3_USER=starter$(New-RandomHex 6)"
      "STARTER_S3_PASSWORD=$(New-RandomHex 24)"
      "SEED_ADMIN_1_EMAIL=admin1@localhost.test"
      "SEED_ADMIN_1_PASSWORD=$(New-RandomHex 16)"
      "SEED_ADMIN_2_EMAIL=admin2@localhost.test"
      "SEED_ADMIN_2_PASSWORD=$(New-RandomHex 16)"
      "PUBLIC_ORIGIN=http://localhost:3100"
      "COOKIE_SECURE=false"
      "HTTP_BIND_PORT=3100"
    ) | Set-Content -Path $config -Encoding ascii
    Write-Host "Created deploy/.local.config with private local credentials."
  }

  if (-not $env:HTTP_BIND_PORT) { $env:HTTP_BIND_PORT = "3100" }
  if (-not $env:PUBLIC_ORIGIN) { $env:PUBLIC_ORIGIN = "http://localhost:$($env:HTTP_BIND_PORT)" }
  $env:NEXT_DEPLOYMENT_ID = "local-$([DateTime]::UtcNow.ToString('yyyyMMddHHmmss'))"
  docker compose --env-file $config build backend portal
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  docker compose --env-file $config up -d --wait postgres s3 mailpit
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  docker compose --env-file $config run --rm --no-deps backend pnpm db:deploy
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  # Keep local platform roles, branches, and configured admin accounts available.
  docker compose --env-file $config run --rm --no-deps backend pnpm db:seed
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  docker compose --env-file $config up -d --wait backend portal nginx
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  # Refresh service-name DNS after portal/backend containers are recreated.
  docker compose --env-file $config restart nginx
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  docker compose --env-file $config ps
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

  Write-Host "Admin Starter: $($env:PUBLIC_ORIGIN)"
  Write-Host "Mailpit: http://localhost:8126"
  Write-Host "Admin credentials: deploy/.local.config"
}
finally {
  Pop-Location
}
