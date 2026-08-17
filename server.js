const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const store = require('./lib/store');
const gemini = require('./lib/gemini');
const threads = require('./lib/threads');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const MIME = { '.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.json':'application/json; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon' };
let workerBusy = false;

function send(res, status, data, headers = {}) {
  const body = typeof data === 'string' ? data : JSON.stringify(data);
  res.writeHead(status, { 'content-type': typeof data === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', 'cache-control':'no-store', ...headers });
  res.end(body);
}
function json(res, data, status=200){ send(res,status,data); }
function auth(req, res) {
  const expectedUser = process.env.APP_USERNAME;
  const expectedPass = process.env.APP_PASSWORD;
  if (!expectedUser || !expectedPass) return true;
  const h = req.headers.authorization || '';
  if (h.startsWith('Basic ')) {
    const [u,p] = Buffer.from(h.slice(6), 'base64').toString().split(':');
    if (u === expectedUser && p === expectedPass) return true;
  }
  send(res, 401, 'Authentication required', { 'www-authenticate':'Basic realm="ABC Threads Auto Poster"' });
  return false;
}
async function body(req) {
  let raw=''; for await (const chunk of req) { raw += chunk; if (raw.length > 2_000_000) throw new Error('Payload terlalu besar'); }
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { throw new Error('JSON tidak valid'); }
}
function safeError(err){ return String(err?.message || err || 'Unknown error').slice(0,500); }

async function postToAccount(accountId, text, imageUrl) {
  const account = store.getAccount(accountId);
  if (!account || !account.active) throw new Error('Akun Threads tidak ditemukan/nonaktif.');
  return threads.publish({ userId: account.userId, token: account.token, text, imageUrl });
}
async function processScheduled() {
  if (workerBusy) return; workerBusy = true;
  try {
    for (const p of store.duePosts()) {
      store.updatePost(p.id, { status:'publishing', attempts:(p.attempts||0)+1 });
      try {
        const result = await postToAccount(p.accountId, p.text, p.imageUrl);
        store.updatePost(p.id, { status:'published', publishedAt:new Date().toISOString(), remoteId:result.mediaId, error:'' });
      } catch (e) {
        const attempts=(p.attempts||0)+1;
        store.updatePost(p.id, { status: attempts >= 3 ? 'failed' : 'scheduled', scheduledAt: attempts >= 3 ? p.scheduledAt : new Date(Date.now()+5*60_000).toISOString(), error:safeError(e), attempts });
      }
    }
  } finally { workerBusy = false; }
}
setInterval(processScheduled, 30_000); setTimeout(processScheduled, 2_000);

async function apiRoute(req,res,url){
  const method=req.method;
  if(method==='GET' && url.pathname==='/api/health') return json(res,{ok:true,time:new Date().toISOString(),version:'2.0.0'});
  if(method==='GET' && url.pathname==='/api/settings') return json(res,store.publicSettings());
  if(method==='PUT' && url.pathname==='/api/settings') return json(res,store.saveSettings(await body(req)));
  if(method==='POST' && url.pathname==='/api/settings/gemini/test'){
    const b=await body(req); const key=b.apiKey || store.getGeminiSecret(); const model=b.model || store.getGeminiModel();
    return json(res,await gemini.testConnection({apiKey:key,model}));
  }
  if(method==='GET' && url.pathname==='/api/accounts') return json(res,store.listAccounts());
  if(method==='POST' && url.pathname==='/api/accounts/test'){
    const b=await body(req); if(!b.token) return json(res,{error:'Access token wajib diisi.'},400);
    const profile=await threads.getProfile(b.token); return json(res,{ok:true,profile});
  }
  if(method==='POST' && url.pathname==='/api/accounts'){
    const b=await body(req); if(!b.token) return json(res,{error:'Access token wajib diisi.'},400);
    const profile=await threads.getProfile(b.token);
    const saved=store.addAccount({username:`@${profile.username}`,userId:profile.id,name:profile.name,token:b.token});
    return json(res,saved,201);
  }
  if(method==='DELETE' && url.pathname.startsWith('/api/accounts/')){ store.removeAccount(url.pathname.split('/').pop()); return json(res,{ok:true}); }
  if(method==='POST' && url.pathname==='/api/ai/generate'){
    const b=await body(req); if(!b.brief?.trim()) return json(res,{error:'Brief wajib diisi.'},400);
    const variants=await gemini.generateContent({apiKey:store.getGeminiSecret(),model:store.getGeminiModel(),brief:b.brief,tone:b.tone||'FOMO / Urgency',count:Math.min(5,Math.max(1,Number(b.count)||3)),language:b.language||'Bahasa Indonesia'});
    return json(res,{variants});
  }
  if(method==='GET' && url.pathname==='/api/posts') return json(res,store.listPosts(Number(url.searchParams.get('limit')||100)));
  if(method==='POST' && url.pathname==='/api/posts'){
    const b=await body(req); const ids=Array.isArray(b.accountIds)?b.accountIds:[b.accountId].filter(Boolean);
    if(!ids.length || !b.text?.trim()) return json(res,{error:'Pilih akun dan isi konten.'},400);
    const scheduledAt=b.scheduledAt?new Date(b.scheduledAt):null;
    if(scheduledAt && Number.isNaN(scheduledAt.getTime())) return json(res,{error:'Jadwal tidak valid.'},400);
    const rows=[];
    for(const accountId of ids){
      if(scheduledAt && scheduledAt > new Date()) rows.push(store.addPost({accountId,text:b.text,imageUrl:b.imageUrl||'',status:'scheduled',scheduledAt:scheduledAt.toISOString()}));
      else {
        const row=store.addPost({accountId,text:b.text,imageUrl:b.imageUrl||'',status:'publishing'});
        try{const result=await postToAccount(accountId,b.text,b.imageUrl);rows.push(store.updatePost(row.id,{status:'published',publishedAt:new Date().toISOString(),remoteId:result.mediaId,error:''}));}
        catch(e){rows.push(store.updatePost(row.id,{status:'failed',error:safeError(e)}));}
      }
    }
    return json(res,{posts:rows},201);
  }
  if(method==='GET' && url.pathname==='/api/dashboard'){
    const posts=store.listPosts(1000), accounts=store.listAccounts(); const today=new Date().toISOString().slice(0,10);
    const scheduledToday=posts.filter(p=>p.status==='scheduled'&&String(p.scheduledAt||'').slice(0,10)===today);
    return json(res,{stats:{totalPosts:posts.filter(p=>p.status==='published').length,scheduled:posts.filter(p=>p.status==='scheduled').length,activeAccounts:accounts.filter(a=>a.active).length,failed:posts.filter(p=>p.status==='failed').length},scheduledToday:scheduledToday.slice(0,10),recent:posts.slice(0,10)});
  }
  return json(res,{error:'API route tidak ditemukan'},404);
}

const server=http.createServer(async(req,res)=>{
  try{
    if(!auth(req,res)) return;
    const url=new URL(req.url,`http://${req.headers.host||'localhost'}`);
    if(url.pathname.startsWith('/api/')) return await apiRoute(req,res,url);
    let target=url.pathname==='/'?'/index.html':url.pathname;
    target=path.normalize(target).replace(/^([.][.][/\\])+/, '');
    const file=path.join(ROOT,target);
    if(!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res,404,'Not found');
    res.writeHead(200,{'content-type':MIME[path.extname(file)]||'application/octet-stream','cache-control':'no-cache'});fs.createReadStream(file).pipe(res);
  }catch(e){console.error(e);json(res,{error:safeError(e)},500);}
});
server.listen(PORT,()=>console.log(`ABC Threads Auto Poster running on http://localhost:${PORT}`));
