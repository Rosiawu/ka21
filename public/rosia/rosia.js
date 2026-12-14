'use strict';
const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
const root=document.documentElement, motion=$('#motion'), portrait=$('#portrait');
let animated=!matchMedia('(prefers-reduced-motion: reduce)').matches;
try{if(localStorage.rosiaMotion) animated=localStorage.rosiaMotion==='yes'}catch{}
function animate(el,frames,duration=720){
 if(animated&&el.animate)el.animate(frames,{duration,easing:'cubic-bezier(.2,.7,.2,1)'});
}
function setMotion(){
 root.classList.toggle('quiet',!animated);
 root.classList.toggle('active',animated);
 motion.setAttribute('aria-pressed',String(animated));
 motion.title=animated?'关闭动效':'开启动效';
 motion.querySelector('b').textContent=animated?'动效开':'动效关';
 portrait.removeAttribute('style');
 if(!animated)document.getAnimations?.().forEach(a=>a.cancel());
}
motion.onclick=()=>{animated=!animated;setMotion();try{localStorage.rosiaMotion=animated?'yes':'no'}catch{};paint()};
setMotion();
const roles=all('.selector button');
const faces=[$('#portrait img'),...['阅读与写作','用 AI 备课','录制灯下白'].map((alt,i)=>{
 const img=new Image();img.alt=alt;img.decoding='async';img.src='art'+(i+1)+'.webp';
 return img;
})];
const surface=document.createElement('span');
surface.className='portrait-paper';
faces[0].replaceWith(surface);surface.append(faces[0]);
const easing='cubic-bezier(.32,0,.16,1)';
function soften(old,ms){
 if(!animated||!old.animate){old.remove();return}
 old.setAttribute('aria-hidden','true');
 old.classList.add('departing');
 const fx=old.animate([{maskPosition:'0% 50%'},{maskPosition:'100% 50%'}],{duration:ms,easing,fill:'forwards'});
 fx.onfinish=fx.oncancel=()=>old.remove();
}
let current=0,shown=0,requestId=0;
async function choose(i){
 const id=++requestId;
 current=i;
 roles.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
 const img=faces[i];
 if(i===shown)return;
 try{
  if(img.decode)await img.decode();
  else if(!img.complete)await new Promise((ok,fail)=>{img.addEventListener('load',ok,{once:true});img.addEventListener('error',fail,{once:true})});
 }catch{
  if(id===requestId){
   current=shown;roles.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===shown)));
   img.src='art'+i+'.webp';
  }
  return;
 }
 if(id!==requestId)return;
 const old=document.createElement('span');
 old.append(faces[shown]);
 surface.prepend(img);surface.insertBefore(old,img.nextSibling);
 shown=i;
 soften(old,670);
 animate($('.thin'),[{rotate:'0deg'},{rotate:'180deg'}],1240);
 burst=performance.now();
}
roles.forEach((b,i)=>b.onclick=()=>choose(i));
portrait.onclick=()=>choose((current+1)%roles.length);
let px=0,py=0,burst=-5000,frame=0,visible=false;
portrait.onpointermove=e=>{
 if(!animated||e.pointerType==='touch')return;
 const box=portrait.getBoundingClientRect();
 px=(e.clientX-box.left)/box.width-.5;py=(e.clientY-box.top)/box.height-.5;
 portrait.style.setProperty('--x',px*23+'px');portrait.style.setProperty('--y',py*18+'px');
};
portrait.onpointerleave=()=>{px=py=0;portrait.removeAttribute('style')};
const canvas=$('canvas'),ctx=canvas.getContext('2d');
const compact=matchMedia('(max-width:920px),(pointer:coarse)');
const resolution=compact.matches?770:1100;
canvas.width=canvas.height=resolution;
ctx?.scale?.(resolution/1100,resolution/1100);
let lastPaint=-100;
const stars=Array.from({length:68},(_,i)=>[i*2.4,348+68*Math.sin(i*7),1.5+(i%6),i%4?'#bd9151':'#d28ca1']);
function paint(t=performance.now()){
 cancelAnimationFrame(frame);if(!ctx)return;
 if(!animated||!visible||document.hidden||root.classList.contains('paused')){
  ctx.clearRect(0,0,1100,1100);return;
 }
 if(compact.matches&&t-lastPaint<30&&t-burst>1150){frame=requestAnimationFrame(paint);return}
 lastPaint=t;
 ctx.clearRect(0,0,1100,1100);
 const u=Math.max(0,Math.min(1,(t-burst)/1150));
 for(const [a,r,k,color] of stars){
  const angle=a+t*.000012*k+.36*Math.sin(u*Math.PI);
  const radius=r+9*Math.sin(t*.00092+a*.1)+110*Math.sin(u*Math.PI);
  const x=550+Math.cos(angle)*radius+px*k*12,y=550+Math.sin(angle)*radius+py*k*12;
  const size=(compact.matches?1.22:1)*k*(1.28+.82*Math.sin(t*(.0011+k*.00009)+a))*(1+Math.sin(u*Math.PI));
  ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(x,y-size*1.5);
  ctx.quadraticCurveTo(x,y,x+size,y);ctx.quadraticCurveTo(x,y,x,y+size*1.5);
  ctx.quadraticCurveTo(x,y,x-size,y);ctx.quadraticCurveTo(x,y,x,y-size*1.5);ctx.fill();
 }
 frame=requestAnimationFrame(paint);
}
const ambient=new IntersectionObserver(entries=>{
 for(const e of entries){
  e.target.classList.toggle('resting',!e.isIntersecting);
  if(e.target===portrait){visible=e.isIntersecting;paint()}
 }
});
ambient.observe(portrait);
ambient.observe($('.record'));
function pauseBackground(){
 root.classList.toggle('paused',document.hidden||dialog.open||brief.open);
 paint();
}
document.addEventListener('visibilitychange',pauseBackground);
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(e.isIntersecting){animate(e.target,[{opacity:0,transform:'translateY(36px)'},{opacity:1,transform:'none'}],850);observer.unobserve(e.target)}
}),{rootMargin:'0px 0px -5%'});
all('.numbers,.space>h2,.feature,.night .duo,footer .duo>div,.spread,.films').forEach(el=>observer.observe(el));
const links=all('nav a');
function scrollState(){
 $('#progress').style.transform='scaleX('+Math.min(1,scrollY/Math.max(1,root.scrollHeight-innerHeight))+')';
 const active=links.filter(a=>$(a.hash).getBoundingClientRect().top<innerHeight*.4).pop();
 links.forEach(a=>a.classList.toggle('on',a===active));
}
addEventListener('scroll',scrollState,{passive:true});scrollState();
const cases=all('details');
const artBox=$('.illustration'), stacked=matchMedia('(max-width:720px)');
all('[data-image] img+img').forEach(img=>{
 const reveal=()=>{if(img.naturalWidth)img.classList.add('ready')};
 img.addEventListener('load',reveal,{once:true});
 if(img.complete)reveal();
 img.decode?.().then(reveal).catch(()=>{});
});
let activeCase=cases.find(d=>d.open)||cases[0];
function showArt(d,swap=false){
 const last=artBox.querySelector('[data-image]:not([hidden])');
 const old=swap&&animated&&last?last.cloneNode(true):null;
 for(const panel of artBox.querySelectorAll(':scope > [data-image]'))panel.hidden=panel.dataset.image!==d.dataset.art;
 if(stacked.matches)d.querySelector('summary').after(artBox);
 else if(artBox.parentElement!==$('.spread'))$('.spread').prepend(artBox);
 if(old){
  old.removeAttribute('data-image');old.className='paper-copy';
  artBox.append(old);soften(old,520);
 }
}
showArt(activeCase);
stacked.addEventListener('change',()=>showArt(activeCase));
const running=new Set();
function settle(){
 for(const fn of [...running])fn();
}
motion.addEventListener('click',()=>{if(!animated)settle()});
function slide(d,opening,from,to,ghost){
 if(!animated||!d.animate){d.open=opening;ghost?.remove();return}
 const fx=d.animate([{height:from+'px'},{height:to+'px'}],{duration:490,easing,fill:'both'});
 const finish=()=>{
  if(!running.delete(finish))return;
  fx.onfinish=fx.oncancel=null;
  d.open=opening;ghost?.remove();fx.cancel();
 };
 running.add(finish);fx.onfinish=fx.oncancel=finish;
}
cases.forEach(d=>d.querySelector('summary').onclick=e=>{
 e.preventDefault();
 if(d===activeCase)return;
 settle();
 const prev=activeCase;
 const height=n=>n.getBoundingClientRect().height;
 const before=height(prev),small=height(d);
 let ghost;
 if(stacked.matches&&animated&&d.animate){
  ghost=artBox.cloneNode(true);
  ghost.setAttribute('aria-hidden','true');
  ghost.querySelectorAll('[data-image]').forEach(el=>el.removeAttribute('data-image'));
  artBox.after(ghost);
 }
 activeCase=d;
 prev.open=false;
 const closed=height(prev);
 d.open=true;
 showArt(d,!stacked.matches);
 const after=height(d),top=d.getBoundingClientRect().top;
 if(animated&&d.animate){
  prev.open=true;
  slide(prev,false,before,closed,ghost);
  slide(d,true,small,after);
  for(const el of prev.children)if(el.tagName!=='SUMMARY')animate(el,[{opacity:1},{opacity:0}],480);
  for(const el of d.children)if(el.tagName!=='SUMMARY')animate(el,[{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],510);
 }
 if(stacked.matches&&top<75)window.scrollBy({top:top-84,behavior:animated?'smooth':'instant'});
});
const dialog=$('dialog');let video=$('video');
const sourceLink=dialog.querySelector('a'),introLink=sourceLink.href;
const movies={
 rosia:['rosia.mp4','吴熳 Rosia　 /　 00:48'],
 eye:['eye.mp4','糖尿病视网膜病变 · 第二期节选　 /　 00:20'],
 seeds:['seeds.mp4','智能育种 · 双语样片　 /　 02:03'],
 cat:['cat.mp4','真人真聊真 AI　 /　 02:00'],
 yanbo:['yanbo.mp4','为每位嘉宾点亮一盏灯　 /　 00:39']
};
const mobile=matchMedia('(max-width: 920px), (pointer: coarse)');
const direct=()=>mobile.matches||/iPhone|iPod|Android.*Mobile|Windows Phone/i.test(navigator.userAgent);
const connection=navigator.connection;
const limited=()=>connection?.saveData||/2g/.test(connection?.effectiveType||'');
const pool=new Map();
const screenBox=$('.screen'),toggle=$('#toggle-play'),seek=$('#seek'),sound=$('#sound'),clock=$('#clock');
const formatTime=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function updateBar(){
 toggle.textContent=video.paused?'播放':'暂停';
 sound.textContent=video.muted?'开声':'静音';
 const duration=video.duration;
 if(Number.isFinite(duration)){
  seek.max=duration;seek.value=video.currentTime;
  clock.textContent=formatTime(video.currentTime)+' / '+formatTime(duration);
 }else{seek.value=0;clock.textContent='正在载入'}
}
function prepare(id){
 if(pool.has(id))return pool.get(id);
 const v=document.createElement('video');
 v.playsInline=true;
 v.preload='metadata';
 v.poster=id==='rosia'?'art0.webp':id+'.webp';
 const [src,title]=movies[id];
 v.setAttribute('aria-label',title);
 const file=mobile.matches||limited()||connection?.effectiveType==='3g'?src.replace('.mp4','-lite.mp4'):src;
 v.src=location.protocol==='https:'?'/api/rosia-video?file='+file:file;
 for(const type of ['play','pause','ended','timeupdate','volumechange','loadedmetadata','durationchange']){
  v.addEventListener(type,()=>{if(v===video)updateBar()});
 }
 v.addEventListener('error',()=>{
  if(v.src.includes('/api/rosia-video?')){
   v.src=file;
   if(dialog.open&&v===video)v.play().catch(()=>{});
  }else if(v.src.endsWith('-lite.mp4')){
   v.src=src;
   if(dialog.open&&v===video)v.play().catch(()=>{});
  }else if(v===video)clock.textContent='加载失败';
 });
 v.onclick=()=>{if(mobile.matches)toggle.click()};
 pool.set(id,v);
 return v;
}
const warm=new IntersectionObserver(entries=>{
 for(const {target,isIntersecting} of entries){
  clearTimeout(target.warmTimer);
  if(isIntersecting&&!direct()&&!limited()&&!document.hidden){
   target.warmTimer=setTimeout(()=>{
    if(!direct()&&!dialog.open&&!document.hidden&&!limited())prepare(target.dataset.movie||'rosia');
   },100);
  }
 }
},{rootMargin:'750px 0px'});
all('#watch,[data-movie]').forEach(card=>{
 warm.observe(card);
 const prime=()=>{
  if(direct()||limited())return;
  const clip=prepare(card.dataset.movie||'rosia');
  if(clip.preload!=='auto')clip.preload='auto';
 };
 card.addEventListener('pointerenter',prime);
 card.addEventListener('pointerdown',prime);
 card.addEventListener('focus',prime);
});
toggle.onclick=()=>{if(video.paused){if(video.error)video.load();video.play().catch(updateBar)}else video.pause()};
sound.onclick=()=>{video.muted=!video.muted};
seek.oninput=()=>{if(Number.isFinite(video.duration))video.currentTime=Number(seek.value)};
$('#expand').onclick=()=>{const expanded=screenBox.classList.toggle('expanded');$('#expand').textContent=expanded?'还原':'全屏'};
function configure(){video.controls=!mobile.matches}
mobile.addEventListener('change',()=>{configure();paint()});
function watch(start,card){
 const id=card?.dataset.movie||'rosia';
 const [,title]=movies[id];
 const link=id==='eye'?null:card?card.href:introLink;
 sourceLink.hidden=!link;
 if(link)sourceLink.href=link;else sourceLink.removeAttribute('href');
 dialog.querySelector('span').textContent=title;
 dialog.setAttribute('aria-label',title);
 dialog.classList.toggle('medical',id==='eye');
 const next=prepare(id);
 if(video!==next){video.pause();video.replaceWith(next);video=next}
 configure();
 if(video.error)video.load();
 if(video.currentTime!==start)video.currentTime=start;
 dialog.showModal();
 video.play().catch(updateBar);
 updateBar();pauseBackground();
}
all('#watch,#xining,[data-movie]').forEach(card=>card.onclick=e=>{
 if(direct())return;
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!dialog.showModal)return;
 e.preventDefault();watch(card.id==='xining'?34:0,card);
});

