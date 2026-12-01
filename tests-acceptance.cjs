const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {webcrypto,randomUUID}=require('node:crypto');
function harness({outcome='succeeded',storageFail=false,enabled=true,saved,postThrow=false,mutateIntent,mutateLogin,loginStorageFail=false,loginStorageDrop=false,sessionStatus=200,completeStatus=200,completeJsonFail=false,completeNetworkFail=false}={}){
 const elements={},data=saved||new Map(),local=new Map([['discord-event-poster.webhook','PRIVATE_OLD_URL'],['other','keep']]),calls=[],alerts=[];
 const el=id=>elements[id]??={value:'',disabled:false,innerHTML:'',textContent:'',dataset:{},listeners:{},classList:{add(){},remove(){},toggle(){},contains(){return false}},addEventListener(k,f){this.listeners[k]=f;},focus(){}};
 const listeners={},popup={closed:false,close(){this.closed=true;}},uuid=randomUUID(),now=Date.now();
 const ctx={document:{getElementById:el,body:{appendChild(){}},createElement(type){return {appendChild(){},remove(){},submit(){setTimeout(()=>{listeners.message?.({origin:'https://evil.invalid',source:popup,data:{type:'discord-event-poster.oauth2',state:'a'.repeat(64),handoff:'f'.repeat(64)}});listeners.message?.({origin:'https://discord-event-poster-api.monma5435.workers.dev',source:{},data:{type:'discord-event-poster.oauth2',state:'a'.repeat(64),handoff:'e'.repeat(64)}});listeners.message?.({origin:'https://discord-event-poster-api.monma5435.workers.dev',source:popup,data:{type:'discord-event-poster.oauth2',state:'a'.repeat(64),handoff:'b'.repeat(64)}});},0);}};}},window:{scrollTo(){},open(){return popup;},addEventListener(type,fn){listeners[type]=fn;},removeEventListener(type){delete listeners[type];}},localStorage:{removeItem:k=>local.delete(k)},sessionStorage:{getItem:k=>data.get(k)||null,setItem:(k,v)=>{if(loginStorageDrop&&k.endsWith('session.oauth2'))return;if(loginStorageFail&&k.endsWith('session.oauth2'))throw new Error('PRIVATE_STORAGE');if(storageFail&&k.endsWith('operations.v1'))throw new Error('PRIVATE_STORAGE');data.set(k,v)},removeItem:k=>data.delete(k)},crypto:webcrypto,TextEncoder,URL,AbortController,setTimeout,clearTimeout,setInterval,clearInterval,alert:s=>alerts.push(s),confirm:()=>true,fetch:async(url,opts)=>{
   calls.push({url,opts});const path=new URL(url).pathname;let body;
   if(path==='/api/oauth/complete')body={token:'oauth2.'+'a'.repeat(64)+'.'+(now+3600000)+'.'+'b'.repeat(64),expiresAt:now+3600000};
   else if(path==='/api/session')body={authenticated:true,capabilities:{forumPosts:enabled,apiVersion:1,officialImagePreview:true,postPayloadVersions:[1,2]}};
   else if(path==='/api/forum/image-preview'){const p=JSON.parse(opts.body);body={apiVersion:2,status:'no_image',officialUrl:p.officialUrl,imageUrl:null,source:null,reasonCode:'NO_OFFICIAL_URL',previewTicket:'TEST_ONLY_TICKET',expiresAt:Date.now()+600000};}
   else if(path==='/api/forum/post-intents'){const p=JSON.parse(opts.body),hash=await ctx.window.PosterClient.hash(p);body={apiVersion:1,operationId:uuid,idempotencyKey:'v1.eA.'+'c'.repeat(64),payloadHash:hash,issuedAt:new Date(now).toISOString(),expiresAt:new Date(now+2592000000).toISOString(),status:'not_started'};}
   else {if(postThrow&&opts.method==='POST')throw new Error('PRIVATE_NETWORK');body={apiVersion:1,operationId:uuid,status:outcome,replayed:false,attempt:1,expiresAt:new Date(now+2592000000).toISOString(),safeToRetry:false,retryAfterSeconds:outcome==='retryable'?60:null,error:outcome==='unknown'?{code:'OUTCOME_UNKNOWN',message:'PRIVATE_UPSTREAM'}:null,result:outcome==='succeeded'?{guildId:'456',forumId:'123',threadId:'789',messageId:'790',url:'javascript:alert(1)'}:null};}
   if(path==='/api/forum/post-intents'&&mutateIntent)body=mutateIntent(body);
   if(path==='/api/oauth/complete'){if(completeNetworkFail)throw new Error('PRIVATE_NETWORK');if(mutateLogin)body=mutateLogin(body);}
   const status=path==='/api/session'?sessionStatus:path==='/api/oauth/complete'?completeStatus:200;
   return {ok:status>=200&&status<300,status,headers:{get:()=>null},json:async()=>{if(completeJsonFail&&path==='/api/oauth/complete')throw new Error('PRIVATE_JSON');return body;}};
 }};
 vm.createContext(ctx);for(const name of ['poster-client.js','app.js'])vm.runInContext(fs.readFileSync(name,'utf8'),ctx);
 const prepare=()=>{el('source').value='【東京】『試験』説明';el('parse').onclick();el('review').onclick();};
 const login=async()=>{popup.closed=false;await el('worker-login').onclick();};
 return {el,data,local,calls,alerts,prepare,login,post:async()=>{await el('review').onclick();await el('post').onclick();},ctx};
}
test('analysis/preview works without login; posting cannot issue or dispatch',async()=>{const h=harness();h.prepare();assert.match(h.el('preview').innerHTML,/試験/);await h.post();assert.equal(h.calls.length,0);assert.match(h.el('auth-status').textContent,/ログイン/);});
test('server capability false stops posting; old URL removed without touching other storage',async()=>{const h=harness({enabled:false});h.prepare();await h.login();await h.post();assert.equal(h.calls.filter(c=>c.url.endsWith('post-intents')).length,0);assert.equal(h.local.has('discord-event-poster.webhook'),false);assert.equal(h.local.get('other'),'keep');});
test('Bot flow stores keys not body; no direct Discord POST; trusted link rebuilt',async()=>{const h=harness();h.prepare();await h.login();await h.post();assert.match(h.el('post-results').innerHTML,/成功/);assert.match(h.el('post-results').innerHTML,/https:\/\/discord.com\/channels\/456\/789\/790/);assert.ok(!h.el('post-results').innerHTML.includes('javascript:'));const stored=h.data.get('discord-event-poster.operations.v1');assert.ok(!stored.includes('説明'));assert.ok(!stored.includes('試験'));assert.ok(h.calls.every(c=>new URL(c.url).hostname==='discord-event-poster-api.monma5435.workers.dev'));await h.post();assert.equal(h.calls.filter(c=>c.url.endsWith('/posts')).length,1);});
test('unknown excludes ordinary retry; upstream text is not rendered',async()=>{const h=harness({outcome:'unknown'});h.prepare();await h.login();await h.post();await h.post();assert.match(h.el('post-results').innerHTML,/結果不明/);assert.ok(!h.el('post-results').innerHTML.includes('PRIVATE_UPSTREAM'));assert.equal(h.calls.filter(c=>c.url.endsWith('/posts')).length,1);});
test('POST response loss only queries same operation, never issues another key',async()=>{const h=harness({postThrow:true});h.prepare();await h.login();await h.post();assert.equal(h.calls.filter(c=>c.url.endsWith('/posts')).length,1);assert.equal(h.calls.filter(c=>c.url.endsWith('post-intents')).length,1);assert.equal(h.calls.filter(c=>c.opts.method==='GET'&&c.url.includes('/posts/')).length,1);assert.match(h.el('post-results').innerHTML,/成功/);});
test('storage failure prevents Bot request',async()=>{const h=harness({storageFail:true});h.prepare();await h.login();await h.post();assert.equal(h.calls.filter(c=>c.url.endsWith('/posts')).length,0);assert.match(h.el('post-results').innerHTML,/保存/);});
test('coerced operation metadata is rejected before any posting request',async()=>{for(const change of [b=>({...b,operationId:[b.operationId]}),b=>({...b,payloadHash:[b.payloadHash]}),b=>({...b,issuedAt:[b.issuedAt]})]){const h=harness({mutateIntent:change});h.prepare();await h.login();await h.post();assert.equal(h.calls.filter(c=>c.url.endsWith('/posts')).length,0);assert.match(h.el('post-results').innerHTML,/応答/);}});
test('XSS escaped in cards/preview; no Webhook send/fallback source',()=>{const h=harness();h.el('source').value='【東京】『<img src=x onerror=alert(1)>』<script>alert(1)</script>';h.el('parse').onclick();h.el('review').onclick();for(const id of ['cards','preview'])assert.ok(!h.el(id).innerHTML.includes('<script>')&&!h.el(id).innerHTML.includes('<img'));const code=fs.readFileSync('app.js','utf8')+fs.readFileSync('poster-client.js','utf8');assert.ok(!code.includes('parseWebhook'));assert.ok(!code.includes('wait=true'));assert.ok(!code.includes('api/webhooks/'));});

