# Controlled-English prompt processing

Each new Ask Astro message passes through a separate normalisation stage before the final answer is generated.

1. The browser sends the original question to `POST /api/chat`.
2. The Qwen model rewrites it as concise English, using ASD-STE100 Issue 9 principles where possible.
3. The API passes both the normalised request and the unchanged original request to the reasoning stage.
4. Chart JSON is passed separately and is not translated or rewritten.

The normaliser is instructed to preserve names, dates, numbers, units, mathematical expressions, URLs, code, Sanskrit/Jyotisha terms, and technical words. If the rewrite loses a nuance, the original request remains authoritative.

## Important limitation

ASD-STE100 is a controlled-language standard for technical documentation. It includes writing rules and a controlled dictionary. This app uses a model-generated, STE-inspired restatement. It does not contain the official dictionary and does not run a certified STE checker. Do not describe its output as formally ASD-STE100 compliant. The official standard is available from https://www.asd-ste100.org/.

The normalisation stage adds one model inference before each new chat answer. It can add latency. If the normaliser fails, the API does not silently skip the stage; it returns an error rather than presenting the prompt as processed.
