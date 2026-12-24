# Agent and infrastructure integration plan

## Service boundaries

| Component | Purpose in this product | Current status |
|---|---|---|
| GitHub | Source control, pull requests and CI | Connected for this repository; working branch is `core-engine-integration` |
| Vercel | Frontend and lightweight API hosting | Staging project exists; no Qwen environment variables are configured yet |
| Google Colab GPU | Qwen 3.8-27B inference | Notebook and AirLLM adapter are committed; a live Colab session has not been verified in this task |
| Cloudflare Tunnel + Access | Secure inbound route from Vercel API to the Colab server | Documented; named tunnel, hostname and service token must be configured by the account owner |
| Colab MCP | Agent control of an active Colab notebook/runtime | Not attached to this ChatGPT session. Install in a supported local coding agent with `uvx git+https://github.com/googlecolab/colab-mcp` and follow that project's setup instructions |
| Cloudflare Code Mode | Progressive API discovery and execution for cloud-agent operations | Not configured in this ChatGPT session. It is an agent-management interface, not the public Qwen tunnel |
| TinyFish | Public web research and approved browser workflows | Available in this environment; used only for public ClickAstro workflow inspection |
| Figma | Product design and visual design-system work | Connector is available; no product Figma file has been selected or changed |
| Genie + Ontology | Structured business/knowledge query layer | Repository reference reviewed; no Databricks workspace, Genie space or authenticated endpoint is configured |
| STAIR | Structure-aware retrieval for documents with a usable section hierarchy | Research and reference implementation reviewed; not integrated into the application yet |

## Do not confuse these two network paths

**Application inference path**

`Vercel API -> HTTPS hostname -> Cloudflare Access Service Auth -> named Cloudflare Tunnel -> Colab 127.0.0.1:8000 -> AirLLM -> Qwen`

This path is required for the website to call Qwen. It uses the `cloudflared` process inside the Colab notebook.

**Agent administration path**

Colab MCP and Cloudflare Code Mode let a supported agent inspect or operate cloud resources. They do not replace the public inference endpoint or make a terminated Colab runtime permanent.

Colab sessions can expire. When a session stops, the model and tunnel stop. Recovery requires a new runtime and notebook startup unless the hosting model is changed.

## Secrets and authentication

- Store the tunnel token, bearer key, Cloudflare Access Service Token Client ID and Secret only in notebook prompts or the Vercel encrypted environment-variable store.
- Do not commit secrets, print them in deployment logs, place them in frontend code, or paste them into chat.
- Use Vercel Preview variables for staging. Do not add Production credentials until the user approves a production launch.
- Keep the inference server on loopback. Require both Cloudflare Access and the inference bearer key at the public endpoint.

## STAIR retrieval design gate

STAIR should only be used for structured material with a reliable Table of Contents or generated section hierarchy. Store stable document IDs, edition/version, section IDs, parent-child relationships, page/paragraph spans and source metadata. Retrieval should return the actual section path and source span, not only a chunk identifier.

For unstructured sources, keep a separately evaluated keyword/semantic fallback. Benchmark retrieval on a Jyotish-specific evaluation set with answerable/unanswerable questions, section-level recall, citation correctness and unsupported-answer rate. Do not interpret the research paper's reported benchmark as a guarantee for this corpus.

## Genie + Ontology design gate

The current `api/_unity-ontology.js` is a generic optional MCP client. A functioning Genie integration still needs an authenticated Databricks workspace, a configured Genie space, Unity Catalog data/ontology definitions, and a server-side endpoint/tool contract. Do not mark Genie as connected until a test query returns a traceable result with source metadata.

## Payment gate

The `upipay` repository is a reference SDK only. Payments remain hard-disabled. Before activation, complete merchant onboarding, signed webhook verification, order persistence, amount matching, idempotency, refunds, reconciliation and server-side entitlements. Do not activate any collection workflow as part of the Colab model connection.
