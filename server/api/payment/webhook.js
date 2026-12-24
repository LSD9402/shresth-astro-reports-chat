'use strict';

const crypto=require('node:crypto');
const db=require('../_database');
const {createClient,paymentConfiguration}=require('../_payments');

async function readRawBody(req){
  if(Buffer.isBuffer(req.body))return req.body;
  if(typeof req.body==='string')return Buffer.from(req.body);
  const chunks=[];
  let size=0;
  for await(const chunk of req){
    const part=Buffer.from(chunk);
    size+=part.length;
    if(size>65536)throw Object.assign(new Error('Webhook body too large'),{statusCode:413});
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}

module.exports=async function(req,res){
  if(req.method!=='POST')return res.status(405).send('POST required');
  const cfg=paymentConfiguration();
  if(!cfg.ready)return res.status(503).send('Payment provider unavailable');
  if(!db.isConfigured())return res.status(503).send('Payment storage unavailable');
  let client;
  try{client=createClient().client;}catch(_){return res.status(503).send('Payment provider unavailable');}
  let body;
  try{body=await readRawBody(req);}catch(error){return res.status(error.statusCode||400).send('Invalid webhook body');}
  if(!body.length)return res.status(400).send('Missing raw callback body');

  // PhonePe PG v2 sends the SHA256(username:password) value in Authorization.
  // PhonePe v1 uses x-verify. Paytm can include CHECKSUMHASH in the raw payload.
  const signature=String(req.headers.authorization||req.headers['x-verify']||req.headers['x-checksum']||req.headers.checksumhash||'');
  let event;
  try{event=client.verifyWebhook(body,signature);}
  catch(_){return res.status(401).send('Invalid payment signature');}
  if(!event||event.verified!==true)return res.status(401).send('Invalid payment signature');
  const pspOrderId=String(event.orderId||'');
  if(!pspOrderId)return res.status(400).send('Missing order reference');

  try{
    const found=await db.query('SELECT * FROM astro_payment_orders WHERE psp_order_id=$1 LIMIT 1',[pspOrderId]);
    const order=found.rows[0];
    if(!order)return res.status(404).send('Order not found');
    // Verify the payload amount with the expected amount after loading the authoritative order.
    const amountVerified=client.verifyWebhook(body,signature,{expectedAmount:Number(order.amount_paise)});
    if(!amountVerified?.verified||Number(amountVerified.amount)!==Number(order.amount_paise))return res.status(400).send('Amount mismatch');
    if(order.status==='paid')return res.status(200).send('Already processed');
    const status=await client.checkStatus(pspOrderId,{expectedAmount:Number(order.amount_paise)});
    if(status?.status!=='SUCCESS'||Number(status.amount)!==Number(order.amount_paise))return res.status(200).send('Payment not confirmed');
    const transactionId=String(status.transactionId||amountVerified.transactionId||'');
    if(!transactionId)return res.status(400).send('Provider transaction reference is required');

    await db.transaction(async tx=>{
      const locked=await tx.query('SELECT * FROM astro_payment_orders WHERE id=$1 FOR UPDATE',[order.id]);
      const current=locked.rows[0];
      if(!current||current.status==='paid')return;
      await tx.query(
        "UPDATE astro_payment_orders SET status='paid',transaction_id=$1,paid_at=NOW(),metadata=COALESCE(metadata,'{}'::jsonb)||$2::jsonb WHERE id=$3",
        [transactionId,JSON.stringify({providerStatus:status.status}),order.id]
      );
      await tx.query(
        "INSERT INTO astro_entitlements (id,user_id,plan_id,order_id,status) VALUES ($1,$2,$3,$4,'active') ON CONFLICT (order_id) DO NOTHING",
        [crypto.randomUUID(),order.user_id,order.plan_id,order.id]
      );
      await tx.query(
        "INSERT INTO astro_usage_events (id,user_id,feature,units,metadata) VALUES ($1,$2,'entitlement.granted',1,$3::jsonb)",
        [crypto.randomUUID(),order.user_id,JSON.stringify({planId:order.plan_id,orderId:order.id,transactionId})]
      );
    });
    return res.status(200).send('OK');
  }catch(error){
    console.error('UPIPay webhook handling failed',error?.code||'WEBHOOK_ERROR');
    return res.status(503).send('Payment confirmation could not be persisted');
  }
};

module.exports.config={api:{bodyParser:false},maxDuration:30};
