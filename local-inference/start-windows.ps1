$ErrorActionPreference = "Stop"

# Keep the original Hugging Face model/config path separate from AirLLM's split-shard directory.
$modelPath = Read-Host "Qwen checkpoint path or Hugging Face ID [Qwen/Qwen3.8-27B]"
$env:QWEN_MODEL_PATH = if ([string]::IsNullOrWhiteSpace($modelPath)) { "Qwen/Qwen3.8-27B" } else { $modelPath.Trim() }

$shardsPath = Read-Host "Existing AirLLM 4-bit shard directory (leave blank to create/use the default cache)"
$env:QWEN_SHARDS_PATH = $shardsPath.Trim()

# Generate a local bearer secret once, persist it in an ignored local file, and reuse it.
# Copy the displayed secret to Vercel Preview's encrypted QWEN_API_KEY setting.
$secretFile = Join-Path $PSScriptRoot ".env.local"
if ([string]::IsNullOrWhiteSpace($env:QWEN_API_KEY)) {
  if (Test-Path $secretFile) {
    $env:QWEN_API_KEY = (Get-Content -Raw $secretFile).Trim()
  } else {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    $env:QWEN_API_KEY = [Convert]::ToBase64String($bytes)
    [System.IO.File]::WriteAllText($secretFile, $env:QWEN_API_KEY)
    Write-Host "New bearer secret created. Copy it to Vercel Preview as QWEN_API_KEY:" -ForegroundColor Yellow
    Write-Host $env:QWEN_API_KEY -ForegroundColor Yellow
    Write-Host "The secret is also saved in local-inference\.env.local (ignored by Git)." -ForegroundColor DarkGray
  }
}
if ([string]::IsNullOrWhiteSpace($env:QWEN_API_KEY)) {
  throw "A bearer secret is required."
}

$env:QWEN_MODEL_ID = "shresth-qwen38-27b-q4km"
$env:QWEN_DEVICE = "cuda:0"
$env:QWEN_COMPRESSION = "4bit"
$env:QWEN_MAX_SEQ_LEN = "16384"
$env:QWEN_MAX_OUTPUT_TOKENS = "6500"
$env:QWEN_CLEAN_MEMORY_PER_LAYER = "true"

python -m uvicorn server:app --app-dir "$PSScriptRoot" --host 127.0.0.1 --port 8000
