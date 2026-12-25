# DeepSeek-V4.1-Flash-1214 on Google Colab with Strata

The supported integration target for this application is **DeepSeek-V4.1-Flash-1214 via Strata**, using the ISTA-DASLab GSQ-RCO IQ1_S five-shard GGUF build. This document is intentionally tied to Strata **v0.2.40**.

## Why the version is pinned

Strata v0.2.40 release notes explicitly document public five-shard support for GSQ-RCO-IQ1_S, IQ1_M and IQ2_XXS, and corrected Engram, DSpark-3 and vision companion filenames. The current upstream main branch subsequently retires this model family, so this product notebook does not use the latest installer.

## Colab sequence

Use `colab/Shresth_Strata_DeepSeek_Colab_Runtime.ipynb`:

1. Verify the Google account in Colab is `shresthverma818@gmail.com`.
2. Mount Drive and approve the Colab Drive consent dialog only after checking that this is the intended notebook.
3. Inspect T4 VRAM, host RAM, Drive capacity, filesystem type and sequential I/O.
4. Download the Strata v0.2.40 installer from its tagged GitHub release and verify its SHA-256 against that release's checksum file.
5. Run `strata launch --plan` for `deepseek41 / GSQ-RCO-IQ1_S`; no weights are downloaded at this step.
6. Review Strata's disk plan. The 96.71 GiB model build needs large companions (Engram, DSpark-3 and vision); the live plan is the storage authority.
7. Enter the explicit confirmation phrase in the notebook's download cell to start the model.
8. Start the local-only Strata server on port 8080, then the bearer-protected bridge on loopback port 8000.
9. Expose only the bridge through HTTPS. The notebook uses a Cloudflare Quick Tunnel for Preview tests. Its hostname is temporary and changes after runtime restart.
10. Confirm `/v1/models` and a real `/v1/chat/completions` inference before configuring Vercel.

## Memory and storage

The previously inspected Colab T4 had 14.56 GiB VRAM, above Strata's published 11.5 GiB discrete-GPU threshold. Its fit logic places a hot expert pool in VRAM, spills additional experts through host RAM and then SSD. This is not a performance guarantee: the previously inspected runtime had 12.67 GiB host RAM, and SSD/Drive offload can make inference very slow.

The v0.2.40 model catalog lists IQ1_S at 96.71 GiB, plus a default 103.00 GiB IQ4_NL Engram companion, 7.92 GiB DSpark-3 and a vision sidecar. Trust the live `--plan` output rather than a hard-coded total. Google Drive quota is not proof that mounted FUSE storage provides reliable random-access performance.

## Bridge and Vercel

The bridge in `strata-inference/server.py` binds to `127.0.0.1:8000`, requires a bearer token on inference/job routes, proxies to Strata at `127.0.0.1:8080/v1`, serializes GPU generations, and exposes OpenAI-compatible `/v1/chat/completions`, `/v1/models`, and `/v1/jobs`. It keeps report jobs in memory for the current Colab runtime and does not log prompt or completion content.

Set these Vercel **Preview** environment variables after the notebook passes its smoke test:

- `STRATA_API_BASE_URL=https://<quick-tunnel-host>/v1`
- `STRATA_API_KEY=<bridge bearer key printed by the private Colab notebook>`
- `STRATA_MODEL=deepseek-v4-flash`

Production requires a named Cloudflare Tunnel and Access Service Auth variables `STRATA_CF_ACCESS_CLIENT_ID` and `STRATA_CF_ACCESS_CLIENT_SECRET`. Do not promote a Quick Tunnel to production.

The report endpoint queues generation and the browser polls `/api/report-status`. The final report is accepted only after the existing server-side completeness and chart-evidence checks pass. `/api/llm-status` verifies the configured alias is returned by `/v1/models`; that is not a substitute for an actual inference test.

## Security and restart behaviour

The Strata engine listens on loopback and is not exposed publicly. Only the bridge is tunneled. Keep the Colab notebook private because its runtime output displays the bridge bearer key for copying into Vercel. Never commit the key, expose it in browser JavaScript, or paste it into chat.

A Colab runtime reset terminates Strata, the bridge and Quick Tunnel. Drive-hosted model files can persist if the mount remains intact; runtime processes and job queue records do not. After each restart, re-check the model server, regenerate the tunnel URL if needed, and update Preview variables.

## Completion gate

This repository change supplies the application adapter, queue flow, bridge and runtime notebook. It does **not** prove that the user's Colab runtime has downloaded/loaded the model or that the website is connected. Those states become complete only after the notebook reports a real inference smoke test and the Vercel Preview app passes a real chart report and chart-grounded chat test.
