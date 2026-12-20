'use strict';
module.exports=function(req,res){
 if(req.method!=='GET') return res.status(405).json({error:'GET required'});
 return res.status(200).json({
  ok:true,
  service:'Shresth Astro Reports & Chat',
  runtime:process.version,
  checks:{staticFrontend:'served',apiFunctions:'active'},
  configuration:{vercelAiGateway:'request-scoped OIDC or AI_GATEWAY_API_KEY'}
 });
};
