"""Authenticated OpenAI-compatible bridge from ROAR to Strata on Colab."""
from __future__ import annotations
import asyncio, os, secrets, time
from contextlib import asynccontextmanager
from typing import Any
import httpx
from fastapi import FastAPI, HTTPException, Request

STRATA_BASE_URL=os.getenv("STRATA_LOCAL_BASE_URL","http://127.0.0.1:8080/v1").rstrip("/")
BRIDGE_KEY=os.getenv("STRATA_API_KEY","").strip()
ENGINE_API_KEY=os.getenv("STRATA_ENGINE_API_KEY","").strip()
PUBLIC_MODEL_ID=os.getenv("STRATA_PUBLIC_MODEL_ID","deepseek-v4-flash").strip()
ENGINE_MODEL_ID=os.getenv("STRATA_ENGINE_MODEL_ID","").strip()
REQUEST_TIMEOUT=float(os.getenv("STRATA_REQUEST_TIMEOUT_SECONDS","900"))
JOB_TTL_SECONDS=int(os.getenv("STRATA_JOB_TTL_SECONDS","7200"))
MAX_ACTIVE_JOBS=2
MAX_JOB_RECORDS=64
MAX_MESSAGES=48
MAX_CHARS=180_000
jobs:dict[str,dict[str,Any]]={}
jobs_lock=asyncio.Lock()
generation_lock=asyncio.Lock()
background_tasks:set[asyncio.Task]=set()
http:httpx.AsyncClient|None=None
resolved_engine_model:str|None=None

@asynccontextmanager
async def lifespan(app:FastAPI):
 global http
 if not BRIDGE_KEY:
  raise RuntimeError("STRATA_API_KEY is required; refusing to start an unauthenticated bridge.")
 http=httpx.AsyncClient(timeout=httpx.Timeout(REQUEST_TIMEOUT,connect=20.0))
 try:
  yield
 finally:
  await http.aclose()
  http=None

app=FastAPI(title="Shresth Astro Strata Bridge",version="1.0.0",lifespan=lifespan)

def require_auth(request:Request)->None:
 header=request.headers.get("authorization","")
 supplied=header[7:].strip() if header.lower().startswith("bearer ") else ""
 if not supplied or not secrets.compare_digest(supplied,BRIDGE_KEY):
  raise HTTPException(status_code=401,detail="Invalid bearer token.")

def client()->httpx.AsyncClient:
 if http is None:
  raise HTTPException(status_code=503,detail="The Strata bridge is starting.")
 return http

def engine_headers()->dict[str,str]|None:
 return {"Authorization":f"Bearer {ENGINE_API_KEY}"} if ENGINE_API_KEY else None

def clean_messages(value:Any)->list[dict[str,str]]:
 if not isinstance(value,list) or not value or len(value)>MAX_MESSAGES:
  raise HTTPException(status_code=400,detail=f"messages must contain 1 to {MAX_MESSAGES} entries.")
 result=[]; total=0
 for item in value:
  if not isinstance(item,dict) or item.get("role") not in {"system","user","assistant"}:
   raise HTTPException(status_code=400,detail="Only system, user and assistant roles are supported.")
  content=item.get("content")
  if not isinstance(content,str):
   raise HTTPException(status_code=400,detail="Only text message content is supported.")
  total+=len(content); result.append({"role":item["role"],"content":content})
 if total>MAX_CHARS:
  raise HTTPException(status_code=413,detail="Conversation context is too large.")
 return result

def prune_jobs()->None:
 now=time.time()
 for job_id,job in list(jobs.items()):
  if now-float(job.get("updatedAt",now))>JOB_TTL_SECONDS and job.get("status") not in {"queued","running"}:
   jobs.pop(job_id,None)

async def engine_models()->list[dict[str,Any]]:
 global resolved_engine_model
 response=await client().get(f"{STRATA_BASE_URL}/models",headers=engine_headers())
 response.raise_for_status()
 data=response.json(); models=data.get("data") if isinstance(data,dict) else None
 if not isinstance(models,list) or not models:
  raise HTTPException(status_code=503,detail="Strata returned no loaded model from /v1/models.")
 ids=[str(x.get("id","")).strip() for x in models if isinstance(x,dict) and x.get("id")]
 if ENGINE_MODEL_ID:
  if ENGINE_MODEL_ID not in ids:
   raise HTTPException(status_code=503,detail="STRATA_ENGINE_MODEL_ID is not present in Strata /v1/models.")
  resolved_engine_model=ENGINE_MODEL_ID
 elif resolved_engine_model not in ids:
  resolved_engine_model=ids[0]
 return models

def validate_body(body:dict[str,Any])->dict[str,Any]:
 messages=clean_messages(body.get("messages"))
 if body.get("model") not in (None,"",PUBLIC_MODEL_ID,resolved_engine_model):
  raise HTTPException(status_code=404,detail="Unknown public model alias. Use GET /v1/models.")
 try:
  max_tokens=int(body.get("max_tokens",1200))
  temperature=float(body.get("temperature",0.2))
  top_p=float(body.get("top_p",0.95))
 except (TypeError,ValueError):
  raise HTTPException(status_code=400,detail="Invalid generation parameters.")
 if not 32<=max_tokens<=24000 or not 0<=temperature<=2 or not 0<top_p<=1:
  raise HTTPException(status_code=400,detail="Generation parameters are outside supported bounds.")
 payload={"model":resolved_engine_model or PUBLIC_MODEL_ID,"messages":messages,"max_tokens":max_tokens,"temperature":temperature,"top_p":top_p,"stream":False}
 for key in ("top_k","frequency_penalty","presence_penalty","seed","stop"):
  if key in body: payload[key]=body[key]
 return payload

