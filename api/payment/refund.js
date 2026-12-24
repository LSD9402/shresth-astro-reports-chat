'use strict';
const crypto=require('node:crypto');
const db=require('../_database');
const {requireUser,verifySameOrigin}=require('../_auth');
const {createClient,paymentConfiguration}=require('../_payments');
module.exports=async function(req,res){
 if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
 if(!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
 const config=paymentConfiguration();
 if(!config.ready)return res.status(503).json({ok:false,code:'PAYMENTS_NOT_READY',error:'Refund processing is not configured.'});
 const user=await requireUser(req,res);if(!user)return;
 const admins=String(process.env.PAYMENT_ADMIN_EMAILS||'').split(',').map(v=>v.trim().toLowerCase()).filter(Boolean);
 if(!admins.includes(String(user.email).toLowerCase()))return res.status(403).json({ok:false,error:'Only an approved payment administrator can issue refunds.'});
 const orderId=String(req.body?.orderId||''),amount=Number(req.body?.amountPaise||0);
 if(!orderId||!Number.isInteger(amount)||amount<=0)return res.status(400).json({ok:false,error:'A valid order ID and refund amount in paise are required.'});
 try{
  const found=await db.query("SELECT * FROM astro_payment_orders WHERE id=$1 AND status='paid' LIMIT 1",[orderId]),order=found.rows[0];
  if(!order)return res.status(404).json({ok:false,error:'Paid order not found.'});
  if(amount>Number(order.amount_paise))return res.status(400).json({ok:false,error:'Refund amount cannot exceed the paid amount.'});
  const {client}=createClient(),refundId='refund_'+crypto.randomUUID().replace(/-/g,'');
  const result=await client.createRefund({originalOrderId:order.psp_order_id,refundId,amount,providerTransactionId:order.transaction_id,reason:String(req.body?.reason||'Customer refund').slice(0,120)});
  await db.query('INSERT INTO astro_refunds (id,order_id,refund_id,amount_paise,status,provider_refund_id) VALUES ($1,$2,$3,$4,$5,$6)',[crypto.randomUUID(),order.id,refundId,amount,String(result?.status||'PENDING'),result?.providerRefundId||null]);
  if(result?.status==='SUCCESS'&&amount===Number(order.amount_paise))await db.query("UPDATE astro_entitlements SET status='revoked',revoked_at=NOW() WHERE order_id=$1",[order.id]);
  return res.status(200).json({ok:true,refundId,status:result?.status||'PENDING'});
 }catch(error){console.error('UPIPay refund failed',error?.code||'REFUND_ERROR');return res.status(502).json({ok:false,error:'The provider could not create the refund.'});}
};
