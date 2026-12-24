'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');

const ENV_KEYS=[
  'AI_GATEWAY_API_KEY','AI_GATEWAY_MODEL','QWEN_API_BASE_URL','QWEN_API_KEY',
  'QWEN_MODEL','QWEN_CHAT_MODEL','QWEN_REPORT_MODEL'
];
function withEnv(values,fn){
  const previous={};
  for(const key of ENV_KEYS) previous[key]=process.env[key];
  try{
    for(const key of ENV_KEYS) delete process.env[key];
    Object.assign(process.env,values);
    return fn();
  }finally{
    for(const key of ENV_KEYS){
      if(previous[key]===undefined) delete process.env[key];
      else process.env[key]=previous[key];
    }
  }
}

test('Vercel AI Gateway defaults to the aligned Qwen model and compatible URL',()=>{
  withEnv({AI_GATEWAY_API_KEY:'gateway-test-key'},()=>{
    const {config,modelFor}=require('../api/_ai-engine');
    const c=config();
    assert.equal(c.configured,true);
    assert.equal(c.base,'https://ai-gateway.vercel.sh/v1');
    assert.equal(c.provider,'Vercel AI Gateway');
    assert.equal(modelFor('chat'),'alibaba/qwen3.8-27b');
    assert.equal(modelFor('report'),'alibaba/qwen3.8-27b');
  });
});

test('self-hosted endpoint settings override gateway routing and keep separate model aliases',()=>{
  withEnv({
    AI_GATEWAY_API_KEY:'gateway-test-key',
    QWEN_API_BASE_URL:'https://gpu.example.test/v1',
    QWEN_API_KEY:'self-hosted-test-key',
    QWEN_MODEL:'astro-qwen',
    QWEN_CHAT_MODEL:'astro-chat',
    QWEN_REPORT_MODEL:'astro-report'
  },()=>{
    const {config,modelFor}=require('../api/_ai-engine');
    const c=config();
    assert.equal(c.configured,true);
    assert.equal(c.base,'https://gpu.example.test/v1');
    assert.equal(c.provider,'OpenAI-compatible Qwen endpoint');
    assert.equal(modelFor('chat'),'astro-chat');
    assert.equal(modelFor('report'),'astro-report');
  });
});

test('endpoint without a credential is not marked configured',()=>{
  withEnv({QWEN_API_BASE_URL:'https://gpu.example.test/v1'},()=>{
    const {config}=require('../api/_ai-engine');
    assert.equal(config().configured,false);
  });
});
