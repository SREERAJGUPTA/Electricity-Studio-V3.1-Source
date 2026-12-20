param([switch]$Source)
$ErrorActionPreference='Stop'
if ($Source) {
 $target='Electricity-Studio-V3.1-Source.zip'
 $paths=@('index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','src','public','art','scripts','tests','samples','docs','README.md','.gitignore','V2-original.zip','checkpoints')
} else {
 $target='Electricity-Studio-V3.1-Pages.zip'
 $paths=@('dist')
}
$zip=[IO.Compression.ZipFile]::Open((Join-Path (Get-Location) $target),[IO.Compression.ZipArchiveMode]::Create)
try{
 $root=(Resolve-Path $(if ($Source) {'.'}else{'dist'})).Path
 foreach($path in $paths){
  foreach($file in Get-ChildItem -LiteralPath $path -File -Recurse -Force){
    if($file.Name -in @('failure.png','recheck.json')){continue}
    $name=[IO.Path]::GetRelativePath($root,$file.FullName).Replace('\','/')
    [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$file.FullName,$name,[IO.Compression.CompressionLevel]::Optimal)
  }
 }
} finally {$zip.Dispose()}
$archive=[IO.Compression.ZipFile]::OpenRead((Resolve-Path $target))
try{
 if(!$archive.GetEntry('index.html')){throw 'Missing root entry'}
 if($Source -and !$archive.GetEntry('src/main.ts')){throw 'Missing source'}
 Write-Output "$target · $($archive.Entries.Count) entries"
}finally{$archive.Dispose()}
Get-FileHash -Algorithm SHA256 $target | Format-List
