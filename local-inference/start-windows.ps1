$ErrorActionPreference = "Stop"

# Keep the original Hugging Face model/config path separate from AirLLM's split-shard directory.
$modelPath = Read-Host "Qwen checkpoint path or Hugging Face ID [Qwen/Qwen3.8-27B]"
$env:QWEN_MODEL_PATH = if ([string]::IsNullOrWhiteSpace($modelPath)) { "Qwen/Qwen3.8-27B" } else { $modelPath.Trim() }

$shardsPath = Read-Host "Existing AirLLM 4-bit shard directory (leave blank to create/use the default cache)"
$env:QWEN_SHARDS_PATH = $shardsPath.Trim()

# Enter the same bearer secret that will be stored in Vercel Preview as QWEN_API_KEY.
if ([string]::IsNullOrWhiteSpace($env:QWEN_API_KEY)) {
  $secureKey = Read-Host "Enter a strong bearer secret for this local API" -AsSecureString
  $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureKey)
  try {
    $env:QWEN_API_KEY = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer)
  } finally {
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer)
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
