"""Colab-hosted OpenAI-compatible server for Shresth Astro's Qwen 3.8-27B AirLLM runtime.

This process runs inside Google Colab and binds only to 127.0.0.1. Publish it only through the named Cloudflare Tunnel protected by
an Access Service Auth policy. Do not expose this process directly to the Internet.
"""
from __future__ import annotations

import os
import secrets
import threading
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool

MODEL_ID = os.getenv("QWEN_MODEL_ID", "shresth-qwen38-27b-q4km").strip()
MODEL_PATH = os.getenv("QWEN_MODEL_PATH", "").strip()
SHARDS_PATH = os.getenv("QWEN_SHARDS_PATH", "").strip() or None
API_KEY = os.getenv("QWEN_API_KEY", "").strip()
DEVICE = os.getenv("QWEN_DEVICE", "cuda:0").strip()
COMPRESSION = os.getenv("QWEN_COMPRESSION", "4bit").strip() or None
MAX_SEQ_LEN = int(os.getenv("QWEN_MAX_SEQ_LEN", "16384"))
MAX_OUTPUT_TOKENS = int(os.getenv("QWEN_MAX_OUTPUT_TOKENS", "6500"))
CLEAN_MEMORY = os.getenv("QWEN_CLEAN_MEMORY_PER_LAYER", "true").lower() in {"1", "true", "yes"}

def load_runtime():
    if not MODEL_PATH:
        raise RuntimeError("Set QWEN_MODEL_PATH to the Qwen 3.8-27B checkpoint or Hugging Face model ID.")
    if not API_KEY:
        raise RuntimeError("Set QWEN_API_KEY. The local inference API must require bearer authentication.")
    if MAX_SEQ_LEN < 2048 or MAX_OUTPUT_TOKENS < 128:
        raise RuntimeError("QWEN_MAX_SEQ_LEN or QWEN_MAX_OUTPUT_TOKENS is below the supported minimum.")

    import torch
    from airllm import AutoModel

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA is unavailable. Install a PyTorch build compatible with the NVIDIA driver.")
    model = AutoModel.from_pretrained(
        MODEL_PATH,
        device=DEVICE,
        max_seq_len=MAX_SEQ_LEN,
        layer_shards_saving_path=SHARDS_PATH,
        compression=COMPRESSION,
        prefetching=False,
        clean_memory_per_layer=CLEAN_MEMORY,
    )
    return model, model.tokenizer, torch

@asynccontextmanager
async def lifespan(app: FastAPI):
    model, tokenizer, torch = load_runtime()
    app.state.model = model
    app.state.tokenizer = tokenizer
    app.state.torch = torch
    app.state.runtime_info = {
        'model': MODEL_ID,
        'runtime': 'AirLLM 4.0.1',
        'torch': torch.__version__,
        'cuda': torch.version.cuda,
        'gpu': torch.cuda.get_device_name(torch.cuda.current_device()),
        'maxSequenceLength': MAX_SEQ_LEN,
        'maxOutputTokens': MAX_OUTPUT_TOKENS,
        'compression': COMPRESSION,
    }
    app.state.inference_lock = threading.Lock()
    yield
    del app.state.model
    del app.state.tokenizer

app = FastAPI(title="Shresth Astro Local Qwen", version="1.0.0", lifespan=lifespan)

def require_auth(request: Request):
    supplied = request.headers.get("authorization", "")
    token = supplied[7:].strip() if supplied.lower().startswith("bearer ") else ""
    if not token or not secrets.compare_digest(token, API_KEY):
        raise HTTPException(status_code=401, detail="Invalid bearer token.")

def normalize_messages(value: Any) -> list[dict[str, str]]:
    if not isinstance(value, list) or not value or len(value) > 32:
        raise HTTPException(status_code=400, detail="messages must contain 1 to 32 entries.")
    result = []
    total_chars = 0
    for item in value:
        if not isinstance(item, dict) or item.get("role") not in {"system", "user", "assistant"}:
            raise HTTPException(status_code=400, detail="Only system, user and assistant message roles are supported.")
        content = item.get("content")
        if not isinstance(content, str):
            raise HTTPException(status_code=400, detail="Only text message content is supported.")
        total_chars += len(content)
        result.append({"role": item["role"], "content": content})
    if total_chars > 100000:
        raise HTTPException(status_code=413, detail="Conversation context exceeds 100,000 characters.")
    return result