async def forward(payload:dict[str,Any])->dict[str,Any]:
 response=await client().post(f"{STRATA_BASE_URL}/chat/completions",json=payload,headers=engine_headers())
 if response.status_code>=400:
  raise HTTPException(status_code=response.status_code,detail=f"Strata inference failed: {response.text[:1000]}")
 data=response.json()
 answer=data.get("choices",[{}])[0].get("message",{}).get("content") if isinstance(data,dict) else None
 if not isinstance(answer,str) or not answer.strip():
  raise HTTPException(status_code=502,detail="Strata returned an empty completion.")
 return {"id":data.get("id","chatcmpl-strata-"+secrets.token_hex(8)),"object":"chat.completion","created":data.get("created",int(time.time())),"model":PUBLIC_MODEL_ID,"choices":data.get("choices",[]),"usage":data.get("usage")}

async def execute_job(job_id:str,payload:dict[str,Any])->None:
 async with jobs_lock:
  job=jobs.get(job_id)
  if not job: return
  job.update(status="running",updatedAt=time.time())
 try:
  async with generation_lock:
   completion=await forward(payload)
  answer=completion["choices"][0]["message"]["content"]
  async with jobs_lock:
   job=jobs.get(job_id)
   if job:
    job.update(status="completed",result={"answer":answer.strip(),"model":PUBLIC_MODEL_ID,"usage":completion.get("usage")},updatedAt=time.time())
 except HTTPException as error:
  async with jobs_lock:
   job=jobs.get(job_id)
   if job:
    job.update(status="failed",error={"code":f"STRATA_HTTP_{error.status_code}","message":str(error.detail)[:700]},updatedAt=time.time())
 except Exception as error:
  async with jobs_lock:
   job=jobs.get(job_id)
   if job:
    job.update(status="failed",error={"code":"STRATA_INFERENCE_FAILED","message":f"Strata inference failed ({type(error).__name__}). Check the Colab Strata log."},updatedAt=time.time())

def serialize_job(job:dict[str,Any])->dict[str,Any]:
 out={"id":job["id"],"object":"job","status":job["status"],"metadata":job.get("metadata") or {},"createdAt":job["createdAt"],"updatedAt":job["updatedAt"]}
 if job["status"]=="completed": out["result"]=job.get("result")
 if job["status"]=="failed": out["error"]=job.get("error")
 return out

@app.get("/health")
async def health():
 try:
  models=await engine_models()
  return {"ok":True,"modelReady":True,"service":"Shresth Astro Strata bridge","model":PUBLIC_MODEL_ID,"engineModel":resolved_engine_model,"modelsAvailable":len(models)}
 except Exception as error:
  return {"ok":False,"modelReady":False,"service":"Shresth Astro Strata bridge","error":type(error).__name__}

@app.get("/v1/models")
async def models(request:Request):
 require_auth(request); await engine_models()
 return {"object":"list","data":[{"id":PUBLIC_MODEL_ID,"object":"model","owned_by":"strata-colab"}]}

@app.post("/v1/chat/completions")
async def chat_completions(request:Request):
 require_auth(request); await engine_models()
 payload=validate_body(await request.json())
 async with generation_lock:
  return await forward(payload)

@app.post("/v1/jobs",status_code=202)
async def create_job(request:Request):
 require_auth(request); await engine_models()
 body=await request.json(); payload=validate_body(body)
 metadata=body.get("metadata") if isinstance(body.get("metadata"),dict) else {}
 if len(str(metadata))>4000:
  raise HTTPException(status_code=400,detail="Job metadata is too large.")
 now=time.time()
 async with jobs_lock:
  prune_jobs()
  active=sum(x.get("status") in {"queued","running"} for x in jobs.values())
  if active>=MAX_ACTIVE_JOBS or len(jobs)>=MAX_JOB_RECORDS:
   raise HTTPException(status_code=429,detail="The Strata inference queue is full. Retry after a running job finishes.")
  job_id=secrets.token_hex(24)
  jobs[job_id]={"id":job_id,"status":"queued","metadata":metadata,"createdAt":now,"updatedAt":now}
 task=asyncio.create_task(execute_job(job_id,payload))
 background_tasks.add(task)
 task.add_done_callback(background_tasks.discard)
 return serialize_job(jobs[job_id])

@app.get("/v1/jobs/{job_id}")
async def get_job(job_id:str,request:Request):
 require_auth(request)
 if len(job_id)!=48 or any(c not in "0123456789abcdef" for c in job_id):
  raise HTTPException(status_code=400,detail="Invalid job ID.")
 async with jobs_lock:
  prune_jobs(); job=jobs.get(job_id)
  if not job:
   raise HTTPException(status_code=404,detail="Job not found. The Colab runtime may have restarted or the job expired.")
  return serialize_job(job)
