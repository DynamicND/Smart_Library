# Standalone PostgreSQL. Never connects to the application's Compose volume.
$ErrorActionPreference = "Stop"
$previousPort = $env:LIBRARY_TEST_PORT
$previousPassword = $env:LIBRARY_TEST_PASSWORD
$previousPg = $env:POSTGRES_PASSWORD
$container = $null
try {
    $env:LIBRARY_TEST_PASSWORD = [guid]::NewGuid().ToString("N")
    $env:POSTGRES_PASSWORD = $env:LIBRARY_TEST_PASSWORD
    $container = docker run --rm -d -p 127.0.0.1::5432 -e POSTGRES_DB=library_test -e POSTGRES_PASSWORD pgvector/pgvector:pg16
    if ($LASTEXITCODE -ne 0 -or $container -notmatch '^[a-f0-9]{64}$') { throw "Postgres test container failed to start" }
    $env:LIBRARY_TEST_PORT = (docker port $container 5432/tcp).Split(':')[-1]
    for ($i = 0; $i -lt 40; $i++) {
        docker exec $container pg_isready -q -h 127.0.0.1 -U postgres -d library_test
        if ($LASTEXITCODE -eq 0) { break }
        Start-Sleep -Milliseconds 500
    }
    if ($LASTEXITCODE -ne 0) { throw "Postgres readiness timeout" }
    mvn -f "$PSScriptRoot/pom.xml" -B -ntp "-Dtest=PostgresCirculationIT" test
    if ($LASTEXITCODE -ne 0) { throw "Postgres integration tests failed" }
} finally {
    $env:LIBRARY_TEST_PORT = $previousPort
    $env:LIBRARY_TEST_PASSWORD = $previousPassword
    $env:POSTGRES_PASSWORD = $previousPg
    if ($container -match '^[a-f0-9]{64}$') { docker stop -t 3 $container | Out-Null }
}