def generate_completion(runtime, tokenizer, torch, lock, messages, max_tokens, temperature, top_p, top_k):
    with lock:
        inputs = tokenizer.apply_chat_template(
            messages,
            tokenize=True,
            add_generation_prompt=True,
            return_tensors="pt",
            return_dict=True,
            enable_thinking=True,
            preserve_thinking=False,
        ).to(runtime.device)
        input_tokens = int(inputs["input_ids"].shape[-1])
        available = MAX_SEQ_LEN - input_tokens
        if available < 128:
            raise HTTPException(
                status_code=413,
                detail=f"Prompt uses {input_tokens} tokens; the configured context limit is {MAX_SEQ_LEN}.",
            )
        output_limit = max(128, min(int(max_tokens), MAX_OUTPUT_TOKENS, available))
        generation_args = {
            "max_new_tokens": output_limit,
            "top_k": top_k,
            "use_cache": True,
            "return_dict_in_generate": True,
            "pad_token_id": tokenizer.pad_token_id or tokenizer.eos_token_id,
        }
        if temperature > 0:
            generation_args.update({"do_sample": True, "temperature": temperature, "top_p": top_p})
        else:
            generation_args["do_sample"] = False

        with torch.inference_mode():
            generated = runtime.generate(**inputs, **generation_args)
        sequences = generated.sequences if hasattr(generated, "sequences") else generated
        new_tokens = sequences[0][input_tokens:]
        raw_answer = tokenizer.decode(new_tokens, skip_special_tokens=False)
        if "</think>" in raw_answer:
            # Keep Qwen's internal reasoning private; return only its final answer.
            raw_answer = raw_answer.rsplit("</think>", 1)[1]
        elif "<think>" in raw_answer:
            raise HTTPException(status_code=502, detail="Qwen did not finish its reasoning block; increase the output/context budget and retry.")
        answer = raw_answer.replace("<|im_end|>", "").replace("<|endoftext|>", "").strip()
        if not answer:
            raise HTTPException(status_code=502, detail="Qwen returned an empty completion.")
        completion_tokens = int(new_tokens.shape[-1])
        return answer, input_tokens, completion_tokens

@app.get("/health")
async def health(request: Request):
    return {"ok": True, "service": "Shresth Astro local Qwen", "modelReady": True, **request.app.state.runtime_info}

@app.get("/v1/models")
async def models(request: Request):
    require_auth(request)
    return {
        "object": "list",
        "data": [{"id": MODEL_ID, "object": "model", "created": int(time.time()), "owned_by": "local-nvidia"}],
    }

@app.post("/v1/chat/completions")
async def chat_completions(request: Request):
    require_auth(request)
    body = await request.json()
    if body.get("stream"):
        raise HTTPException(status_code=400, detail="Streaming is not enabled; send stream=false.")
    if body.get("model") not in {MODEL_ID, None, ""}:
        raise HTTPException(status_code=404, detail="Unknown model ID. Use GET /v1/models.")
    messages = normalize_messages(body.get("messages"))
    try:
        max_tokens = int(body.get("max_tokens", 1024))
        temperature = float(body.get("temperature", 0.2))
        top_p = float(body.get("top_p", 0.95))
        top_k = int(body.get("top_k", 20))
    except (TypeError, ValueError):
        raise HTTPException(status_code=400, detail="Invalid generation parameters.")
    if not 0 <= temperature <= 2 or not 0 < top_p <= 1 or not 1 <= top_k <= 100:
        raise HTTPException(status_code=400, detail="temperature must be 0–2, top_p must be 0–1 and top_k must be 1–100.")

    answer, prompt_tokens, completion_tokens = await run_in_threadpool(
        generate_completion,
        request.app.state.model,
        request.app.state.tokenizer,
        request.app.state.torch,
        request.app.state.inference_lock,
        messages,
        max_tokens,
        temperature,
        top_p,
        top_k,
    )
    return {
        "id": "chatcmpl-shresth-" + str(int(time.time() * 1000)),
        "object": "chat.completion",
        "created": int(time.time()),
        "model": MODEL_ID,
        "choices": [{
            "index": 0,
            "message": {"role": "assistant", "content": answer},
            "finish_reason": "stop",
        }],
        "usage": {
            "prompt_tokens": prompt_tokens,
            "completion_tokens": completion_tokens,
            "total_tokens": prompt_tokens + completion_tokens,
        },
    }
