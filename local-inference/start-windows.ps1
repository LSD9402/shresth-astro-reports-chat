$ErrorActionPreference = "Stop"
# Set these paths to the checkpoint and optional pre-split AirLLM shards.
$env:QWEN_MODEL_PATH = "Qwen/Qwen3.8-27B"
$env:QWEN_SHARDS_PATH = ""
$env:QWEN_MODEL_ID = "shresth-qwen38-27b-q4km"
$env:QWEN_API_KEY = "REPLACE_WITH_A_LONG_RANDOM_SECRET"
$env:QWEN_DEVICE = "cuda:0"
$env:QWEN_COMPRESSION = "4bit"
$env:QWEN_MAX_SEQ_LEN = "16384"
$env:QWEN_MAX_OUTPUT_TOKENS = "6500"
$env:QWEN_CLEAN_MEMORY_PER_LAYER = "true"

if ($env:QWEN_API_KEY -eq "REPLACE_WITH_A_LONG_RANDOM_SECRET") {
  throw "Set QWEN_API_KEY to a unique secret before starting the server."
}
python -m uvicorn server:app --app-dir "$PSScriptRoot" --host 127.0.0.1 --port 8000
