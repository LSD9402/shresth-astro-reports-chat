'use strict';
const buckets=new Map();
function checkRateLimit(req,res,{bucket='default',max=30,windowMs=60000}={}){
 const forwarded=String(req.headers?.['x-forwarded-for']||'').split(',')[0].trim();
 const ip=forwarded||req.socket?.remoteAddress||'unknown';
 const key=bucket+':'+ip,now=Date.now();
 const current=buckets.get(key)||{start:now,count:0};
 if(now-current.start>=windowMs){current.start=now;current.count=0;}
 current.count+=1;buckets.set(key,current);
 if(buckets.size>5000){for(const [k,v] of buckets)if(now-v.start>windowMs*2)buckets.delete(k);}
 if(current.count>max){
  res.setHeader('Retry-After',String(Math.max(1,Math.ceil((current.start+windowMs-now)/1000))));
  res.status(429).json({ok:false,code:'RATE_LIMITED',error:'Too many requests. Please wait before trying again.'});
  return false;
 }
 return true;
}
module.exports={checkRateLimit};
