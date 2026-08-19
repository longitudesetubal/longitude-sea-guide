function Get-MimeType($path) {
    switch ([IO.Path]::GetExtension($path).ToLower()) {
        '.html' { 'text/html; charset=utf-8' }
        '.htm' { 'text/html; charset=utf-8' }
        '.jpg' { 'image/jpeg' }
        '.jpeg' { 'image/jpeg' }
        '.png' { 'image/png' }
        '.gif' { 'image/gif' }
        '.css' { 'text/css' }
        '.js' { 'application/javascript' }
        default { 'application/octet-stream' }
    }
}

$listener = New-Object System.Net.HttpListener
$prefix = "http://localhost:8000/"
$listener.Prefixes.Add($prefix)
Write-Output "Starting PS static server at $prefix"
$listener.Start()
try {
    while ($listener.IsListening) {
        $context = $listener.GetContext()
        $request = $context.Request
        $response = $context.Response

        $rawPath = $request.Url.AbsolutePath.TrimStart('/')
        if ([string]::IsNullOrEmpty($rawPath)) { $rawPath = 'index.html' }
        $localPath = Join-Path (Get-Location) $rawPath

        if (Test-Path $localPath) {
            if ($request.HttpMethod -eq 'HEAD') {
                $response.StatusCode = 200
                $response.ContentType = Get-MimeType $localPath
                $response.Close()
            } else {
                try {
                    $bytes = [System.IO.File]::ReadAllBytes($localPath)
                    $response.ContentType = Get-MimeType $localPath
                    $response.ContentLength64 = $bytes.Length
                    $response.StatusCode = 200
                    $response.OutputStream.Write($bytes, 0, $bytes.Length)
                    $response.Close()
                } catch {
                    $response.StatusCode = 500
                    $msg = "Internal Server Error"
                    $buf = [System.Text.Encoding]::UTF8.GetBytes($msg)
                    $response.OutputStream.Write($buf,0,$buf.Length)
                    $response.Close()
                }
            }
        } else {
            $response.StatusCode = 404
            $msg = "Not found"
            $buf = [System.Text.Encoding]::UTF8.GetBytes($msg)
            $response.ContentType = 'text/plain'
            $response.OutputStream.Write($buf,0,$buf.Length)
            $response.Close()
        }
    }
} finally {
    $listener.Stop()
    $listener.Close()
}