test('forged postMessage origin/source ignored, only opening popup can complete login',async()=>{const h=harness();await h.login();const calls=h.calls.filter(c=>c.url.endsWith('/api/oauth/complete'));assert.equal(calls.length,1);assert.equal(JSON.parse(calls[0].opts.body).handoff,'b'.repeat(64));});
test('popup blocked fails closed and legacy session removal preserves other storage',async()=>{const saved=new Map([['discord-event-poster.session','OLD_SESSION'],['other','keep'],['discord-event-poster.operations.v1','[]']]),h=harness({saved});assert.equal(saved.has('discord-event-poster.session'),false);assert.equal(saved.get('other'),'keep');assert.equal(saved.get('discord-event-poster.operations.v1'),'[]');h.ctx.window.open=()=>null;await h.login();assert.equal(h.calls.length,0);assert.match(h.el('auth-status').textContent,/ログインできません/);});

// These cases reproduce each post-200 failure without contacting Discord or using credentials.
const sessionKey='discord-event-poster.session.oauth2';
const expiryReply=expiresAt=>({token:'oauth2.'+'a'.repeat(64)+'.'+expiresAt+'.'+'b'.repeat(64),expiresAt});
for(const [name,options,code] of [
 ['token shape',{mutateLogin:d=>({...d,token:'PRIVATE_TOKEN'})},'LOGIN_TOKEN_INVALID'],
 ['null body',{mutateLogin:()=>null},'LOGIN_TOKEN_INVALID'],
 ['expiry type',{mutateLogin:d=>({...d,expiresAt:String(d.expiresAt)})},'LOGIN_EXPIRY_INVALID'],
 ['expiry mismatch',{mutateLogin:d=>({...d,expiresAt:d.expiresAt-1})},'LOGIN_EXPIRY_MISMATCH'],
 ['expired',{mutateLogin:()=>expiryReply(Date.now()-1000)},'LOGIN_EXPIRED'],
 ['server clock ahead',{mutateLogin:()=>expiryReply(Date.now()+3660000)},'LOGIN_CLOCK_AHEAD'],
 ['storage throws',{loginStorageFail:true},'STORAGE_UNAVAILABLE'],
 ['storage silently drops',{loginStorageDrop:true},'STORAGE_UNAVAILABLE'],
 ['invalid JSON',{completeJsonFail:true},'RESPONSE_INVALID'],
 ['network failure',{completeNetworkFail:true},'NETWORK_UNKNOWN'],
 ['complete rejects',{completeStatus:503},'LOGIN_COMPLETE_REJECTED']
])test('login diagnoses '+name+' without leaking response or starting posts',async()=>{
 const h=harness({enabled:false,...options});h.prepare();await h.login();
 const text=h.el('auth-status').textContent;
 assert.ok(text.includes('complete/'+code));assert.ok(!text.includes('PRIVATE_'));assert.ok(!text.includes('oauth2.'));
 assert.equal(h.data.has(sessionKey),false);assert.equal(h.calls.some(c=>c.url.endsWith('/api/session')),false);
 assert.equal(h.calls.some(c=>c.url.includes('/api/forum/')),false);assert.equal(h.el('worker-login').disabled,false);
});
test('session 401 after successful complete clears saved session and identifies second stage',async()=>{
 const h=harness({enabled:false,sessionStatus:401});await h.login();
 assert.match(h.el('auth-status').textContent,/session\/SESSION_EXPIRED/);assert.equal(h.data.has(sessionKey),false);
 assert.equal(h.calls.filter(c=>c.url.endsWith('/api/session')).length,1);
});
test('51 minutes remaining passes validation and retains session with posts disabled',async()=>{
 const h=harness({enabled:false,mutateLogin:()=>expiryReply(Date.now()+3060000)});await h.login();
 assert.match(h.el('auth-status').textContent,/ログインしました/);assert.match(h.el('auth-status').textContent,/まだ公開/);
 assert.equal(h.data.has(sessionKey),true);assert.equal(h.calls.some(c=>c.url.includes('/api/forum/')),false);
});
test('unknown exception text and code are never displayed as login diagnostics',async()=>{
 const h=harness();h.ctx.window.open=()=>{throw {code:'PRIVATE_TOKEN',message:'PRIVATE_SECRET'};};await h.login();
 assert.match(h.el('auth-status').textContent,/complete\/LOGIN_UNKNOWN/);assert.ok(!h.el('auth-status').textContent.includes('PRIVATE_'));
});

test('regionless event reaches the posting transport with title-only thread and no region line',async()=>{
 const h=harness();h.el('source').value='『地域なし試験』\n1/15〜3/31\n説明\n公式URL：i-ku-kan.com/department。';h.el('parse').onclick();
 await h.login();await h.post();
 const call=h.calls.find(c=>c.url.endsWith('/posts'));assert.ok(call);
 const p=JSON.parse(call.opts.body);assert.equal(p.threadName,'地域なし試験');assert.ok(!p.content.includes('開催地域'));assert.match(p.content,/https:\/\/i-ku-kan.com\/department/);assert.match(h.el('post-results').innerHTML,/成功/);
});
