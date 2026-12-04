param([string]$CourseRepo = 'D:\studies\641labs')

# Recreate read-only junctions from sources/ into the course repo.
$root = Split-Path -Parent $PSScriptRoot
$src = Join-Path $root 'sources'
New-Item -ItemType Directory -Force $src | Out-Null

# Not linked on purpose: labs\pragmati-talentflow-lab (the Session 5 lab, off limits
# here) and the instructors' answer pack.
$links = [ordered]@{
    'workspace'      = 'assignments\05-week3-prototype'
    'data-room'      = 'case-study\pragmati-data-room\pragmati_data_room'
    'session6'       = 'docs\session-notes\s06-2026-12-03'
    'week2-design'   = 'assignments\03-feasibility-brief\submissions'
    'sessions'       = 'docs\session-notes'
    'assignments'    = 'assignments'
    'course-docs'    = 'docs'
    'reports'        = 'reports'
    'research-notes' = 'research_notes'
    'class-notes'    = 'notes'
}

foreach ($name in $links.Keys) {
    $link = Join-Path $src $name
    $target = Join-Path $CourseRepo $links[$name]
    if (-not (Test-Path $target)) { Write-Warning "missing target: $target"; continue }
    if (Test-Path $link) { Write-Output "exists: $name"; continue }
    New-Item -ItemType Junction -Path $link -Target $target | Out-Null
    Write-Output "linked: $name -> $target"
}
