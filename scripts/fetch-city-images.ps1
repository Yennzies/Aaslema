# Downloads one free-licensed photo per governorate from Wikimedia Commons
# into public/images/cities/<id>-2.jpg and writes attribution data to
# scripts/image-credits.json for CREDITS.md generation.

$ErrorActionPreference = 'Stop'
$outDir = Join-Path $PSScriptRoot '..\public\images\cities'
$ua = 'AaslemaTravelGuide/1.0 (nomadshostel.tunisie@gmail.com)'

# Curated landmark search terms per governorate
$searches = [ordered]@{
  'tunis'       = 'Sidi Bou Said Tunisia blue white'
  'ariana'      = 'Ariana Tunisia city'
  'ben-arous'   = 'Boukornine mountain Tunisia'
  'manouba'     = 'Manouba Tunisia palace'
  'nabeul'      = 'Nabeul pottery Tunisia'
  'zaghouan'    = 'Zaghouan water temple Tunisia'
  'bizerte'     = 'Bizerte old port Tunisia'
  'beja'        = 'Dougga theatre Tunisia'
  'jendouba'    = 'Bulla Regia Tunisia'
  'siliana'     = 'Makthar Tunisia ruins'
  'kef'         = 'El Kef kasbah Tunisia'
  'sousse'      = 'Sousse medina Tunisia'
  'monastir'    = 'Ribat of Monastir'
  'mahdia'      = 'Mahdia Tunisia coast'
  'sfax'        = 'Sfax medina walls'
  'kairouan'    = 'Great Mosque of Kairouan'
  'kasserine'   = 'Sbeitla Sufetula temples'
  'sidi-bouzid' = 'Sidi Bouzid Tunisia'
  'gabes'       = 'Gabes oasis Tunisia'
  'medenine'    = 'Ksar Medenine Tunisia'
  'tataouine'   = 'Ksar Ouled Soltane'
  'gafsa'       = 'Gafsa oasis Tunisia'
  'tozeur'      = 'Tozeur Tunisia palm'
  'kebili'      = 'Douz Tunisia desert dunes'
}

$badName = 'map|flag|coat|logo|blason|plan|banner|montage|collage|stamp|banknote'
$credits = @()

foreach ($city in $searches.Keys) {
  $term = $searches[$city]
  $dest = Join-Path $outDir "$city-2.jpg"
  $api = 'https://commons.wikimedia.org/w/api.php?action=query&generator=search' +
    '&gsrsearch=' + [uri]::EscapeDataString($term) +
    '&gsrnamespace=6&gsrlimit=10&prop=imageinfo' +
    '&iiprop=url%7Cmime%7Csize%7Cextmetadata&iiurlwidth=1600&format=json'

  try {
    $resp = Invoke-RestMethod -Uri $api -Headers @{ 'User-Agent' = $ua }
  } catch {
    Write-Output "FAIL(api) $city : $($_.Exception.Message)"
    continue
  }

  if (-not $resp.query) { Write-Output "FAIL(empty) $city"; continue }

  # Order results by search relevance (index property)
  $pages = $resp.query.pages.PSObject.Properties.Value | Sort-Object index
  $picked = $null
  foreach ($p in $pages) {
    $info = $p.imageinfo[0]
    if ($null -eq $info) { continue }
    if ($info.mime -ne 'image/jpeg') { continue }
    if ($p.title -match $badName) { continue }
    if ($info.width -lt 1000) { continue }
    if ($info.height -gt ($info.width * 1.1)) { continue } # prefer landscape-ish
    $picked = $p
    break
  }
  if ($null -eq $picked) { Write-Output "FAIL(nopick) $city"; continue }

  $info = $picked.imageinfo[0]
  $url = if ($info.thumburl) { $info.thumburl } else { $info.url }
  try {
    Invoke-WebRequest -Uri $url -OutFile $dest -Headers @{ 'User-Agent' = $ua }
  } catch {
    Write-Output "FAIL(download) $city : $($_.Exception.Message)"
    continue
  }

  $meta = $info.extmetadata
  $artist = if ($meta.Artist.value) { $meta.Artist.value -replace '<[^>]+>', '' } else { 'Unknown' }
  $license = if ($meta.LicenseShortName.value) { $meta.LicenseShortName.value } else { 'See file page' }
  $credits += [pscustomobject]@{
    city    = $city
    file    = "$city-2.jpg"
    title   = $picked.title
    artist  = $artist.Trim()
    license = $license
    source  = $info.descriptionurl
  }
  $kb = [math]::Round((Get-Item $dest).Length / 1KB)
  Write-Output ("OK {0} <- {1} ({2} KB, {3})" -f $city, $picked.title, $kb, $license)
}

$credits | ConvertTo-Json -Depth 3 | Out-File (Join-Path $PSScriptRoot 'image-credits.json') -Encoding utf8
Write-Output "Done. $($credits.Count)/24 downloaded."
