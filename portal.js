'use strict';
(()=>{
const API='https://dgrkoxdqpatedbjyvbwo.supabase.co/functions/v1/academy',ROOT='/auvd-rmrp/',KEY='auvd-session-v1',STATE='auvd-oauth-state-v1',VERIFIER='auvd-oauth-verifier-v1',originalFetch=window.fetch.bind(window);
const getToken=()=>sessionStorage.getItem(KEY)||'';
const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/g,'');
const random=()=>base64url(crypto.getRandomValues(new Uint8Array(32)));
const call=(path,options={})=>{const h=new Headers(options.headers||{}),token=getToken();if(token)h.set('Authorization','Bearer '+token);return originalFetch(API+path,{...options,headers:h,credentials:'omit',cache:'no-store',redirect:'error'});};
async function request(path,data){const res=await call('/api/'+path,data===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await res.json();if(!res.ok)throw Error(result.error||'Не удалось выполнить запрос.');return result;}
window.fetch=(input,init)=>{if(typeof input==='string'&&input.startsWith('/api/'))return call(input,init);return originalFetch(input,init);};
let settings={discord:false},error='';
async function login(){if(!settings.discord)return;const state=random(),verifier=random();sessionStorage.setItem(STATE,state);sessionStorage.setItem(VERIFIER,verifier);
 const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
 const url=new URL('https://discord.com/oauth2/authorize');url.search=new URLSearchParams({client_id:'1588493644455878800',response_type:'code',redirect_uri:location.origin+ROOT,scope:'identify guilds.members.read',state,code_challenge:challenge,code_challenge_method:'S256',prompt:'consent'});location.assign(url.href);
}
async function logout(){try{await request('auth/logout',{})}finally{sessionStorage.removeItem(KEY);location.replace(ROOT)}}
const media=new Map();
async function mediaUrl(path){if(!/^\/media\/[a-z0-9-]+\.(mp4|pdf|webp)$/.test(path))throw Error('Недопустимый файл');
 if(!media.has(path))media.set(path,(async()=>{const r=await call('/private'+path);if(!r.ok)throw Error('Материал недоступен');return URL.createObjectURL(await r.blob())})().catch(e=>{media.delete(path);throw e}));return media.get(path);
}
const script=code=>new Promise((resolve,reject)=>{const s=document.createElement('script'),url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));s.src=url;s.onload=()=>{URL.revokeObjectURL(url);resolve()};s.onerror=()=>{URL.revokeObjectURL(url);reject(Error('Не удалось загрузить кабинет'))};document.body.append(s)});
function wireMedia(){const observer=new MutationObserver(()=>{document.querySelectorAll('video[data-auvd-video]').forEach(v=>{if(v.dataset.loading)return;v.dataset.loading='1';const path=v.dataset.auvdVideo;if(path.startsWith('/media/'))mediaUrl(path).then(url=>{if(v.isConnected)v.src=url}).catch(()=>{v.title='Не удалось загрузить лекцию'});else if(/^https:\/\//.test(path))v.src=path;});});observer.observe(document.body,{subtree:true,childList:true});
 document.addEventListener('click',async e=>{const a=e.target.closest('a[href^="/media/"]');if(!a)return;e.preventDefault();try{const url=await mediaUrl(a.getAttribute('href')),link=document.createElement('a');link.href=url;link.download=a.getAttribute('href').split('/').pop();link.click()}catch{alert('Файл недоступен.')}},true);
}
async function loadPortal(){const r=await call('/private/portal');if(!r.ok)throw Error('Кабинет временно недоступен.');const a=await r.json();let css=a['style.css'];const thumbs=['intro','project','law','conduct'];await Promise.all(thumbs.map(async x=>{const path='/media/course-'+x+'.webp';try{const url=await mediaUrl(path);css=css.replaceAll(path,url)}catch{}}));
 const doc=new DOMParser().parseFromString(a['index.html'],'text/html');doc.querySelectorAll('script').forEach(x=>x.remove());document.querySelectorAll('link[rel=stylesheet]').forEach(x=>x.remove());const style=document.createElement('style');style.textContent=css;document.head.append(style);document.body.className=doc.body.className;document.body.replaceChildren(...Array.from(doc.body.childNodes).map(x=>document.importNode(x,true)));document.title='АУВД • Служебный портал';
 wireMedia();await script(a['app.js']);await script(a['content.js']);await script(a['academy.js']);
}
const status=document.querySelector('#status'),auth=document.querySelector('#auth'),setup=document.querySelector('#setup'),old=document.querySelector('#old-site');
window.portalAuth={ready:Promise.resolve(),get settings(){return settings},get error(){return error},get callback(){return null},login,logout};
async function init(){try{
 const u=new URL(location.href),code=u.searchParams.get('code'),state=u.searchParams.get('state');if(code||u.searchParams.has('error')){history.replaceState(null,'',ROOT+u.hash);const match=state&&state===sessionStorage.getItem(STATE),verifier=sessionStorage.getItem(VERIFIER);sessionStorage.removeItem(STATE);sessionStorage.removeItem(VERIFIER);if(!match||!code||!verifier)throw Error('Вход отменён или срок действия истёк.');const res=await request('auth/complete',{code,verifier});sessionStorage.setItem(KEY,res.token);}
 settings=await request('auth/status');
 if(!settings.discord){status.textContent='Ожидается подключение авторизации через Discord. Пока доступна прежняя версия сайта.';old.hidden=false;return;}
 const {user}=await request('session');
 if(user?.profileComplete){await loadPortal();return;}
 if(user){document.querySelector('#heading').textContent='Завершение регистрации';document.querySelector('#subtitle').textContent='Обязательные данные игрового персонажа';for(const f of ['firstName','lastName','staticId'])setup.elements[f].value=user[f]||'';const discordLabel=document.createElement('label');discordLabel.textContent='Discord username (автоматически)';const discordField=document.createElement('input');discordField.readOnly=true;discordField.required=true;discordField.value='@'+user.discordUsername;discordField.setAttribute('aria-label','Discord username');discordLabel.append(discordField);setup.prepend(discordLabel);setup.hidden=false;status.textContent='';return;}
 auth.hidden=false;status.textContent='';
 }catch(e){if(status.isConnected){status.textContent=e.message||'Не удалось подключиться.';auth.hidden=false;old.hidden=false;}else location.replace(ROOT);}}
document.querySelector('#discord-login').addEventListener('click',e=>{e.preventDefault();login().catch(()=>{status.textContent='Не удалось начать вход.'})});
document.querySelector('#logout').addEventListener('click',logout);
setup.addEventListener('submit',async e=>{e.preventDefault();const button=setup.querySelector('button[type=submit]');button.disabled=true;try{const r=await request('profile',Object.fromEntries(new FormData(setup)));if(!r.user?.profileComplete)throw Error('Заполни обязательные поля.');await loadPortal()}catch(e){status.textContent=e.message;button.disabled=false}});
setup.elements.staticId.addEventListener('input',e=>{const d=e.target.value.replace(/\D/g,'').slice(0,6);e.target.value=d.length>3?d.slice(0,3)+'-'+d.slice(3):d});
init();
})();
