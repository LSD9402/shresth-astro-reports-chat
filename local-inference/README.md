# Qwen 3.8-27B on Google Colab

This directory contains the OpenAI-compatible AirLLM inference API used by the Shresth Astro Vercel backend. **Run it in Google Colab, not on a Windows/local PC.** The supported one-run startup is the notebook at colab/Shresth_Qwen_Colab_Runtime.ipynb.

## Runtime

- Platform: Google Colab GPU runtime.
- Model: Qwen/Qwen3.8-27B.
- Runtime: AirLLM 4.0.1, 4-bit layer-wise inference.
- API: FastAPI/Uvicorn, OpenAI-compatible /v1/models and /v1/chat/completions.
- Network: named Cloudflare Tunnel with an Access Service Auth policy.
- Vercel: frontend and thin API only; no hosted inference provider.

The notebook checks that Colab has a CUDA GPU, installs the Python dependencies without explicitly replacing Colab's CUDA PyTorch build, launches this server, launches the Cloudflare Tunnel, waits for model readiness, and performs a real public-endpoint inference check.

## Existing shard directory

The previous Colab experiment used:

    /content/airllm_qwen38_27b_4bit_shards

The notebook uses that path by default. Colab's /content storage is ephemeral across runtime resets. To persist shards across sessions, mount Google Drive in the notebook and set QWEN_SHARDS_PATH to a Drive folder; expect slower model-layer reads from Drive. The original Hugging Face checkpoint and the AirLLM shard directory are distinct: set QWEN_MODEL_PATH to the checkpoint/model ID, not to the shard directory.

## API contract

- GET /health: runtime diagnostics after the model has loaded.
- GET /v1/models: requires bearer authentication and returns shresth-qwen38-27b-q4km.
- POST /v1/chat/completions: requires bearer authentication, runs one serialized short chat request, and returns an OpenAI-compatible completion.
- POST /v1/jobs: requires bearer authentication, queues a long report generation and returns HTTP 202 plus a random job ID.
- GET /v1/jobs/{job_id}: requires bearer authentication and returns queued/running/completed/failed status. Completed jobs include the result and the chart fingerprint metadata; jobs expire after two hours or when Colab restarts.

Report generation uses an in-memory queue so the website does not hold one long HTTP request open across Cloudflare's default 125-second proxy read timeout. Vercel creates a job, and the browser polls a short Vercel status route. The job queue is process-local, not durable: if Colab restarts, outstanding jobs are lost and the user must start again.

The server binds to 127.0.0.1:8000 inside Colab. Only Cloudflare Tunnel should publish it. Do not expose the port directly or use a public unauthenticated endpoint.

## Colab session lifecycle

Colab is not a permanent server host. If the runtime disconnects, both the model process and tunnel stop. Run the notebook again to reconnect. The Vercel application reports Qwen unavailable rather than substituting canned AI output when the endpoint is offline.
