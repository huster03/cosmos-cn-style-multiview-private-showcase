'use strict';
const $=id=>document.getElementById(id), v=$('video'), tabs=[...document.querySelectorAll('nav a')];
const cases=[
 ['T01','大象横穿','45.0','右',12,21],
 ['T02','斑马横穿','40.1','左',12,17],
 ['T03','鹿横穿','41.7','右',10,17],
 ['T04','路边挖掘机','41.9','右',9,17]
];
let active=-1,sequence=false,pending=null,raf;
v.controls=false;
const getFrame=()=>Math.min(100,Math.floor(v.currentTime*10+.0001));
function tick(){
 const frame=getFrame();
 $('cover').hidden=!v.paused||frame>0||!$('status').hidden;
 $('count').textContent=String(frame+1).padStart(3,'0')+' / 101';
 $('seek').value=frame;
 $('time').textContent=(frame/10).toFixed(1)+' s';
 $('prev').disabled=frame===0;
 $('next').disabled=frame===100;
}
function update(){
 cancelAnimationFrame(raf);tick();
 if(!v.paused)raf=requestAnimationFrame(update);
}
function show(msg=''){
 $('status').textContent=msg;
 $('status').hidden=!msg;
 $('cover').hidden=!v.paused||!!msg||getFrame()>0;
}
function controls(){
 $('playIcon').setAttribute('d',v.paused?'M6 3v18l15-9Z':'M5 4h4v16H5zM15 4h4v16h-4z');
 $('play').ariaLabel=v.paused?'播放':'暂停';
 show();update();
}
function start(){
 v.play().catch(e=>{if(e.name!=='AbortError')show('播放失败，请下载完整视频。')});
}
function playPause(){if(v.paused)start();else v.pause()}
function jump(frame){
 v.pause();
 frame=Math.max(0,Math.min(100,frame));
 if(!v.readyState){pending=frame;return}
 v.currentTime=frame/10+.001;
 tick();
}
function load(i,resume){
 if(i===active)return;
 active=i;pending=null;v.pause();
 const [code,title,speed,side,a,b]=cases[i];
 tabs.forEach((tab,j)=>{if(i===j)tab.setAttribute('aria-current','true');else tab.removeAttribute('aria-current')});
 $('speed').textContent=speed;
 $('sceneName').textContent=code+' · '+title;
 $('download').href=code+'.mp4';
 $('download').download='DriveForge-'+code+'.mp4';
 $('download').title='下载 '+code+' '+title+' 五视角视频';
 $('jumps').replaceChildren();
 for(const [name,f] of [['正前',0],[side+'前',a],[side+'后',b]]){
   const btn=document.createElement('button');
   btn.innerHTML=name+'<em>'+(f/10).toFixed(1)+' s</em>';
   btn.title='按控制轨迹跳至'+name+'第'+(f+1)+'帧';
   btn.onclick=()=>jump(f);
   $('jumps').append(btn);
 }
 document.title=title+' · DriveForge 五视角回放';
 v.ariaLabel=title+'五视角拼接视频';
 v.poster=code+'.jpg';
 v.src=code+'-web.mp4';
 v.loop=!sequence;
 v.defaultPlaybackRate=v.playbackRate=Number($('rate').value);
 controls();
 if(resume)start();
}
function route(){load(Math.max(0,cases.findIndex(c=>c[0]===location.hash.slice(1).toUpperCase())),!v.paused)}
window.addEventListener('hashchange',route);
v.addEventListener('loadedmetadata',()=>{v.playbackRate=Number($('rate').value);if(pending!==null){const f=pending;pending=null;jump(f)}tick()});
v.addEventListener('canplay',()=>show());
v.addEventListener('waiting',()=>{if(!v.paused)show('视频加载中…')});
v.addEventListener('error',()=>show('预览加载失败，请下载完整视频。'));
v.addEventListener('play',controls);
v.addEventListener('playing',controls);
v.addEventListener('pause',controls);
v.addEventListener('seeked',tick);
v.addEventListener('ended',()=>{
 if(sequence){
  const i=(active+1)%cases.length;
  history.replaceState(null,'','#'+cases[i][0]);load(i,true);
 }
});
$('play').onclick=$('cover').onclick=v.onclick=playPause;
$('prev').onclick=()=>jump(getFrame()-1);
$('next').onclick=()=>jump(getFrame()+1);
$('seek').oninput=e=>jump(+e.target.value);
$('rate').onchange=e=>{v.defaultPlaybackRate=v.playbackRate=+e.target.value};
$('loop').onclick=()=>{sequence=!sequence;v.loop=!sequence;$('loop').textContent=sequence?'四例连播':'单例循环'};
$('toggle').onclick=()=>{
 const off=$('labels').hidden=!$('labels').hidden;
 $('toggle').textContent=off?'显示视角标记':'隐藏视角标记';
 $('toggle').setAttribute('aria-pressed',String(!off));
};
$('full').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen();
 else if($('player').requestFullscreen)await $('player').requestFullscreen();
 else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();
 else window.open(v.currentSrc,'_blank','noopener');
};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.target.matches('select,input'))return;
 if(e.code==='Space'&&!e.target.matches('button,a')){e.preventDefault();playPause()}
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();jump(getFrame()+(e.key==='ArrowLeft'?-1:1))}
});
route();
