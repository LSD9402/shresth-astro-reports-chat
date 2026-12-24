'use strict';

const db=require('./_database');

function paymentConfiguration(){
  const provider=String(process.env.UPIPAY_PROVIDER||'').trim();
  const environment=String(process.env.PAYMENT_ENV||'sandbox').trim();
  const base=String(process.env.APP_BASE_URL||'').trim().replace(/\/+$/,'');
  if(process.env.PAYMENTS_ENABLED!=='true'||!db.isConfigured())return {ready:false,reason:'Payments are disabled or the database is not configured.'};
  if(!/^https:\/\//i.test(base))return {ready:false,reason:'APP_BASE_URL must be an HTTPS application URL.'};
  if(!['phonepe-v2','paytm'].includes(provider))return {ready:false,reason:'UPIPAY_PROVIDER must be phonepe-v2 or paytm.'};
  if(!['sandbox','production'].includes(environment))return {ready:false,reason:'PAYMENT_ENV must be sandbox or production.'};
  if(provider==='phonepe-v2'&&!(process.env.PHONEPE_CLIENT_ID&&process.env.PHONEPE_CLIENT_SECRET&&process.env.PHONEPE_WEBHOOK_USERNAME&&process.env.PHONEPE_WEBHOOK_PASSWORD))return {ready:false,reason:'PhonePe PG v2 merchant and webhook credentials are incomplete.'};
  if(provider==='paytm'&&!(process.env.PAYTM_MERCHANT_ID&&process.env.PAYTM_MERCHANT_KEY))return {ready:false,reason:'Paytm Business merchant credentials are incomplete.'};
  return {ready:true,provider,environment,base};
}

function createClient(){
  const cfg=paymentConfiguration();
  if(!cfg.ready){const error=new Error(cfg.reason);error.code='PAYMENTS_NOT_READY';throw error;}
  const {UPIPay}=require('upipay');
  const credentials=cfg.provider==='phonepe-v2'?{
    clientId:process.env.PHONEPE_CLIENT_ID,
    clientSecret:process.env.PHONEPE_CLIENT_SECRET,
    clientVersion:process.env.PHONEPE_CLIENT_VERSION||'1',
    webhookUsername:process.env.PHONEPE_WEBHOOK_USERNAME,
    webhookPassword:process.env.PHONEPE_WEBHOOK_PASSWORD
  }:{
    merchantId:process.env.PAYTM_MERCHANT_ID,
    merchantKey:process.env.PAYTM_MERCHANT_KEY,
    website:process.env.PAYTM_WEBSITE
  };
  const client=new UPIPay({
    provider:cfg.provider,
    environment:cfg.environment,
    credentials,
    options:{timeout:30000,debug:false}
  });
  return {client,cfg};
}

module.exports={paymentConfiguration,createClient};
