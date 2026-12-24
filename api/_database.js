'use strict';
let pool;
let schemaPromise;
const SCHEMA_SQL=[
"CREATE TABLE IF NOT EXISTS astro_users (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE,password_hash TEXT NOT NULL,display_name TEXT NOT NULL,email_verified BOOLEAN NOT NULL DEFAULT FALSE,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"ALTER TABLE astro_users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE",
"CREATE TABLE IF NOT EXISTS astro_sessions (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,expires_at TIMESTAMPTZ NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"CREATE INDEX IF NOT EXISTS astro_sessions_user_idx ON astro_sessions(user_id)",
"CREATE TABLE IF NOT EXISTS astro_email_tokens (token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),expires_at TIMESTAMPTZ NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"CREATE INDEX IF NOT EXISTS astro_email_tokens_user_idx ON astro_email_tokens(user_id,purpose)",
"CREATE TABLE IF NOT EXISTS astro_profiles (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,profile_name TEXT NOT NULL,birth_data JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),UNIQUE(user_id,profile_name))",
"CREATE INDEX IF NOT EXISTS astro_profiles_user_idx ON astro_profiles(user_id,updated_at DESC)",
"CREATE TABLE IF NOT EXISTS astro_charts (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,profile_id TEXT REFERENCES astro_profiles(id) ON DELETE SET NULL,birth_data JSONB NOT NULL,chart_data JSONB NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"CREATE INDEX IF NOT EXISTS astro_charts_user_idx ON astro_charts(user_id,created_at DESC)",
"CREATE TABLE IF NOT EXISTS astro_report_jobs (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,profile_id TEXT REFERENCES astro_profiles(id) ON DELETE SET NULL,colab_job_id TEXT NOT NULL UNIQUE,chart_hash TEXT NOT NULL,birth_data JSONB NOT NULL,status TEXT NOT NULL DEFAULT 'queued',report_markdown TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),completed_at TIMESTAMPTZ)",
"CREATE INDEX IF NOT EXISTS astro_report_jobs_user_idx ON astro_report_jobs(user_id,created_at DESC)",
"CREATE TABLE IF NOT EXISTS astro_chat_messages (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,conversation_id TEXT NOT NULL,profile_id TEXT REFERENCES astro_profiles(id) ON DELETE SET NULL,role TEXT NOT NULL CHECK(role IN ('user','assistant')),content TEXT NOT NULL,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"CREATE INDEX IF NOT EXISTS astro_chat_messages_user_idx ON astro_chat_messages(user_id,conversation_id,created_at)",
"CREATE TABLE IF NOT EXISTS astro_payment_orders (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,plan_id TEXT NOT NULL,amount_paise INTEGER NOT NULL CHECK(amount_paise>0),psp_order_id TEXT NOT NULL UNIQUE,status TEXT NOT NULL DEFAULT 'created',payment_url TEXT,transaction_id TEXT UNIQUE,metadata JSONB NOT NULL DEFAULT '{}'::jsonb,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),paid_at TIMESTAMPTZ)",
"CREATE INDEX IF NOT EXISTS astro_payment_orders_user_idx ON astro_payment_orders(user_id,created_at DESC)",
"CREATE TABLE IF NOT EXISTS astro_entitlements (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,plan_id TEXT NOT NULL,order_id TEXT NOT NULL UNIQUE REFERENCES astro_payment_orders(id),status TEXT NOT NULL DEFAULT 'active',granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),revoked_at TIMESTAMPTZ)",
"CREATE INDEX IF NOT EXISTS astro_entitlements_user_idx ON astro_entitlements(user_id,status,granted_at DESC)",
"CREATE TABLE IF NOT EXISTS astro_refunds (id TEXT PRIMARY KEY,order_id TEXT NOT NULL REFERENCES astro_payment_orders(id),refund_id TEXT NOT NULL UNIQUE,amount_paise INTEGER NOT NULL CHECK(amount_paise>0),status TEXT NOT NULL,provider_refund_id TEXT,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"CREATE TABLE IF NOT EXISTS astro_usage_events (id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES astro_users(id) ON DELETE CASCADE,feature TEXT NOT NULL,units INTEGER NOT NULL DEFAULT 1,metadata JSONB NOT NULL DEFAULT '{}'::jsonb,created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())",
"CREATE INDEX IF NOT EXISTS astro_usage_user_idx ON astro_usage_events(user_id,feature,created_at DESC)"
].join('\n');
function isConfigured(){return Boolean(String(process.env.DATABASE_URL||'').trim());}
function getPool(){
 if(!isConfigured()){const error=new Error('Persistent PostgreSQL storage is not configured.');error.code='DATABASE_NOT_CONFIGURED';throw error;}
 if(!pool){const {Pool}=require('pg');pool=new Pool({connectionString:process.env.DATABASE_URL,max:Number(process.env.PG_POOL_MAX||3),idleTimeoutMillis:10000,connectionTimeoutMillis:8000,ssl:/localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL)?undefined:{rejectUnauthorized:true}});}
 return pool;
}
async function ensureSchema(){if(!schemaPromise)schemaPromise=getPool().query(SCHEMA_SQL).catch(error=>{schemaPromise=null;throw error;});await schemaPromise;}
async function query(sql,params=[]){await ensureSchema();return getPool().query(sql,params);}
async function transaction(callback){await ensureSchema();const client=await getPool().connect();try{await client.query('BEGIN');const result=await callback(client);await client.query('COMMIT');return result;}catch(error){await client.query('ROLLBACK').catch(()=>{});throw error;}finally{client.release();}}
module.exports={isConfigured,getPool,ensureSchema,query,transaction};