$('#close').onclick=()=>dialog.close();
dialog.onclose=()=>{video.pause();screenBox.classList.remove('expanded');$('#expand').textContent='全屏';pauseBackground()};
dialog.onclick=e=>{if(e.target===dialog&&e.clientY<dialog.getBoundingClientRect().top)dialog.close()};
all('a[href^="https:"]').forEach(a=>{a.target='_blank';a.rel='noopener noreferrer'});
function syncChannels(){
 all('a[href^="https://weixin.qq.com/sph/"]').forEach(a=>a.target=direct()?'_self':'_blank');
 if(direct()){
  if(dialog.open)dialog.close();
  for(const v of pool.values()){v.pause();v.removeAttribute('src');v.load()}
  pool.clear();
 }
}
mobile.addEventListener('change',syncChannels);
syncChannels();
document.addEventListener('DOMContentLoaded',()=>{
 const input=$('input'),list=$('#list'),count=$('#count'),more=$('#more');
 const items=[...(window.__PERSONAL_SEARCH_INDEX__?.items||[])].sort((a,b)=>b.date.localeCompare(a.date));
 if(!items.length){count.textContent='文章暂时无法加载，请刷新页面或到页尾访问公众号。';return}
 const url=new URL(location.href);input.value=url.searchParams.get('q')||'';
 let category='全部',matches=[],offset=0;
 for(const value of new Set(['全部',...items.map(i=>i.category)])){
  const b=document.createElement('button');b.textContent=value;
  b.onclick=()=>{category=value;filter()};$('#filters').append(b);
 }
 function append(){
  for(const item of matches.slice(offset,offset+6)){
   const a=document.createElement('a'),img=new Image(),label=document.createElement('small');
   a.href=item.url;a.target='_blank';a.rel='noopener noreferrer';
   img.loading='lazy';img.alt='';img.onerror=()=>img.remove();if(item.image)img.src=item.image.replace(/^covers\//,'/personal-site/covers/');
   label.textContent=item.date+'　/　'+item.category;
   if(item.image)a.append(img);a.append(label,document.createElement('br'),item.title);
   list.append(a);animate(a,[{opacity:.2,translate:'0 12px'},{opacity:1,translate:'0 0'}],400);
  }
  offset+=6;more.hidden=matches.length<=offset;
 }
 function filter(){
  const words=input.value.trim().toLowerCase().split(/\s+/);
  matches=items.filter(i=>(category==='全部'||i.category===category)&&words.every(w=>[i.title,i.category,i.content].join(' ').toLowerCase().includes(w)));
  all('#filters button').forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===category)));
  count.textContent=matches.length?'共 '+matches.length+' 篇':'没有匹配的文章，试试其他关键词或选择全部分类。';
  const previous=list.getBoundingClientRect().height;
  list.replaceChildren();offset=0;append();
  const next=list.getBoundingClientRect().height;
  if(previous&&previous!==next)animate(list,[{height:previous+'px',overflow:'hidden'},{height:next+'px',overflow:'hidden'}],390);
 }
 function search(){
  const value=input.value.trim();
  if(value)url.searchParams.set('q',value);else url.searchParams.delete('q');
  url.hash='articles';if(location.protocol!=='file:')history.replaceState(null,'',url);filter();
 }
 $('form').onsubmit=e=>{e.preventDefault();search()};input.onsearch=search;more.onclick=append;
 filter();if(input.value||location.hash==='#articles')$('#articles').scrollIntoView({behavior:'instant'});
});

