'use strict';

const crypto=require('node:crypto');
const db=require('../_database');
const {requireUser,verifySameOrigin}=require('../_auth');
const {PLANS}=require('../_plans');
const {paymentConfiguration,createClient}=require('../_payments');

module.exports=async function(req,res){
  if(req.method!=='POST')return res.status(405).json({ok:false,error:'POST required'});
  if(!verifySameOrigin(req))return res.status(403).json({ok:false,error:'Cross-site request rejected.'});
  const config=paymentConfiguration();
  if(!config.ready)return res.status(503).json({ok:false,code:'PAYMENTS_NOT_READY',error:'Checkout is unavailable until merchant onboarding and secure configuration are complete.'});
  const user=await requireUser(req,res);if(!user)return;
  const plan=PLANS[String(req.body?.planId||'')];
  const phone=String(req.body?.phone||'').replace(/\D/g,'');
  if(!plan)return res.status(400).json({ok:false,error:'Select a valid plan.'});
  if(!/^[6-9]\d{9}$/.test(phone))return res.status(400).json({ok:false,error:'Enter a valid 10-digit Indian mobile number.'});
  const id=crypto.randomUUID();
  const pspOrderId='shresth_'+crypto.randomUUID().replace(/-/g,'');
  try{
    await db.query(
      'INSERT INTO astro_payment_orders (id,user_id,plan_id,amount_paise,psp_order_id,status) VALUES ($1,$2,$3,$4,$5,$6)',
      [id,user.id,plan.id,plan.pricePaise,pspOrderId,'created']
    );
    const {client,cfg}=createClient();
    const payment=await client.createPayment({
      amount:plan.pricePaise,
      orderId:pspOrderId,
      customerPhone:phone,
      callbackUrl:cfg.base+'/api/payment/webhook',
      redirectUrl:cfg.base+'/payment-result.html',
      idempotencyKey:id,
      metadata:{product:'Shresth Astro Reports & Chat',planId:plan.id,accountId:user.id,orderId:id}
    });
    if(!payment?.success||typeof payment.paymentUrl!=='string'||!/^https:\/\//i.test(payment.paymentUrl)){
      await db.query("UPDATE astro_payment_orders SET status='failed' WHERE id=$1",[id]);
      return res.status(502).json({ok:false,code:'PSP_INVALID_RESPONSE',error:'The payment provider did not return a valid hosted payment URL.'});
    }
    await db.query("UPDATE astro_payment_orders SET payment_url=$1,status='pending' WHERE id=$2",[payment.paymentUrl,id]);
    return res.status(200).json({ok:true,orderId:id,plan:plan.id,amountPaise:plan.pricePaise,paymentUrl:payment.paymentUrl,status:'pending'});
  }catch(error){
    await db.query("UPDATE astro_payment_orders SET status='failed' WHERE id=$1",[id]).catch(()=>{});
    console.error('UPIPay order creation failed',error?.code||'PSP_ERROR');
    return res.status(502).json({ok:false,code:'PAYMENT_SESSION_FAILED',error:'The payment session could not be created. No entitlement has been granted.'});
  }
};
