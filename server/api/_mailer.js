'use strict';
function isConfigured(){return Boolean(process.env.RESEND_API_KEY&&process.env.MAIL_FROM&&process.env.APP_BASE_URL);}
async function sendEmail({to,subject,text,html}){
 if(!isConfigured()){const e=new Error('Email delivery is not configured.');e.code='EMAIL_NOT_CONFIGURED';throw e;}
 const response=await fetch('https://api.resend.com/emails',{
  method:'POST',
  headers:{Authorization:'Bearer '+process.env.RESEND_API_KEY,'Content-Type':'application/json'},
  body:JSON.stringify({from:process.env.MAIL_FROM,to:[to],subject,text,html}),
  signal:AbortSignal.timeout(15000)
 });
 if(!response.ok){const error=await response.text().catch(()=> '');const e=new Error('Email delivery provider returned HTTP '+response.status+'.');e.code='EMAIL_DELIVERY_FAILED';e.providerDetail=error.slice(0,300);throw e;}
 return response.json();
}
module.exports={isConfigured,sendEmail};
