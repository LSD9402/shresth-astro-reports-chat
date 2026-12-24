# Local Qwen 3.8-27B inference service

This service adapts the user's local AirLLM 4.0.1 / Qwen 3.8-27B model to the OpenAI-compatible API already consumed by the Shresth Astro Vercel backend. It does not call a hosted inference provider.

## Requirements

- NVIDIA GPU with a working CUDA-compatible PyTorch installation.
- The Qwen 3.8-27B checkpoint and enough local disk for the model/shards.
- Python 3.10+ (use the version supported by the installed PyTorch/AirLLM wheel).
- AirLLM 4.0.1 and Transformers 5.8+ for the Qwen3.8 architecture.

Install a CUDA-matched PyTorch build first. Then install the service dependencies:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r local-inference\requirements.txt
```

The launcher defaults to the Hugging Face model ID `Qwen/Qwen3.8-27B`, 4-bit AirLLM compression, a 16,384-token context ceiling and a 6,500-token output ceiling. On start, it prompts for an alternate checkpoint path and an optional existing split-shard directory. It generates a strong bearer secret once, saves it to the Git-ignored `local-inference/.env.local`, and displays it once so you can copy it into Vercel Preview's encrypted `QWEN_API_KEY` setting. Do not point `QWEN_MODEL_PATH` at a shard directory unless it also contains the model configuration/tokenizer files expected by Transformers.

## Start and test locally

Run the launcher; copy the generated bearer secret into Vercel Preview's encrypted `QWEN_API_KEY` setting:

```powershell
.\local-inference\start-windows.ps1
```

The server binds only to `127.0.0.1:8000`. In another terminal:

```powershell
$env:QWEN_API_BASE_URL = "http://127.0.0.1:8000/v1"
$env:QWEN_API_KEY = "THE_SAME_SECRET_AS_THE_SERVER"
$env:QWEN_MODEL = "shresth-qwen38-27b-q4km"
npm run qwen:smoke
```

The smoke test checks `/v1/models`, a live chat completion and the complete report-generation contract. It must pass before the tunnel is configured.

## Remote connection

Publish only this loopback service through the named Cloudflare Tunnel configuration in `deploy/cloudflared/config.yml.example`. Protect the hostname with a Cloudflare Access **Service Auth** policy. Keep the same bearer secret in the local server and Vercel Preview's `QWEN_API_KEY`; set the Cloudflare service-token ID and secret in Vercel Preview as well. Do not expose port 8000 directly or use a Quick Tunnel.

Vercel Preview variables:

- `QWEN_API_BASE_URL=https://qwen.<YOUR_DOMAIN>/v1`
- `QWEN_API_KEY=<same bearer secret as local server>`
- `QWEN_MODEL=shresth-qwen38-27b-q4km`
- `QWEN_CF_ACCESS_CLIENT_ID=<Cloudflare service token ID>`
- `QWEN_CF_ACCESS_CLIENT_SECRET=<Cloudflare service token secret>`

Then redeploy staging and require `/api/llm-status` to return ready before enabling AI features.

## Operational constraints

AirLLM streams model layers from disk and serializes requests through one inference lock. This first server is intentionally single-request-at-a-time; it does not pretend to support concurrent GPU requests. Benchmark VRAM, RAM, disk throughput, first-token latency, tokens/second and the largest report prompt on the actual machine. Reduce context/output ceilings if the GPU cannot sustain the configured limits. Never store secrets in Git or send them in chat.
