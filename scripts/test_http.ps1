# Start static server as background job
$job = Start-Job -ScriptBlock { & "C:\Users\Pedro Barroca\Documents\Longitude Sea Guide\scripts\serve.ps1" }
Start-Sleep -Seconds 1

$results = @()
$urls = @('http://localhost:8000/images/arrabida/biblioteca.jpg','http://localhost:8000/images/arrabida/comenda.jpg','http://localhost:8000/images/arrabida/forte.JPG')
$client = New-Object System.Net.Http.HttpClient
foreach ($u in $urls) {
    try {
        $req = New-Object System.Net.Http.HttpRequestMessage 'HEAD', $u
        $res = $client.SendAsync($req).GetAwaiter().GetResult()
        $results += "URL: $u"
        $results += "Status: $([int]$res.StatusCode)"
        $ct = $res.Content.Headers.ContentType
        $results += "Content-Type: " + ($ct -ne $null ? $ct.ToString() : '<none>')
    } catch {
        $results += "URL: $u"
        $results += "Request failed: " + $_.Exception.Message
    }
}

$results += ""
$results += "Static arrabida.html content (searching for image src strings):"
try {
    $html = $client.GetStringAsync('http://localhost:8000/arrabida.html').GetAwaiter().GetResult()
    $rx = [regex]::Matches($html, 'images/arrabida/(biblioteca|comenda|forte)', 'IgnoreCase')
    if ($rx.Count -eq 0) {
        $results += 'No static matches in HTML.'
    } else {
        foreach ($m in $rx) { $results += $m.Value }
    }
} catch {
    $results += 'Failed to fetch arrabida.html: ' + $_.Exception.Message
}

# Stop and remove job
if ($job -ne $null) {
    Stop-Job -Job $job -Force -ErrorAction SilentlyContinue
    Remove-Job -Job $job -Force -ErrorAction SilentlyContinue
}

# Write results to file
$results | Out-File -FilePath (Join-Path (Get-Location) 'scripts\http_results.txt') -Encoding utf8
Write-Output 'Done'