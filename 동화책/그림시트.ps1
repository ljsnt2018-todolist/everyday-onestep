param($dir, $dst)
Add-Type -AssemblyName System.Drawing
$s = 340; $b = New-Object System.Drawing.Bitmap ($s*3), ($s*3); $g = [System.Drawing.Graphics]::FromImage($b)
$f = New-Object System.Drawing.Font 'Arial', 28, ([System.Drawing.FontStyle]::Bold)
for ($p = 1; $p -le 9; $p++) { $x = (($p-1) % 3) * $s; $y = [math]::Floor(($p-1) / 3) * $s
  $i = [System.Drawing.Image]::FromFile("$dir/$p.jpg"); $g.DrawImage($i, $x, $y, $s, $s); $i.Dispose()
  $g.FillRectangle([System.Drawing.Brushes]::White, $x+4, $y+4, 40, 40); $g.DrawString("$p", $f, [System.Drawing.Brushes]::Black, $x+8, $y+6) }
$b.Save($dst, [System.Drawing.Imaging.ImageFormat]::Jpeg); $g.Dispose(); $b.Dispose()
