'use strict';
const {generateUPIQR}=require('upipay/qr');
const PLANS={mini:{amount:149,label:'Birth Chart Essentials'},complete:{amount:499,label:'Complete Vedic Report'},premium:{amount:999,label:'Premium Report + AI Q&A'}};
module.exports=async function(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST required'});
 const plan=PLANS[req.body?.planId];if(!plan)return res.status(400).json({error:'Unknown plan.'});
 try{
  const orderId='SA-'+Date.now()+'-'+Math.random().toString(36).slice(2,8).toUpperCase();
  const qr=await generateUPIQR({vpa:process.env.PAYMENT_VPA||'9953580047@ybl',name:process.env.PAYMENT_NAME||'Shresth Astro',amount:plan.amount,orderId,note:plan.label+' '+orderId,mode:'fixed'});
  return res.status(200).json({ok:true,orderId,amount:plan.amount,plan:plan.label,qrImage:qr.qrImage,upiUri:qr.upiUri,verification:'manual',warning:'QR generation does not confirm payment. Verify receipt manually.'});
 }catch(e){console.error('UPI QR generation failed',e);return res.status(500).json({error:'Could not generate payment QR.'});}
};
