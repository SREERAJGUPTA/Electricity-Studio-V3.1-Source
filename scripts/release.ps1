param([switch]$Source)
$ErrorActionPreference='Stop'
if($Source){
 $filename='Electricity-Studio-V3-Source.zip'
 $items=@('index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','src','public','art','scripts','tests','samples','docs','README.md','.gitignore','V2-original.zip','checkpoints')
}else{
 $filename='Electricity-Studio-V3-Pages.zip'
 $items=@('dist/*')
}
Compress-Archive -Path $items -DestinationPath $filename -Force -CompressionLevel Optimal
$archive=[System.IO.Compression.ZipFile]::OpenRead((Resolve-Path $filename))
try{
 if(!$archive.GetEntry('index.html')){throw 'Missing root entry'}
 if($Source -and !$archive.GetEntry('src/main.ts')){throw 'Missing source entry'}
 Write-Output "$filename $($archive.Entries.Count) entries"
}finally{$archive.Dispose()}
Get-FileHash -Algorithm SHA256 $filename | Format-List
