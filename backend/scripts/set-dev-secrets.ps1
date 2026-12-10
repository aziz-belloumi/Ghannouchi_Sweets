<#
.SYNOPSIS
  Stores the API's development secrets with .NET user-secrets (outside the repository).

.DESCRIPTION
  Generates a fresh JWT signing key and saves the PostgreSQL connection string for
  src/Sweets.API. Run it once per machine, and again whenever you want a new key
  (everyone is signed out when the key changes).

  powershell -ExecutionPolicy Bypass -File backend\scripts\set-dev-secrets.ps1
  powershell -ExecutionPolicy Bypass -File backend\scripts\set-dev-secrets.ps1 -GoogleClientId <id>.apps.googleusercontent.com
#>
param(
    [string]$DbPassword,
    [string]$DbUser = 'postgres',
    [string]$DbHost = 'localhost',
    [int]$DbPort = 5432,
    [string]$Database = 'sweets_dev',
    # OAuth web client id for "Sign in with Google" (Google Cloud Console > APIs & Services > Credentials).
    [string]$GoogleClientId
)

$ErrorActionPreference = 'Stop'
$project = Join-Path $PSScriptRoot '..\src\Sweets.API'

if (-not $DbPassword) {
    $secure = Read-Host "PostgreSQL password for '$DbUser'" -AsSecureString
    $DbPassword = [Runtime.InteropServices.Marshal]::PtrToStringAuto(
        [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
}

# 64 random bytes: comfortably above the 256-bit minimum for HMAC-SHA256.
$bytes = New-Object byte[] 64
[Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
$jwtSecret = [Convert]::ToBase64String($bytes)

$connection = "Host=$DbHost;Port=$DbPort;Database=$Database;Username=$DbUser;Password=$DbPassword"

dotnet user-secrets set 'Jwt:Secret' $jwtSecret --project $project | Out-Null
dotnet user-secrets set 'ConnectionStrings:DefaultConnection' $connection --project $project | Out-Null

if ($GoogleClientId) {
    dotnet user-secrets set 'Google:ClientId' $GoogleClientId --project $project | Out-Null
    Write-Host 'Google sign-in client id saved.'
}

Write-Host 'Development secrets saved for Sweets.API (Jwt:Secret, ConnectionStrings:DefaultConnection).'
Write-Host 'They live in your user profile, not in the repository.'
