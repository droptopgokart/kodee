$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path -LiteralPath $PSScriptRoot).Path
$archivePath = Join-Path $projectRoot 'artifacts\Soffit-Flow.zip'
$stagePath = Join-Path $projectRoot ('artifacts\package-stage-' + [DateTime]::UtcNow.ToString('yyyyMMddHHmmssfff'))
New-Item -ItemType Directory -Path $stagePath -Force | Out-Null
foreach ($folder in @('public','lib','tests','scripts')) {
    Copy-Item -LiteralPath (Join-Path $projectRoot $folder) -Destination $stagePath -Recurse
}
New-Item -ItemType Directory -Path (Join-Path $stagePath 'android') -Force | Out-Null
foreach ($folder in @('app','tests')) {
    Copy-Item -LiteralPath (Join-Path $projectRoot ('android\' + $folder)) -Destination (Join-Path $stagePath 'android') -Recurse
}
Copy-Item -LiteralPath (Join-Path $projectRoot 'android\signing-certificate.sha256') -Destination (Join-Path $stagePath 'android')
foreach ($file in @('server.mjs','package.json','README.md','ANDROID.md','REFERENCES.md','RELEASE_NOTES.md','PRODUCT_REQUIREMENTS.md','Start Soffit Flow.cmd','.gitignore')) {
    Copy-Item -LiteralPath (Join-Path $projectRoot $file) -Destination $stagePath
}
Copy-Item -LiteralPath (Join-Path $projectRoot 'artifacts\Kodee-Android.apk') -Destination (Join-Path $stagePath 'Kodee-Android.apk')
$sourceItems = @(Get-ChildItem -LiteralPath $stagePath -Force | Select-Object -ExpandProperty FullName)
Compress-Archive -LiteralPath $sourceItems -DestinationPath $archivePath -Force
Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [System.IO.Compression.ZipFile]::OpenRead($archivePath)
try {
    $entries = @($archive.Entries.FullName | ForEach-Object { $_.Replace('\','/') })
    foreach ($required in @('public/index.html','server.mjs','Kodee-Android.apk','android/app/src/main/java/com/kodee/lights/MainActivity.java')) {
        if ($entries -notcontains $required) { throw ('Missing package file: ' + $required) }
    }
    if ($entries | Where-Object { $_ -match '(^|/)(data|\.android-tools|build)/|\.env$|config\.json$|\.keystore$|\.jks$' }) { throw 'Runtime data or private build files must not be packaged.' }
    Write-Output ('Packaged ' + $entries.Count + ' entries: ' + $archivePath)
} finally { $archive.Dispose() }
Get-Item -LiteralPath $archivePath | Select-Object FullName, Length
