'use strict';
const crypto=require('node:crypto');
const {promisify}=require('node:util');
const scrypt=promisify(crypto.scrypt);
const db=require('./_database');
const mailer=require('./_mailer');
const COOKIE_NAME='shresth_astro_session';
const SESSION_DAYS=30;
function hashToken(token){return crypto.createHash('sha256').update(token).digest('hex');}
function readCookies(header){
 const result={};
 for(const part of String(header||'').split(';')){const index=part.indexOf('=');if(index<0)continue;const key=part.slice(0,index).trim();try{result[key]=decodeURIComponent(part.slice(index+1).trim());}catch(_){}}
 return result;
}
function setSessionCookie(res,token,maxAgeSeconds){
 const parts=[COOKIE_NAME+'='+encodeURIComponent(token||''),'Path=/','HttpOnly','SameSite=Lax','Max-Age='+String(Math.max(0,maxAgeSeconds))];
 if(process.env.VERCEL==='1'||process.env.NODE_ENV==='production')parts.push('Secure');
 res.setHeader('Set-Cookie',parts.join('; '));
}
function verifySameOrigin(req){
 const origin=req.headers?.origin;if(!origin)return true;
 try{const parsed=new URL(origin);const host=String(req.headers['x-forwarded-host']||req.headers.host||'').split(',')[0].trim();return parsed.host.toLowerCase()===host.toLowerCase();}
 catch(_){return false;}
}
function passwordPolicy(password){
 if(typeof password!=='string'||password.length<12||password.length>256)return 'Use a password between 12 and 256 characters.';
 if(!/[A-Za-z]/.test(password)||!/[0-9]/.test(password))return 'The password must contain at least one letter and one number.';
 return null;
}
async function makePasswordHash(password){
 const salt=crypto.randomBytes(16);const derived=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});
 return 'scrypt$32768$'+salt.toString('hex')+'$'+derived.toString('hex');
}
async function checkPassword(password,stored){
 const parts=String(stored||'').split('$');if(parts.length!==4||parts[0]!=='scrypt'||parts[1]!=='32768')return false;
 const salt=Buffer.from(parts[2],'hex'),expected=Buffer.from(parts[3],'hex');if(salt.length!==16||expected.length!==64)return false;
 const actual=await scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024});return crypto.timingSafeEqual(actual,expected);
}
async function createSession(userId,res){
 const token=crypto.randomBytes(32).toString('base64url'),expiresAt=new Date(Date.now()+SESSION_DAYS*86400000);
 await db.query('DELETE FROM astro_sessions WHERE expires_at<NOW()');
 await db.query('INSERT INTO astro_sessions (token_hash,user_id,expires_at) VALUES ($1,$2,$3)',[hashToken(token),userId,expiresAt]);
 setSessionCookie(res,token,SESSION_DAYS*86400);
}
async function issueEmailToken(userId,purpose){
 const token=crypto.randomBytes(32).toString('base64url'),expiresAt=new Date(Date.now()+30*60*1000);
 await db.query('DELETE FROM astro_email_tokens WHERE user_id=$1 AND purpose=$2',[userId,purpose]);
 await db.query('INSERT INTO astro_email_tokens (token_hash,user_id,purpose,expires_at) VALUES ($1,$2,$3,$4)',[hashToken(token),userId,purpose,expiresAt]);
 return token;
}
async function currentUser(req){
 if(!db.isConfigured())return null;
 const token=readCookies(req.headers?.cookie)[COOKIE_NAME];if(!token||token.length>160)return null;
 const result=await db.query("SELECT u.id,u.email,u.display_name,u.created_at FROM astro_sessions s JOIN astro_users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>NOW() AND u.email_verified=true LIMIT 1",[hashToken(token)]);
 return result.rows[0]||null;
}
async function requireUser(req,res){
 if(!db.isConfigured()){res.status(503).json({ok:false,code:'DATABASE_NOT_CONFIGURED',error:'Account storage is not connected.'});return null;}
 const user=await currentUser(req);
 if(!user){res.status(401).json({ok:false,code:'AUTH_REQUIRED',error:'Sign in with a verified email address to continue.'});return null;}
 return user;
}
async function signUp({email,password,displayName}){
 const normalizedEmail=String(email||'').trim().toLowerCase(),name=String(displayName||'').trim();
 if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(normalizedEmail)||normalizedEmail.length>254)throw Object.assign(new Error('Enter a valid email address.'),{statusCode:400});
 if(!name||name.length>100)throw Object.assign(new Error('Enter a display name up to 100 characters.'),{statusCode:400});
 const policy=passwordPolicy(password);if(policy)throw Object.assign(new Error(policy),{statusCode:400});
 if(!mailer.isConfigured())throw Object.assign(new Error('Email verification is not configured. Contact the site administrator before creating an account.'),{statusCode:503,code:'EMAIL_NOT_CONFIGURED'});
 const passwordHash=await makePasswordHash(password),id=crypto.randomUUID();
 try{
  await db.query('INSERT INTO astro_users (id,email,password_hash,display_name,email_verified) VALUES ($1,$2,$3,$4,false)',[id,normalizedEmail,passwordHash,name]);
 }catch(error){if(error.code==='23505')throw Object.assign(new Error('An account already exists for this email address.'),{statusCode:409});throw error;}
 try{
  const token=await issueEmailToken(id,'verify'),link=String(process.env.APP_BASE_URL).replace(/\\/+$/,'')+'/verify-email.html?token='+encodeURIComponent(token);
  await mailer.sendEmail({to:normalizedEmail,subject:'Verify your Shresth Astro account',text:'Verify your account using this link: '+link+' . The link expires in 30 minutes.',html:'<p>Verify your Shresth Astro account.</p><p><a href="'+link+'">Verify email address</a></p><p>This link expires in 30 minutes.</p>'});
 }catch(error){await db.query('DELETE FROM astro_users WHERE id=$1',[id]).catch(()=>{});throw error;}
 return {id,email:normalizedEmail,display_name:name,verificationRequired:true};
}
async function verifyEmail(token,res){
 if(typeof token!=='string'||token.length<24||token.length>160)throw Object.assign(new Error('Invalid or expired verification link.'),{statusCode:400});
 const result=await db.query("SELECT user_id FROM astro_email_tokens WHERE token_hash=$1 AND purpose='verify' AND expires_at>NOW() LIMIT 1",[hashToken(token)]);
 if(!result.rowCount)throw Object.assign(new Error('This verification link is invalid or has expired.'),{statusCode:400});
 const userId=result.rows[0].user_id;
 await db.transaction(async tx=>{
  await tx.query('UPDATE astro_users SET email_verified=true,updated_at=NOW() WHERE id=$1',[userId]);
  await tx.query("DELETE FROM astro_email_tokens WHERE user_id=$1 AND purpose='verify'",[userId]);
 });
 await createSession(userId,res);
 return {verified:true};
}
async function signIn({email,password},res){
 const normalizedEmail=String(email||'').trim().toLowerCase();
 if(!normalizedEmail||typeof password!=='string'||password.length>256)throw Object.assign(new Error('Enter your email and password.'),{statusCode:400});
 const result=await db.query('SELECT id,email,password_hash,display_name,email_verified FROM astro_users WHERE email=$1 LIMIT 1',[normalizedEmail]);
 const user=result.rows[0],valid=user?await checkPassword(password,user.password_hash):false;
 if(!valid)throw Object.assign(new Error('Email or password is incorrect.'),{statusCode:401});
 if(!user.email_verified)throw Object.assign(new Error('Verify your email address before signing in.'),{statusCode:403,code:'EMAIL_NOT_VERIFIED'});
 await createSession(user.id,res);return {id:user.id,email:user.email,display_name:user.display_name};
}
async function signOut(req,res){
 const token=readCookies(req.headers?.cookie)[COOKIE_NAME];if(token)await db.query('DELETE FROM astro_sessions WHERE token_hash=$1',[hashToken(token)]);
 setSessionCookie(res,'',0);
}
module.exports={COOKIE_NAME,currentUser,requireUser,signUp,signIn,verifyEmail,signOut,verifySameOrigin,passwordPolicy,makePasswordHash,checkPassword,hashToken,issueEmailToken};
