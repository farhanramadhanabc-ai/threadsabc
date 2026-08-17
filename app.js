const qs=s=>document.querySelector(s), qsa=s=>[...document.querySelectorAll(s)];
const toast=msg=>{const t=qs('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
let accounts=[];
let posts=[];

async function api(url, options={}){
  const res=await fetch(url,{headers:{'content-type':'application/json',...(options.headers||{})},...options});
  const data=await res.json().catch(()=>({}));
  if(!res.ok) throw new Error(data.error||`Request gagal (${res.status})`);
  return data;
}

function navigate(view){
  qsa('.nav-item').forEach(x=>x.classList.toggle('active',x.dataset.view===view));
  qsa('.view').forEach(v=>v.classList.toggle('active-view',v.id===view));
}
qsa('.nav-item').forEach(btn=>btn.addEventListener('click',()=>navigate(btn.dataset.view)));
qsa('.settings-tab').forEach(btn=>btn.addEventListener('click',()=>{qsa('.settings-tab').forEach(x=>x.classList.remove('active'));btn.classList.add('active');qsa('.settings-page').forEach(x=>x.classList.remove('active-settings'));qs('#settings-'+btn.dataset.settings).classList.add('active-settings')}));
qsa('[data-toggle]').forEach(btn=>btn.addEventListener('click',()=>{const el=qs('#'+btn.dataset.toggle);el.type=el.type==='password'?'text':'password';btn.textContent=el.type==='password'?'Lihat':'Sembunyikan'}));

function accountName(id){return accounts.find(a=>a.id===id)?.username||'Akun dihapus'}
function formatDate(iso){if(!iso)return '-';try{return new Intl.DateTimeFormat('id-ID',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Jakarta'}).format(new Date(iso))}catch{return iso}}
function renderAccounts(){
  qs('#quickAccount').innerHTML='<option value="">Pilih akun Threads</option>'+accounts.map(a=>`<option value="${esc(a.id)}">${esc(a.username)}</option>`).join('');
  qs('#createAccounts').innerHTML=accounts.map(a=>`<option value="${esc(a.id)}">${esc(a.username)}</option>`).join('');
  qs('#accountRow').innerHTML=accounts.slice(0,4).map(a=>`<div class="account-mini"><div class="thread-icon">@</div><strong>${esc(a.username)}</strong><span><i class="active-dot"></i>Active</span></div>`).join('')+`<div class="account-mini"><strong>+${Math.max(0,accounts.length-4)}</strong><span>lainnya</span></div>`;
  qs('#accountCards').innerHTML=accounts.length?accounts.map(a=>`<div class="account-card"><div class="top"><strong>${esc(a.username)}</strong><span class="success">● Active</span></div><p class="muted">${esc(a.name||'Threads account')}</p><p class="muted">User ID: ${esc(a.userId)}</p><p class="muted">Token: ${esc(a.tokenMasked)}</p></div>`).join(''):'<div class="empty-inline">Belum ada akun. Buka Settings → Setup Threads.</div>';
  qs('#settingsAccounts').innerHTML=accounts.length?accounts.map(a=>`<div class="connected-item"><div><strong>${esc(a.username)}</strong><br><span>${esc(a.name||'')} • ${esc(a.userId)}</span></div><button class="ghost-btn small" data-remove-account="${esc(a.id)}">Hapus</button></div>`).join(''):'<p class="muted">Belum ada akun terhubung.</p>';
  qs('#threadsBadge').textContent=`${accounts.length} Akun`;
  qs('#threadsBadge').classList.toggle('ok',accounts.length>0);
  qsa('[data-remove-account]').forEach(b=>b.onclick=async()=>{if(!confirm('Hapus akun ini dari ABC Auto Poster?'))return;try{await api('/api/accounts/'+b.dataset.removeAccount,{method:'DELETE'});await loadAccounts();toast('Akun dihapus')}catch(e){toast(e.message)}});
}
async function loadAccounts(){accounts=await api('/api/accounts');renderAccounts()}

function renderPosts(){
  const today=posts.filter(p=>p.status==='scheduled').slice(0,5);
  qs('#scheduleList').innerHTML=today.length?today.map(p=>`<div class="schedule-item"><div class="time"><strong>${new Date(p.scheduledAt).toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})}</strong><span>${new Date(p.scheduledAt).toLocaleDateString('id-ID')}</span></div><div class="post-meta"><div class="thread-icon">@</div><div class="post-text"><strong>${esc(accountName(p.accountId))}</strong><p>${esc(p.text)}</p></div></div><span class="scheduled-badge">Scheduled</span><span>⋮</span></div>`).join(''):'<div class="empty-inline">Belum ada posting terjadwal.</div>';
  qs('#historyTable').innerHTML=posts.length?posts.slice(0,30).map(p=>`<div class="row"><strong>${esc(accountName(p.accountId))}</strong><span>${esc(formatDate(p.publishedAt||p.scheduledAt||p.createdAt))}</span><span class="status-${esc(p.status)}">${esc(p.status)}</span><button class="ghost-btn small" title="${esc(p.error||p.remoteId||'')}">Detail</button></div>`).join(''):'<div class="empty-inline">Belum ada riwayat posting.</div>';
  const schedules=posts.filter(p=>p.status==='scheduled');
  qs('#scheduleConfig').innerHTML=schedules.length?schedules.map(p=>`<div class="row"><strong>${esc(formatDate(p.scheduledAt))}</strong><span>${esc(accountName(p.accountId))}</span><span>Aktif</span><button class="ghost-btn small">${esc(p.text.slice(0,28))}…</button></div>`).join(''):'<div class="empty-inline">Belum ada jadwal. Buat dari Create Post.</div>';
}
async function loadPosts(){posts=await api('/api/posts?limit=100');renderPosts()}

async function loadDashboard(){
  const d=await api('/api/dashboard');
  const cards=qsa('.stat-card strong');
  if(cards[0])cards[0].textContent=d.stats.totalPosts;
  if(cards[1])cards[1].textContent=d.stats.scheduled;
  if(cards[2])cards[2].textContent=d.stats.failed;
  if(cards[3])cards[3].textContent=d.stats.activeAccounts;
}

qs('#quickText').addEventListener('input',e=>qs('#counter').textContent=`${e.target.value.length} / 500`);
qs('#postNow').addEventListener('click',async()=>{
  const text=qs('#quickText').value.trim(), accountId=qs('#quickAccount').value;
  if(!text)return toast('Tulis konten dulu');if(!accountId)return toast('Pilih akun Threads');
  const btn=qs('#postNow');btn.disabled=true;btn.textContent='Posting…';
  try{const r=await api('/api/posts',{method:'POST',body:JSON.stringify({accountId,text})});const failed=r.posts?.find(p=>p.status==='failed');if(failed)throw new Error(failed.error||'Posting gagal');qs('#quickText').value='';qs('#counter').textContent='0 / 500';toast('Berhasil diposting ke Threads');await Promise.all([loadPosts(),loadDashboard()])}catch(e){toast(e.message)}finally{btn.disabled=false;btn.innerHTML='➤ Post Sekarang <span>✓</span>'}
});
['#openAi','#openAi2','#openAi3'].forEach(id=>qs(id)?.addEventListener('click',()=>navigate('ai')));
qs('#gotoThreadsSetup').addEventListener('click',()=>{navigate('settings');qsa('.settings-tab').find(x=>x.dataset.settings==='threads').click()});

qs('#createMode').addEventListener('change',e=>qs('#scheduleDateWrap').classList.toggle('show-field',e.target.value==='schedule'));
qs('#publishCreate').addEventListener('click',async()=>{
  const text=qs('#createText').value.trim();const accountIds=[...qs('#createAccounts').selectedOptions].map(o=>o.value);const mode=qs('#createMode').value;
  if(!text||!accountIds.length)return toast('Isi konten dan pilih minimal satu akun');
  const payload={accountIds,text,imageUrl:qs('#createImageUrl').value.trim()};
  if(mode==='schedule'){const dt=qs('#createScheduledAt').value;if(!dt)return toast('Pilih tanggal dan jam');payload.scheduledAt=new Date(dt).toISOString()}
  const btn=qs('#publishCreate');btn.disabled=true;btn.textContent=mode==='schedule'?'Menjadwalkan…':'Posting…';
  try{const r=await api('/api/posts',{method:'POST',body:JSON.stringify(payload)});const failed=r.posts?.filter(p=>p.status==='failed');qs('#createResult').textContent=failed?.length?`${failed.length} akun gagal. Cek History.`:`${r.posts.length} post berhasil ${mode==='schedule'?'dijadwalkan':'diproses'}.`;toast(mode==='schedule'?'Jadwal tersimpan':'Posting selesai');await Promise.all([loadPosts(),loadDashboard()])}catch(e){qs('#createResult').textContent=e.message;toast(e.message)}finally{btn.disabled=false;btn.textContent='Publish Post'}
});

async function loadSettings(){
  const s=await api('/api/settings');
  qs('#geminiModel').value=s.geminiModel||'gemini-3.6-flash';
  qs('#geminiKey').value='';qs('#geminiKey').placeholder=s.geminiConfigured?`Tersimpan (${s.geminiKeyMasked})`:'AIza...';
  qs('#geminiBadge').textContent=s.geminiConfigured?'Terhubung':'Belum Terhubung';qs('#geminiBadge').classList.toggle('ok',s.geminiConfigured);
}
qs('#saveGemini').addEventListener('click',async()=>{const apiKey=qs('#geminiKey').value.trim(),geminiModel=qs('#geminiModel').value;try{await api('/api/settings',{method:'PUT',body:JSON.stringify({...(apiKey?{geminiKey:apiKey}:{}),geminiModel})});qs('#geminiKey').value='';await loadSettings();qs('#geminiResult').textContent='Gemini disimpan terenkripsi di server.';toast('Setup Gemini tersimpan')}catch(e){toast(e.message)}});
qs('#testGemini').addEventListener('click',async()=>{const btn=qs('#testGemini');btn.disabled=true;qs('#geminiResult').textContent='Menguji koneksi…';try{const r=await api('/api/settings/gemini/test',{method:'POST',body:JSON.stringify({apiKey:qs('#geminiKey').value.trim(),model:qs('#geminiModel').value})});qs('#geminiResult').textContent=`✓ Gemini terhubung. Respons: ${r.preview}`;}catch(e){qs('#geminiResult').textContent='✕ '+e.message}finally{btn.disabled=false}});
qs('#testThreads').addEventListener('click',async()=>{const token=qs('#threadsToken').value.trim();if(!token)return toast('Masukkan access token');qs('#threadsResult').textContent='Menguji token ke Meta…';try{const r=await api('/api/accounts/test',{method:'POST',body:JSON.stringify({token})});qs('#threadsResult').textContent=`✓ Terhubung sebagai @${r.profile.username} (${r.profile.id})`;}catch(e){qs('#threadsResult').textContent='✕ '+e.message}});
qs('#saveThreads').addEventListener('click',async()=>{const token=qs('#threadsToken').value.trim();if(!token)return toast('Masukkan access token');const btn=qs('#saveThreads');btn.disabled=true;btn.textContent='Menghubungkan…';try{const r=await api('/api/accounts',{method:'POST',body:JSON.stringify({token})});qs('#threadsToken').value='';qs('#threadsResult').textContent=`✓ ${r.username} berhasil dihubungkan.`;await Promise.all([loadAccounts(),loadDashboard()]);toast('Akun Threads terhubung')}catch(e){qs('#threadsResult').textContent='✕ '+e.message;toast(e.message)}finally{btn.disabled=false;btn.textContent='+ Hubungkan Akun'}});

qs('#generateDemo').addEventListener('click',async()=>{const brief=qs('#aiBrief').value.trim(),tone=qs('#aiTone').value;if(!brief)return toast('Isi brief dulu');const btn=qs('#generateDemo');btn.disabled=true;btn.textContent='✦ Generating…';qs('#aiOutput').innerHTML='<div class="empty-inline">Gemini sedang membuat konten…</div>';try{const r=await api('/api/ai/generate',{method:'POST',body:JSON.stringify({brief,tone,count:3})});qs('#aiOutput').innerHTML=r.variants.map((v,i)=>`<div class="output-card"><strong>Variasi ${i+1}</strong><p>${esc(v).replace(/\n/g,'<br>')}</p><button class="ghost-btn small" data-copy="${i}">Copy</button></div>`).join('');qsa('[data-copy]').forEach((b,i)=>b.onclick=()=>{navigator.clipboard?.writeText(r.variants[i]);toast('Konten disalin')})}catch(e){qs('#aiOutput').innerHTML=`<div class="empty-inline">${esc(e.message)}</div>`;toast(e.message)}finally{btn.disabled=false;btn.textContent='✦ Generate dengan Gemini'}});
qs('#addSchedule').addEventListener('click',()=>navigate('create'));

async function init(){
  try{await Promise.all([loadAccounts(),loadSettings()]);await Promise.all([loadPosts(),loadDashboard()])}
  catch(e){console.error(e);toast('Backend tidak terhubung: '+e.message)}
}
init();
