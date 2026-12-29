$ErrorActionPreference = 'Stop'
$env:LIBRARY_EVAL_PROJECT = 'library-verify-' + [guid]::NewGuid().ToString('N').Substring(0,8)
$env:FRONTEND_PORT = '15175'
$env:BACKEND_PORT = '18075'
$env:LIBRARY_ADMIN_USERNAME = 'TESTSTAFF'
$env:LIBRARY_ADMIN_PASSWORD = 'CounterTest-123'
$env:POSTGRES_USER = 'library'
$env:POSTGRES_DB = 'librarytest'
$env:POSTGRES_PASSWORD = [guid]::NewGuid().ToString('N')
$project = $env:LIBRARY_EVAL_PROJECT
try {
    docker compose -p $project up -d --build --wait
    if ($LASTEXITCODE) { throw 'Could not start evaluation stack' }
    python -X utf8 "$PSScriptRoot/check_lib.py"
    if ($LASTEXITCODE) { throw 'Seed failed' }
    $ready = $false
    for ($attempt=0; $attempt -lt 120; $attempt++) {
        $logs = docker compose -p $project logs ai-service 2>&1 | Out-String
        if ($logs -match 'Summary model ready' -and $logs -match 'Library embedding model ready') {
            $ready = $true
            break
        }
        Start-Sleep -Seconds 3
    }
    if (!$ready) { throw 'AI models not ready' }
    python -X utf8 "$PSScriptRoot/evaluate_lib.py"
    if ($LASTEXITCODE) { throw 'Evaluation failed' }
} finally {
    docker compose -p $project down --volumes
}
