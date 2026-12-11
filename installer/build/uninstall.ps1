# DRPP uninstaller — clean, quiet, and it removes every trace of the app.
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing

$ErrorActionPreference = "SilentlyContinue"
$installDir = $PSScriptRoot
$accent = [System.Drawing.Color]::FromArgb(255, 158, 199)
$bg = [System.Drawing.Color]::FromArgb(24, 19, 29)
$text = [System.Drawing.Color]::FromArgb(244, 239, 247)
$muted = [System.Drawing.Color]::FromArgb(167, 159, 176)

function New-RoundedRegion([System.Drawing.Size]$size, [int]$radius) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $radius * 2
  $path.AddArc(0, 0, $d, $d, 180, 90)
  $path.AddArc($size.Width - $d, 0, $d, $d, 270, 90)
  $path.AddArc($size.Width - $d, $size.Height - $d, $d, $d, 0, 90)
  $path.AddArc(0, $size.Height - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return New-Object System.Drawing.Region($path)
}

$form = New-Object System.Windows.Forms.Form
$form.FormBorderStyle = "None"
$form.Size = New-Object System.Drawing.Size(440, 250)
$form.StartPosition = "CenterScreen"
$form.BackColor = $bg
$form.TopMost = $true
$form.ShowInTaskbar = $true
$form.Text = "DRPP"
$form.Region = New-RoundedRegion $form.Size 18

$iconPath = Join-Path $installDir "resources\app.asar.unpacked\logo.png"
$logo = New-Object System.Windows.Forms.PictureBox
$logo.Size = New-Object System.Drawing.Size(56, 56)
$logo.Location = New-Object System.Drawing.Point(28, 26)
$logo.SizeMode = "Zoom"
$logo.BackColor = "Transparent"
$form.Controls.Add($logo)

$title = New-Object System.Windows.Forms.Label
$title.Text = "Удалить DRPP?"
$title.ForeColor = $text
$title.Font = New-Object System.Drawing.Font("Segoe UI", 15, [System.Drawing.FontStyle]::Bold)
$title.AutoSize = $true
$title.Location = New-Object System.Drawing.Point(100, 28)
$form.Controls.Add($title)

$sub = New-Object System.Windows.Forms.Label
$sub.Text = "Приложение, ярлыки и записи в системе будут удалены."
$sub.ForeColor = $muted
$sub.Font = New-Object System.Drawing.Font("Segoe UI", 9)
$sub.AutoSize = $false
$sub.Size = New-Object System.Drawing.Size(310, 40)
$sub.Location = New-Object System.Drawing.Point(100, 60)
$form.Controls.Add($sub)

$path = New-Object System.Windows.Forms.Label
$path.Text = $installDir
$path.ForeColor = [System.Drawing.Color]::FromArgb(255, 194, 220)
$path.Font = New-Object System.Drawing.Font("Consolas", 8)
$path.AutoSize = $false
$path.Size = New-Object System.Drawing.Size(380, 18)
$path.Location = New-Object System.Drawing.Point(30, 112)
$form.Controls.Add($path)

$remove = New-Object System.Windows.Forms.Button
$remove.Text = "Удалить"
$remove.Size = New-Object System.Drawing.Size(180, 40)
$remove.Location = New-Object System.Drawing.Point(30, 176)
$remove.FlatStyle = "Flat"
$remove.FlatAppearance.BorderSize = 0
$remove.BackColor = $accent
$remove.ForeColor = [System.Drawing.Color]::FromArgb(59, 31, 44)
$remove.Font = New-Object System.Drawing.Font("Segoe UI", 10, [System.Drawing.FontStyle]::Bold)
$remove.Cursor = [System.Windows.Forms.Cursors]::Hand
$form.Controls.Add($remove)

$cancel = New-Object System.Windows.Forms.Button
$cancel.Text = "Отмена"
$cancel.Size = New-Object System.Drawing.Size(120, 40)
$cancel.Location = New-Object System.Drawing.Point(224, 176)
$cancel.FlatStyle = "Flat"
$cancel.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(60, 50, 70)
$cancel.BackColor = $bg
$cancel.ForeColor = $text
$cancel.Font = New-Object System.Drawing.Font("Segoe UI", 10)
$cancel.Cursor = [System.Windows.Forms.Cursors]::Hand
$form.Controls.Add($cancel)

$cancel.Add_Click({ $form.Close() })
$remove.Add_Click({ $form.DialogResult = [System.Windows.Forms.DialogResult]::OK; $form.Close() })

# drag the frameless window
$script:dragging = $false
$form.Add_MouseDown({ $script:dragging = $true; $script:startPoint = $_.Location })
$form.Add_MouseMove({
  if ($script:dragging) {
    $screenPoint = $form.PointToScreen($_.Location)
    $form.Location = New-Object System.Drawing.Point(
      ($screenPoint.X - $script:startPoint.X),
      ($screenPoint.Y - $script:startPoint.Y)
    )
  }
})
$form.Add_MouseUp({ $script:dragging = $false })

$result = $form.ShowDialog()
if ($result -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }

Get-Process DRPP -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep -Milliseconds 400

# shortcuts
$desktop = [Environment]::GetFolderPath("Desktop")
Remove-Item (Join-Path $desktop "DRPP.lnk") -Force
$startMenu = Join-Path $env:APPDATA "Microsoft\Windows\Start Menu\Programs"
Remove-Item (Join-Path $startMenu "DRPP.lnk") -Force
Remove-Item (Join-Path $startMenu "Удалить DRPP.lnk") -Force

# registry
Remove-Item "HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\DRPP" -Recurse -Force
Remove-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -Name "DRPP"

# files — the script lives inside the folder, so hop to temp first
$temp = Join-Path $env:TEMP ("drpp-gone-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $temp -Force | Out-Null
Move-Item $MyInvocation.MyCommand.Path (Join-Path $temp "uninstall.ps1") -Force
Remove-Item $installDir -Recurse -Force
Remove-Item $temp -Recurse -Force

[System.Windows.Forms.MessageBox]::Show(
  "DRPP удалён. Все файлы, ярлыки и записи в реестре очищены.",
  "DRPP",
  [System.Windows.Forms.MessageBoxButtons]::OK,
  [System.Windows.Forms.MessageBoxIcon]::Information
) | Out-Null
