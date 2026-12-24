# Qwen 3.8-27B on Google Colab GPU

## Correct deployment architecture

The model runs in **Google Colab**, using the Colab-assigned NVIDIA GPU. It does not run on the user's Windows PC and is not hosted by Vercel.

    Browser
      -> Vercel frontend + API
      -> HTTPS + Cloudflare Access Service Auth
      -> named Cloudflare Tunnel
      -> Google Colab runtime (127.0.0.1:8000)
      -> AirLLM 4.0.1
      -> Qwen/Qwen3.8-27B

Vercel is only the application/API layer. Colab hosts the inference process. The selected architecture has no paid inference API or hosted model gateway.

## One-time Cloudflare setup

Use a **remotely managed named tunnel** for Production. A temporary Quick Tunnel is supported for short-lived Preview testing only.

1. For Production, in Cloudflare Zero Trust open Networks → Tunnels and create a named tunnel, for example shresth-qwen-colab.
2. Add a public hostname, for example qwen.<YOUR_DOMAIN>, and route it to http://localhost:8000. Keep the tunnel's ingress restricted to this hostname.
3. Open Access → Applications and add a Self-hosted application for qwen.<YOUR_DOMAIN>.
4. Create a Cloudflare Service Token. Add an application policy with action Service Auth and an Include rule for that service token. Do not use an interactive user login policy for the Vercel-to-Colab machine request.
5. Copy the tunnel token, service-token Client ID and service-token Client Secret. Treat all three as secrets. Do not commit them or paste them into source files or chat.

Official Cloudflare guidance:
- https://developers.cloudflare.com/tunnel/get-started/
- https://developers.cloudflare.com/tunnel/reference/tunnel-tokens/
- https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/
- https://developers.cloudflare.com/cloudflare-one/access-controls/authenticate-agents/

## Start model and tunnel together

Open colab/Shresth_Qwen_Colab_Runtime.ipynb in Google Colab and select a GPU runtime.

The notebook performs the startup sequence in one run:
1. Verifies Colab and CUDA GPU availability.
2. Clones the working application branch and installs AirLLM 4.0.1, Transformers 5.8+, FastAPI and Uvicorn without explicitly reinstalling PyTorch.
3. Uses Qwen/Qwen3.8-27B, 4-bit compression and the prior AirLLM shard path /content/airllm_qwen38_27b_4bit_shards by default. The path can be edited to reuse an existing folder or a mounted Google Drive folder.
4. Starts local-inference/server.py and the named Cloudflare Tunnel in the same startup cell.
5. Waits for the model health endpoint, verifies Cloudflare Access plus bearer authentication, performs a real chat completion, and creates/polls a queued inference job through the public HTTPS endpoint.
6. Checks the Vercel Preview /api/llm-status endpoint after the Vercel variables are saved and redeployed.

The notebook asks for the Cloudflare tunnel token and Access service-token values using hidden input. If no existing QWEN_API_KEY is supplied, it generates a strong bearer key once and displays it so it can be saved in Vercel Preview. Use the same key on subsequent Colab starts.

## Vercel Preview environment

Set these in the Vercel project's Preview environment. Use the same values for Production only after a separately approved production launch; do not promote or enable payments as part of this change.

| Variable | Value |
|---|---|
| QWEN_API_BASE_URL | https://qwen.<YOUR_DOMAIN>/v1 |
| QWEN_API_KEY | Same bearer key entered in the Colab notebook |
| QWEN_MODEL | shresth-qwen38-27b-q4km |
| QWEN_CF_ACCESS_CLIENT_ID | Cloudflare Access Service Token Client ID |
| QWEN_CF_ACCESS_CLIENT_SECRET | Cloudflare Access Service Token Client Secret |

After saving the values, redeploy the Preview/staging deployment so its serverless functions receive the new environment. The Vercel Preview bridge accepts the strong bearer key for a temporary Quick Tunnel, because that hostname has no Access application. For Production, use a named tunnel protected by Cloudflare Access and set both service-token variables in addition to the bearer key. The Colab inference server always rejects requests without the bearer key.

## Model/runtime settings

Default notebook settings:
- Checkpoint: Qwen/Qwen3.8-27B
- AirLLM: 4.0.1
- Compression: 4bit
- Device: cuda:0
- Context ceiling: 16,384 tokens
- Output ceiling: 6,500 tokens
- Serialized inference: one generation at a time

The previous experiment used a Colab Tesla T4 and an 18-shard AirLLM directory. The notebook reports the actual GPU assigned to each new runtime and tests model loading and inference; it does not assume that every Colab plan or GPU allocation is equivalent. If the model fails to load or the test completion fails, the notebook shows the startup log and the application must remain in its unavailable state.

The /content filesystem is ephemeral. Mount Google Drive and set QWEN_SHARDS_PATH to a persistent Drive folder only when needed; model-layer reads from Drive can be slower. Colab sessions can disconnect or expire, which terminates both the model and tunnel. Restart the notebook to reconnect.

## Security and operating rules

- The inference server binds only to 127.0.0.1:8000.
- Publish the server only through the named Cloudflare Tunnel protected by a Service Auth policy.
- Keep the bearer key and all Cloudflare tokens out of Git and frontend JavaScript.
- Never use an unauthenticated Quick Tunnel or expose port 8000 directly. Preview Quick Tunnels must use the random bearer key; Production must use a named tunnel with Cloudflare Access Service Auth.
- Do not add paid inference providers.
- Do not enable customer payments or promote production in this task.

## Readiness criteria

The system is connected only when all of these checks pass:
1. Colab reports a CUDA GPU and /health returns modelReady: true.
2. Public /v1/models works through Cloudflare Access and bearer authentication.
3. A real public /v1/chat/completions returns non-empty model output.
4. A public /v1/jobs request returns HTTP 202, and short status polls retrieve a completed result.
5. Vercel Preview /api/llm-status returns HTTP 200 with ready: true.

An HTTP 200 from Vercel's health route alone does not prove that Qwen inference is connected.


## Long report request handling

Cloudflare's default proxy read timeout is 125 seconds. A large report may take longer on a Colab GPU. The application therefore creates a short-lived job with `POST /v1/jobs`, then polls `GET /v1/jobs/{id}`. The Vercel API also exposes short report creation and report-status requests; the browser polls without keeping a single long request open. Jobs are stored only in Colab process memory and are lost when the runtime restarts. The Vercel API binds each job to a SHA-256 fingerprint of the server-calculated chart before returning its report.
