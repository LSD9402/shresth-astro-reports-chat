'use strict';
function available(name){try{require.resolve(name);return true;}catch(_){return false;}}
module.exports=function(req,res){
 if(req.method!=='GET') return res.status(405).json({error:'GET required'});
 return res.status(200).json({ok:true,service:'Shresth Astro Reports & Chat',runtime:process.version,dependencies:{astronomyEngine:available('astronomy-engine'),upipayQr:available('upipay/qr')},configuration:{freeLlmApi:Boolean(process.env.FREELLMAPI_BASE_URL&&process.env.FREELLMAPI_API_KEY)}});
};
