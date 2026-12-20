# Qwen GPU inference setup

This app now uses a self-hosted, OpenAI-compatible Qwen API. It does not use FreeLLMAPI or Vercel AI Gateway for inference.

## Target model

Model repository:

`DavidAU/Qwen3.8-27B-TURBO-Fable-Cold-Fusion-735-882-Heretic-Uncensored-NEO-CODER-MAX-MTP-GGUF`

The repository provides MTP and regular GGUF quantisations. Its MTP Q4_K_M file is about 18.5 GB; the MTP Q8_0 file is about 30.2 GB. A 96 GB GPU should have enough VRAM for these model weights, but context/KV cache, runtime buffers, other GPU processes, and GPU compute capability also matter. Start with a 32K context and measure actual VRAM use before increasing it.

Model source and supported llama.cpp usage:
https://huggingface.co/DavidAU/Qwen3.8-27B-TURBO-Fable-Cold-Fusion-735-882-Heretic-Uncensored-NEO-CODER-MAX-MTP-GGUF

## Run on a persistent GPU host

Use a GPU machine that you own or a provider that permits persistent inference services. Install a CUDA-enabled, current build of llama.cpp. Download one model file. Example for MTP Q4_K_M:

```bash
hf download DavidAU/Qwen3.8-27B-TURBO-Fable-Cold-Fusion-735-882-Heretic-Uncensored-NEO-CODER-MAX-MTP-GGUF \
  Qwen3.8-27B-TurboFCFusion-735-882-Here-Uncen-NEO-CODER-MAX-MTP-Q4_K_M.gguf \
  --local-dir ./models/qwen38
```

Start the OpenAI-compatible server. Keep it bound to loopback; Cloudflare Tunnel will carry inbound traffic to this local listener.

```bash
export QWEN_API_KEY='use-a-long-random-secret'
llama-server \
  -m ./models/qwen38/Qwen3.8-27B-TurboFCFusion-735-882-Here-Uncen-NEO-CODER-MAX-MTP-Q4_K_M.gguf \
  --host 127.0.0.1 \
  --port 8080 \
  --n-gpu-layers 99 \
  --ctx-size 32768 \
  --flash-attn \
  --jinja \
  --api-key "$QWEN_API_KEY"
```

Check the GPU with `nvidia-smi` and the API with:

```bash
curl http://127.0.0.1:8080/v1/models \
  -H "Authorization: Bearer $QWEN_API_KEY"
```

The model repository also has a Q8_0 MTP file. Test that quantisation only after the Q4/Q6 profile works. An MTP-labelled weight file does not, by itself, prove that speculative MTP decoding is active in the installed llama.cpp build. Confirm that the selected runtime supports the model's MTP path.

## Publish the private endpoint with Cloudflare CLI

This section is for a persistent GPU machine that you control. It is not for a Colab managed runtime.

1. Install `cloudflared` on the GPU host and authenticate the CLI:

```bash
cloudflared tunnel login
cloudflared tunnel create shresth-qwen
cloudflared tunnel route dns shresth-qwen llm.example.com
```

2. Create `~/.cloudflared/config.yml` using the tunnel ID and credentials-file path printed by the CLI:

```yaml
tunnel: YOUR_TUNNEL_UUID
credentials-file: /home/USER/.cloudflared/YOUR_TUNNEL_UUID.json
ingress:
  - hostname: llm.example.com
    service: http://127.0.0.1:8080
  - service: http_status:404
```

3. Create a Cloudflare Zero Trust Access application for `llm.example.com`. Use a service-auth policy and create a service token for the Vercel backend. Do not allow anonymous access.

4. Run the tunnel:

```bash
cloudflared tunnel run shresth-qwen
```

5. Add these values to the Vercel project's encrypted environment variables for every environment that needs AI access:

- `QWEN_API_BASE_URL=https://llm.example.com/v1`
- `QWEN_API_KEY`: the same long random key used by `llama-server --api-key`
- `QWEN_MODEL`: the model ID expected by the inference server (the default in `.env.example` is the selected model repository and Q4_K_M variant)
- `QWEN_CF_ACCESS_CLIENT_ID`: Cloudflare Access service-token client ID
- `QWEN_CF_ACCESS_CLIENT_SECRET`: Cloudflare Access service-token client secret

The Vercel function sends the model API bearer key and Cloudflare Access service-token headers. Do not put any of these credentials in browser JavaScript, public HTML, GitHub, or chat messages.

## Google Colab MCP: allowed development use

Google's official Colab MCP endpoint is `https://colaboratory.googleapis.com/mcp`. It can create/manage Colab runtimes and execute notebook code after MCP and Google authentication are enabled.

Use it for interactive development: confirm GPU visibility, download and load the model, benchmark quantisations, test prompts, and record memory/throughput. Do not expose that notebook as the public inference origin for the Shresth Astro website. Google's Colab policy prohibits general web-service hosting and remote-proxy use on managed runtimes. A Cloudflare tunnel does not change those runtime terms.

For always-on inference, use a persistent GPU VM, an approved dedicated GPU endpoint, GCP Marketplace/Colab Enterprise where the service terms permit the workload, or a local GPU server you control.

## App environment reference

`.env.example` lists all supported variables. The server requires `QWEN_API_BASE_URL`; the API key is optional only when the origin is otherwise protected. The model ID can be overridden with `QWEN_CHAT_MODEL` and `QWEN_REPORT_MODEL`.

The app's `GET /api/llm-status` endpoint checks the model server's `/v1/models` endpoint. A successful model-list request does not prove that full generation works. Test both `POST /api/chat` and `POST /api/report` after setup.

## Operational notes

- Keep the model process under a supervisor such as systemd or the GPU provider's process manager.
- Keep the model and Vercel clocks/health monitoring independent. Colab session expiry is not an acceptable uptime strategy.
- Add GPU host monitoring, request limits, queueing, abuse protection, and a monthly compute budget before public launch.
- The current Vercel API routes have a 60-second max duration. Measure worst-case response time at the target context length. Long-running model output may require a dedicated API gateway or an asynchronous job workflow.
