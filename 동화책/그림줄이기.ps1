param($src, $dst)
Add-Type -AssemblyName System.Drawing
$i = [System.Drawing.Image]::FromFile($src)
$b = New-Object System.Drawing.Bitmap 1024, 1024
$g = [System.Drawing.Graphics]::FromImage($b)
$g.InterpolationMode = 'HighQualityBicubic'
$g.DrawImage($i, 0, 0, 1024, 1024)
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | ? MimeType -eq 'image/jpeg'
$p = New-Object System.Drawing.Imaging.EncoderParameters 1
$p.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), 85L
New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
$b.Save($dst, $enc, $p); $g.Dispose(); $b.Dispose(); $i.Dispose()
