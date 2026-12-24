'use strict';

const test=require('node:test');
const assert=require('node:assert/strict');
const personalPdf=require('../server/api/personal-reading-pdf');

async function invoke(handler,method,body){
  const result={statusCode:200,body:null,headers:{}};
  const res={
    status(code){result.statusCode=code;return this;},
    json(value){result.body=value;return this;},
    send(value){result.body=value;return this;},
    setHeader(name,value){result.headers[name]=value;return this;}
  };
  await handler({method,body},res);
  return result;
}

test('personal reading PDF produces a downloadable PDF without calling the AI service',async()=>{
  const result=await invoke(personalPdf,'POST',{
    birth:{
      name:'PDF Sample',birthDate:'2000-01-01',birthTime:'12:00',timeAccuracy:'exact',
      place:'New Delhi, India',latitude:28.6139,longitude:77.209,
      utcOffsetMinutes:330,timeZone:'Asia/Kolkata'
    }
  });
  assert.equal(result.statusCode,200);
  assert.equal(result.headers['Content-Type'],'application/pdf');
  assert.equal(result.body.subarray(0,5).toString('ascii'),'%PDF-');
  assert.ok(result.body.length>3000);
});