const teacherFrame=$('.yt-frame');
function playTalk(e){
 if(e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return;
 e.preventDefault();
 const start=e.currentTarget.dataset.start||'0';
 const embed=document.createElement('iframe');
 embed.title='吴熳 · 2025 世界教师日演讲 · Using AI to boost confidence';
 embed.allow='autoplay; encrypted-media; picture-in-picture; fullscreen';
 embed.allowFullscreen=true;
 embed.referrerPolicy='strict-origin-when-cross-origin';
 embed.src='https://www.youtube-nocookie.com/embed/atUIoR7GR_Y?autoplay=1&playsinline=1&start='+start;
 const poster=teacherFrame.querySelector('.yt-poster');
 if(poster){
  poster.style.pointerEvents='none';poster.setAttribute('aria-hidden','true');poster.tabIndex=-1;
  teacherFrame.insertBefore(embed,poster);
  const reveal=()=>{
   if(!poster.isConnected)return;
   if(!animated||!poster.animate){poster.remove();return}
   const fx=poster.animate([{opacity:1},{opacity:0}],{duration:340,fill:'forwards'});
   fx.onfinish=fx.oncancel=()=>poster.remove();
  };
  embed.addEventListener('load',reveal,{once:true});
  setTimeout(reveal,4000);
 }else{
  teacherFrame.replaceChildren(embed);
  animate(embed,[{opacity:.4},{opacity:1}],300);
 }
 embed.focus({preventScroll:true});
}
all('.yt-poster,.yt-chapters a').forEach(a=>a.addEventListener('click',playTalk));

const wechat=$('#wechat'),copyNotice=$('.wechat-line [role=status]');
let copyTimer;
wechat.onclick=async()=>{
 let copied=false;
 try{
  await navigator.clipboard.writeText(wechat.textContent.trim());
  copied=true;
 }catch{
  const range=document.createRange(),selection=window.getSelection();
  range.selectNodeContents(wechat);
  selection?.removeAllRanges();selection?.addRange(range);
  try{copied=document.execCommand('copy')}catch{}
  if(copied)selection?.removeAllRanges();
 }
 clearTimeout(copyTimer);
 copyNotice.textContent=copied?'已复制':'请手动复制';
 animate(copyNotice,[{opacity:0,translate:'0 3px'},{opacity:1,translate:'0 0'}],220);
 copyTimer=setTimeout(()=>{copyNotice.textContent=''},2400);
};

const offers=[
 null,
 ['TEAM TRAINING','岗位实训与企业内训','团队听过很多 AI 课，回去还是从空白文档开始？选一项每周都要做的任务，例如整理客户访谈，让员工带着自己的材料来练。','定制工作坊、岗位操作指南、可复用的模板和示例。','换一份新材料，看员工能否独立完成任务并检查结果。'],
 ['LEARNING DESIGN','分层互动课程定制','同一间教室里，孩子的理解和操作能力不一样。我们先选一节课，和一线老师一起试出合适的提示方式与难度。','课程脚本、分层互动样课、可离线使用的网页课件与教师说明。','在学校现有设备上试教，检查老师能否独立打开课件、切换难度和重复演示。'],
 ['VISUAL STORYTELLING','医学科普与品牌短片','有一份专业稿件，观众却看不懂？我们先确定要让谁看懂哪件事，再把抽象概念变成一组能拍出来的画面。','脚本、分镜、风格样片和适配发布渠道的成片。医学内容由委托方专业人员审定。','先审脚本和风格样片，再按确认的分镜、字幕与时长验收成片。'],
 ['BRAND & GROWTH','产品表达与客户增长','产品研发完成，客户却说不清为什么要买。我们从一次真实的销售对话入手，找出客户犹豫的地方，按市场匹配品牌、内容或出海专家。','客户访谈提纲、产品卖点梳理，以及一版用于测试的落地页或演示稿。','请目标客户复述产品解决的问题，跟踪试投放后的有效咨询。'],
 ['PRODUCT PILOT','AI 产品原型与验证','先选一个用户、一项任务和一个成功标准。需要知识库、智能体还是简单的流程改造，等看过样本再决定。','需求清单、可演示原型、测试记录和下一阶段投入建议。','拿真实业务样本试跑，记录准确率、单次成本和必须由人接手的情况。']
];
const answer=$('#answer'),options=all('.choices button'),consult=$('#plan button');
offers[0]=[...answer.children].map(el=>el.textContent.replace(/^(可以交付|怎么验收)/,''));
options.forEach((btn,i)=>btn.onclick=()=>{
 if(btn.getAttribute('aria-pressed')==='true')return;
 options.forEach(b=>b.setAttribute('aria-pressed',String(b===btn)));
 const data=offers[i];
 [...answer.children].forEach((el,j)=>{
  if(j<3)el.textContent=data[j];else el.lastChild.textContent=data[j];
 });
 consult.dataset.talk=data[1];
 const [url,label]=[
  ['https://ka21.org/zh/fde','查看专家图谱'],['#teachers-day','看教学分享'],
  ['https://ka21.org/fde-cases/nanfang-rehab','看康复学校案例'],['#projects','看医疗科普案例'],
  ['#stage','看产品演讲'],['https://ka21.org/zh/fde','查看专家图谱']
 ][i];
 const example=$('#example');example.href=url;example.textContent=label;
 example.target=url.startsWith('#')?'_self':'_blank';
 example.onclick=()=>{
  if(i===3&&activeCase.dataset.art!=='4')$('details[data-art="4"] summary').click();
 };
 animate(answer,[{opacity:.3,translate:'0 9px'},{opacity:1,translate:'0 0'}],340);
});
const brief=$('#brief'),draft=$('#brief textarea'),note=$('#brief [role=status]'),drafts=new Map();
let topic='';
all('[data-talk]').forEach(btn=>btn.onclick=()=>{
 topic=btn.dataset.talk;
 $('#brief-title').textContent=topic||'聊聊你的项目';
 draft.value=drafts.get(topic)??('吴老师好，我来自【行业或机构】。'+(topic?'想咨询'+topic+'。':'')+'\n现在遇到的难题是【具体场景】。\n希望在【时间】前实现【预期效果】。');
 note.textContent='内容仅供复制，请自行在微信发送。';
 if(!brief.showModal){location.hash='about';return}
 brief.showModal();pauseBackground();
});
draft.oninput=()=>drafts.set(topic,draft.value);
$('#dismiss').onclick=()=>brief.close();
brief.onclose=pauseBackground;
brief.onclick=e=>{
 const r=brief.getBoundingClientRect();
 if(e.target===brief&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))brief.close();
};
async function copyEnquiry(isId){
 const value=isId?wechat.textContent.trim():draft.value.trim();
 if(!value){note.textContent='请先填写需求。';draft.focus();return}
 try{await navigator.clipboard.writeText(value)}
 catch{
  if(isId){
   const range=document.createRange(),sel=window.getSelection();
   range.selectNodeContents($('#brief b'));sel.removeAllRanges();sel.addRange(range);
  }else{draft.focus();draft.select()}
  try{if(!document.execCommand('copy'))throw Error()}catch{note.textContent='请手动复制选中的文字。';return}
 }
 note.textContent=isId?'微信号 rosiawu 已复制，请到微信添加好友。':'需求已复制，添加好友后即可粘贴发送。';
}
$('#copy-id').onclick=()=>copyEnquiry(true);
$('#copy-text').onclick=()=>copyEnquiry(false);
