# baixa pro cache (opcoes-icones/<hash>.jpg) as imagens do pinterest listadas em dados.json que ainda não estão lá
$raiz = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
Set-Location $raiz
New-Item -ItemType Directory -Force opcoes-icones | Out-Null
$d = Get-Content ferramentas\opcoes\dados.json -Raw | ConvertFrom-Json
$n = 0
foreach ($p in $d.PSObject.Properties) {
  foreach ($h in $p.Value) {
    $f = "opcoes-icones\$h.jpg"
    if (Test-Path $f) { continue }
    $u = "https://i.pinimg.com/474x/$($h.Substring(0,2))/$($h.Substring(2,2))/$($h.Substring(4,2))/$h.jpg"
    try { Invoke-WebRequest -Uri $u -OutFile $f -UserAgent 'Mozilla/5.0' -TimeoutSec 20; $n++ } catch { "falhou: $h" }
  }
}
"$n baixadas"
