$ErrorActionPreference = "Stop"

function Require-Command([string]$Name) {
    if (-not (Get-Command $Name -ErrorAction SilentlyContinue)) {
        throw "Required command not found: $Name. Install Git and GitHub CLI, then reopen PowerShell."
    }
}

Require-Command "git"
Require-Command "gh"

& gh auth status *> $null
if ($LASTEXITCODE -ne 0) {
    throw "GitHub CLI is not authenticated. Run: gh auth login"
}

$login = (& gh api user --jq .login).Trim()
if ($LASTEXITCODE -ne 0 -or [string]::IsNullOrWhiteSpace($login)) {
    throw "Could not read the authenticated GitHub username."
}

$repoName = "mip-risk-defects-metrics"
$repoFullName = "$login/$repoName"

if (-not (Test-Path ".git")) {
    & git init
    if ($LASTEXITCODE -ne 0) { throw "git init failed." }
}

& git branch -M main
if ($LASTEXITCODE -ne 0) { throw "Could not set the main branch." }

& git config user.name $login
if ($LASTEXITCODE -ne 0) { throw "Could not set local Git user.name." }

& git config user.email "$login@users.noreply.github.com"
if ($LASTEXITCODE -ne 0) { throw "Could not set local Git user.email." }

& git add -A
if ($LASTEXITCODE -ne 0) { throw "git add failed." }

& git diff --cached --quiet
$diffExit = $LASTEXITCODE

if ($diffExit -eq 1) {
    & git commit -m "Add risk-based testing assignment"
    if ($LASTEXITCODE -ne 0) { throw "git commit failed." }
}
elseif ($diffExit -ne 0) {
    throw "Could not inspect staged Git changes."
}
else {
    Write-Host "No new local changes to commit."
}

Write-Host "Creating public repository $repoFullName ..."
& gh repo create $repoName --public --source . --remote origin --push

if ($LASTEXITCODE -ne 0) {
    throw "GitHub publish failed. If the repository already exists, check it at https://github.com/$repoFullName and publish manually with: git remote add origin https://github.com/$repoFullName.git ; git push -u origin main"
}

Write-Host ""
Write-Host "Published successfully:"
Write-Host "https://github.com/$repoFullName"
