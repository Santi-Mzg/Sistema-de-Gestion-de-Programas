param(
    [string]$JavaHome = $env:JAVA_HOME
)

$ErrorActionPreference = 'Stop'
$verificationName = 'silabus-m1-' + [guid]::NewGuid().ToString('N').Substring(0, 10)
$verificationCreated = $false
$previousJavaHome = $env:JAVA_HOME
$backendDirectory = Split-Path $PSScriptRoot -Parent

if (!$JavaHome -or !(Test-Path -LiteralPath (Join-Path $JavaHome 'bin/java.exe'))) {
    throw 'Indicá -JavaHome con un JDK 21 instalado o portable.'
}
$verificationJava = & (Join-Path $JavaHome 'bin/java.exe') --version
if (($verificationJava -join "`n") -notmatch '(?m)^(openjdk|java) 21[.\s]') {
    throw 'La verificación requiere ejecutar Java 21, no solo compilar para Java 21.'
}

Push-Location $backendDirectory
try {
    $env:JAVA_HOME = $JavaHome
    docker info --format '{{.ServerVersion}}'
    if ($LASTEXITCODE -ne 0) { throw 'Docker debe estar iniciado.' }

    # Credenciales sintéticas. Sin volúmenes persistentes y accesible solo por loopback.
    docker run --rm --detach --name $verificationName --label silabus.verification=m1 `
        --publish '127.0.0.1::5432' --env POSTGRES_DB=silabus_m1 --env POSTGRES_USER=silabus_m1 `
        --env POSTGRES_PASSWORD=silabus_m1_test_only `
        --mount 'type=tmpfs,destination=/var/lib/postgresql/data' postgres:17-alpine
    if ($LASTEXITCODE -ne 0) { throw 'No se creó PostgreSQL desechable.' }
    $verificationCreated = $true
    $verificationPort = (docker port $verificationName 5432/tcp).Trim().Split(':')[-1]

    $verificationReady = $false
    for ($attempt = 0; $attempt -lt 60; $attempt++) {
        try { docker exec $verificationName pg_isready -U silabus_m1 -d silabus_m1 *> $null } catch { }
        if ($LASTEXITCODE -eq 0) { $verificationReady = $true; break }
        Start-Sleep -Milliseconds 500
    }
    if (!$verificationReady) { throw 'PostgreSQL desechable no quedó disponible.' }
    docker exec $verificationName psql -U silabus_m1 -d silabus_m1 -v ON_ERROR_STOP=1 `
        -c "COMMENT ON DATABASE silabus_m1 IS 'silabus-m1-disposable'"
    if ($LASTEXITCODE -ne 0) { throw 'No se pudo marcar la base desechable.' }

    & .\mvnw.cmd -Pci test --no-transfer-progress "-Dsilabus.test.postgres.port=$verificationPort" `
        '-Dsilabus.test.reportsDirectory=target/surefire-postgres-reports'
    if ($LASTEXITCODE -ne 0) { throw 'Falló la verificación contra PostgreSQL.' }
}
finally {
    if ($verificationCreated) {
        # Detener exclusivamente el contenedor creado por esta ejecución; --rm lo elimina.
        docker stop --timeout 10 $verificationName
        if ($LASTEXITCODE -ne 0) { Write-Warning "No se pudo detener $verificationName; revisá su eliminación." }
    }
    $env:JAVA_HOME = $previousJavaHome
    Pop-Location
}
