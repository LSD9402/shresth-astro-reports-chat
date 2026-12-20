# Production readiness

## Current architecture

- GitHub: source and CI.
- Vercel: static frontend and serverless APIs.
- GPU host: Qwen3.8-27B MTP GGUF served through an OpenAI-compatible API.
- Cloudflare Tunnel and Access: private, authenticated access from Vercel to the GPU host.
- Unity Ontology: optional read-only MCP retrieval context.
- Prompt normaliser: a separate Qwen pass that produces an STE-inspired restatement for each new chat question.

## Before launch

- [ ] Connect GitHub to Vercel Login Connections and deploy the latest commit.
- [ ] Provision a persistent GPU host that permits model inference as a web service. Do not use a Colab managed runtime as the public model server.
- [ ] Download and validate the chosen model quantisation; verify VRAM use and MTP runtime support.
- [ ] Secure the model endpoint with an API key and Cloudflare Access service token.
- [ ] Configure Vercel environment variables and verify `GET /api/llm-status`.
- [ ] Test actual chat normalisation, Qwen generation, report generation, timeouts and error handling.
- [ ] Deploy Unity Catalog OSS with the ontology-enabled branch or configure the managed Unity Ontology MCP endpoint; verify read permissions and source traceability.
- [ ] Compare 30–50 charts with a trusted reference calculator.
- [ ] Have a qualified Jyotish practitioner review rule definitions and interpretation.
- [ ] Add authentication, persistent storage, retention/deletion controls and a privacy policy.
- [ ] Add database-backed payment orders, signed provider webhooks, idempotency and refunds.
- [ ] Add rate limits, concurrency controls, queueing, GPU monitoring, spend/compute alerts and load tests.
- [ ] Verify the hosted application and API behaviour.
- [ ] After hosting is verified, change GitHub repository visibility to Private and confirm the setting.

The UPI QR is a payment preview only. It does not verify a payment or create a persistent entitlement. Do not market the current chart engine as commercially accurate until validation is complete.
