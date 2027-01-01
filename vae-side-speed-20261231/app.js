'use strict'
const $=id=>document.getElementById(id),vid=$('clip'),ctxs=[],names=['实拍 GT','HorizonDrive','Cosmos / Wan2.1','Wan 5B'],keys=['gt','hd','cos','wan'],ratios=['输入','1 × 8 × 8','4 × 8 × 8','4 × 16 × 16'],sizes={240:416,480:832,720:1280}
let rows,r,h=480,i=15,mode='follow',custom=null,source=null,base='',token=0,epoch=0,matrix=false,cache=new Map()
const fmt=(x,n=2)=>Number.isFinite(x)?x.toFixed(n):'—'
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b))
const rawFrames='https://raw.githubusercontent.com/huster03/cosmos-cn-style-multiview-private-showcase/6c2ec773336e8b31ae13e0f4118b59bb5e998cf5/'
function frameUrl(folder,frame){
 const path=folder+'/'+frame+'.png'
 return r.boxes[frame]?path:rawFrames+path
}
function buildPanes(){
 names.forEach((name,j)=>{
 let el=document.createElement('div')
 el.className='pane'
 el.innerHTML='<canvas aria-label="'+name+'"></canvas><div class="tag">'+name+'<i>'+ratios[j]+'</i></div>'
 $('viewer').append(el)
 const c=el.firstElementChild
 ctxs.push(c.getContext('2d',{willReadFrequently:true}))
 c.onclick=e=>{
  const b=c.getBoundingClientRect(),v=region()
  custom=[v[0]+v[2]*(e.clientX-b.left)/b.width,v[1]+v[3]*(e.clientY-b.top)/b.height]
  setMode('zoom',true)
 }
 })
}
function region(f=i,m=mode){
 if(m==='wide')return [0,0,1,1]
 const marks=Object.keys(r.boxes).map(Number)
 let box=r.boxes[clamp(f,marks[0],marks[marks.length-1])],cx=(box[0]+box[2])/960,cy=(box[1]+box[3])/540
 let w=m==='zoom'?.2:Math.min(.99,Math.max(.31,...Object.values(r.boxes).map(b=>1.15*(b[2]-b[0])/480)))
 let height=m==='zoom'?.2:Math.min(.86,Math.max(.25,...Object.values(r.boxes).map(b=>1.45*(b[3]-b[1])/270)))
 if(m==='zoom'&&custom)[cx,cy]=custom
 return [clamp(cx-w/2,0,1-w),clamp(cy-height/2,0,1-height),w,height]
}
function crop(ctx,img,j,v,width=0){
 const w=(img.naturalWidth||img.videoWidth)/2,hh=(img.naturalHeight||img.videoHeight)/2
 if(!w)return
 const [x,y,a,b]=v,can=ctx.canvas
 const cw=width||Math.max(Math.round(w*a),640),ch=Math.round(cw*b*hh/(a*w))
 if(can.width!==cw||can.height!==ch){can.width=cw;can.height=ch;can.style.aspectRatio=cw+'/'+ch}
 ctx.imageSmoothingEnabled=true
 ctx.drawImage(img,(j%2+x)*w,((j>>1)+y)*hh,a*w,b*hh,0,0,cw,ch)
}
function paint(){
 if(!source||source===vid&&vid.readyState<2)return
 const v=region(),[x,y,a,b]=v
 for(let j=0;j<4;j++)crop(ctxs[j],source,j,v)
 const {width:w,height:hh}=ctxs[0].canvas
 if($('error').checked){
  const gt=ctxs[0].getImageData(0,0,w,hh).data
  for(let j=1;j<4;j++){
   let pix=ctxs[j].getImageData(0,0,w,hh),v=pix.data
   for(let l=0;l<v.length;l+=4)for(let q=0;q<3;q++)v[l+q]=6*Math.abs(v[l+q]-gt[l+q])
   ctxs[j].putImageData(pix,0,0)
  }
 }
 if($('rect').checked&&r.boxes[i]){
  const [l,t,rt,bot]=r.boxes[i]
  for(const ctx of ctxs){
   ctx.lineWidth=2;ctx.strokeStyle='#ffb650';ctx.strokeRect(w*(l/480-x)/a,hh*(t/270-y)/b,w*(rt-l)/480/a,hh*(bot-t)/270/b)
  }
 }
}
function setMode(to,keep=false){
 if(!keep)custom=null
 mode=to
 for(const s of ['wide','follow','zoom'])$(s).classList.toggle('active',s===to)
 $('viewer').classList.toggle('closeup',to!=='wide')
 paint()
}
function readImage(url){
 if(!cache.has(url)){
  const x=new Image()
  if(url.startsWith(rawFrames))x.crossOrigin='anonymous'
  x.src=url
  cache.set(url,x.decode().then(()=>x).catch(err=>{cache.delete(url);throw err}))
  if(cache.size>12)cache.delete(cache.keys().next().value)
 }
 return cache.get(url)
}
function timeline(){
 const a=keys.slice(1).map(k=>r.scores[h][k].curve)
 let html='<table><thead><tr><th>车框 · dB</th>'+a[0].map(x=>'<th><button data-frame="'+x.i+'">F'+x.i+'</button></th>').join('')+'</tr></thead><tbody>'
 a.forEach((curve,j)=>{
  html+='<tr><td>'+names[j+1]+'</td>'+curve.map(x=>'<td data-frame="'+x.i+'" style="background:rgba(38,168,132,'+clamp((x.psnr-15)/55,.03,.51)+')">'+fmt(x.psnr)+'</td>').join('')+'</tr>'
 })
 $('timeline').innerHTML=html+'</tbody></table>'
 for(const el of $('timeline').querySelectorAll('[data-frame]')){el.onclick=()=>still(+el.dataset.frame);el.style.cursor='pointer'}
}
function clock(){
 for(const el of $('timeline').querySelectorAll('[data-frame]'))el.classList.toggle(el.tagName==='BUTTON'?'active':'line',+el.dataset.frame===i)

 $('seek').value=i
 $('clock').textContent='F'+String(i).padStart(2,'0')+' / 28 · '+(i/10).toFixed(1)+' s'
 $('png').href=frameUrl(base,i)
 $('prev').disabled=i===0;$('next').disabled=i===28
}
function stop(){
 token++;epoch++;vid.pause();$('play').textContent='播放'
}
async function still(n){
 stop()
 i=clamp(n,0,28)
 const mark=token
 clock()
 $('status').textContent='载入静帧…'
 try{
  let im=await readImage(frameUrl(base,i))
  if(mark!==token)return
  source=im;paint();$('status').textContent='无损静帧 · F'+i
  if(matrix)showMatrix()
 }catch(e){if(mark===token)$('status').textContent='静帧读取失败，请重试'}
}
function play(){
 if(!vid.paused){still(i);return}
 stop()
 const mark=token
 vid.currentTime=i/10+.002;vid.playbackRate=Number($('rate').value);vid.muted=true
 $('play').textContent='暂停';$('status').textContent='四格同步 · H.264'
 if(matrix)$('matrixNote').textContent='暂停后更新下方无损对比。'
 function draw(t,meta){
  if(mark!==token)return
  if(vid.readyState>=2){
   let frame=clamp(meta?Math.round(meta.mediaTime*10):Math.floor(vid.currentTime*10),0,28)
   if(frame!==i||source!==vid){i=frame;source=vid;clock();paint()}
  }
  if(vid.requestVideoFrameCallback)vid.requestVideoFrameCallback(draw)
  else requestAnimationFrame(draw)
 }
 vid.play().then(()=>{if(mark===token)draw()}).catch(()=>{if(mark===token){stop();$('status').textContent='视频无法播放，可逐帧查看'}})
}
async function showMatrix(){
 const stamp=++epoch,fr=i,sid=r.key
 if(!matrix)return
 const levels=Object.keys(sizes).filter(z=>r.scores[z])
 $('matrixNote').textContent='正在载入三档静帧…'
 try{
 const images=await Promise.all(levels.map(z=>readImage(frameUrl(sid+'_'+z,fr))))
 if(stamp!==epoch)return
 const frag=document.createDocumentFragment()
 for(let h0 of levels){const e=document.createElement('strong');e.textContent=sizes[h0]+' × '+h0;frag.append(e)}
 for(let j=0;j<4;j++)levels.forEach((z,idx)=>{
  let div=document.createElement('div');div.className='pane'
  div.innerHTML='<canvas></canvas><div>'+names[j]+' <span>'+fmt(r.scores[z][keys[j]].ref)+' dB</span></div>'
  crop(div.firstChild.getContext('2d'),images[idx],j,region(fr,'follow'),620)
  frag.append(div)
 })
 $('matrix').replaceChildren(frag)
 $('matrixNote').textContent=sid+' · F'+fr+'　同一位置的无损局部。数值为整段车框相对原始 1080p 的 PSNR，首行为仅缩放的基准。'
 }catch(e){if(stamp===epoch)$('matrixNote').textContent='静帧加载失败，可重新展开。'}
}
function makeTable(groups,detail){
 const fields=['psnr','ssim','roi','rs','dt','ref']
 let text='<table><thead><tr><th>输入 / 模型</th><th>全帧 PSNR ↑</th><th>SSIM ↑</th><th>车框 PSNR ↑</th><th>车框 SSIM ↑</th><th>帧差误差 ↓</th><th>原图车框 ↑</th><th>'+(detail?'潜变量 C × T × H × W':'潜变量元素数')+'</th><th>编码＋解码</th></tr></thead><tbody>'
 for(const [level,group] of groups){
  for(let j=1;j<4;j++){
   const x=group[j-1]
   text+='<tr><td>'+(detail?'':level+'p　')+names[j]+'</td>'
   for(const field of fields){
    const best=(field==='dt'?Math.min:Math.max)(...group.map(v=>v[field]))
    text+='<td class="'+(x[field]===best?'best':'')+'">'+fmt(x[field],['ssim','rs'].includes(field)?4:2)+'</td>'
   }
   text+='<td>'+(detail?x.z.join(' × '):x.z.reduce((a,b)=>a*b).toLocaleString('en-US'))+'</td><td>'+fmt(x.enc+x.dec)+' s</td></tr>'
  }
 }
 return text+'</tbody></table>'
}
function aggregate(){
 const g=$('group').value,pool=rows.filter(x=>g==='all'||x.motion===g)
 if(!pool.length){$('agg').textContent='等待该组数据';$('insight').textContent='';return}
 const groups=[]
 for(let z of Object.keys(sizes)){
  if(!pool.every(x=>x.scores[z]))continue
  const means=keys.slice(1).map(k=>{
   const m=pool.map(x=>x.scores[z][k])
   const obj={z:m[0].z}
   for(let f of ['psnr','ssim','roi','rs','dt','ref','enc','dec'])obj[f]=m.reduce((a,b)=>a+b[f],0)/m.length
   return obj
  })
  groups.push([z,means])
 }
 $('agg').innerHTML=makeTable(groups,false)
 const high=groups.find(a=>a[0]==='720')
 const match=groups.find(a=>a[0]==='480')
 $('breakdown').textContent=''
 if(match&&high){
  const gap=match[1][0].ref-high[1][1].ref
  $('breakdown').textContent='统一放回原始 1080p 后，HorizonDrive 480p 的车框 PSNR 为 '+fmt(match[1][0].ref)+' dB，Cosmos 720p 为 '+fmt(high[1][1].ref)+' dB，相差 '+fmt(Math.abs(gap))+' dB。'
 }
 if(match){
  const [a,b,c]=match[1]
  $('insight').textContent=pool.length+' 段实拍 · 480p 车框 PSNR　HorizonDrive '+fmt(a.roi)+' dB　/　Cosmos '+fmt(b.roi)+' dB　/　Wan5B '+fmt(c.roi)+' dB。HorizonDrive 的潜变量元素数为 Cosmos 的 3.625 倍。'
 }
}
function select(row,level,n){
 stop();source=null;custom=null;r=row;h=Number(level)
 if(!row.scores[h])h=Number(Object.keys(row.scores)[0])
 $('scene').value=r.key
 base=r.key+'_'+h
 vid.src=base+'/quad.mp4';$('mp4').href=vid.src;$('mp4').download=base+'.mp4'
 for(let btn of $('res').children){btn.classList.toggle('active',+btn.value===h);btn.disabled=!r.scores[btn.value]}
 const frames=Object.keys(r.boxes).map(Number),f0=Math.min(...frames),last=Math.max(...frames)
 $('segment').style.marginLeft=(f0/29*100)+'%';$('segment').style.width=(frames.length/29*100)+'%'
 const cx=frames.map(j=>(r.boxes[j][0]+r.boxes[j][2])*sizes[h]/960)
 const dx=Math.max(...cx.slice(1).map((x,j)=>Math.abs(x-cx[j])))
 $('facts').innerHTML=['<b>'+r.motion+' · '+r.cam+'</b>','自车 <b>'+r.ego+'</b> km/h','目标 <b>'+r.target+'</b> km/h','相对速度 <b>'+r.rel+'</b> km/h','车框 <b>F'+f0+' – F'+last+'</b>','峰值横移 <b>'+fmt(dx,0)+'</b> px/帧','29 帧 / 10 Hz'].map(t=>'<span>'+t+'</span>').join('')
 $('src').textContent='nuPlan　'+r.clip+'　·　车辆轨迹 '+r.track+'　·　仅缩放的原图车框基准 '+fmt(r.scores[h].gt.ref)+' dB'
 $('current').innerHTML=makeTable([[h,keys.slice(1).map(k=>r.scores[h][k])]],true)
 timeline();still(n??r.focus)
}
async function init(){
 rows=await fetch('results.json',{cache:'no-cache'}).then(x=>x.json())
 buildPanes()
 rows.forEach(x=>$('scene').add(new Option(x.key+'　'+x.title,x.key)))
 $('scene').onchange=e=>select(rows.find(x=>x.key===e.target.value),h)
 for(const z of Object.keys(sizes)){
  const b=document.createElement('button');b.textContent=sizes[z]+' × '+z;b.value=z
  b.onclick=()=>select(r,z,i);$('res').append(b)
 }
 $('prev').onclick=()=>still(i-1);$('next').onclick=()=>still(i+1)
 $('seek').oninput=e=>still(+e.target.value)
 $('rate').onchange=e=>vid.playbackRate=Number(e.target.value)
 $('play').onclick=play
 $('focus').onclick=()=>{setMode('follow');still(r.focus)}
 for(const m of ['wide','follow','zoom'])$(m).onclick=()=>setMode(m)
 $('error').onchange=$('rect').onchange=paint
 $('group').onchange=aggregate
 $('loadMatrix').onclick=()=>{
  matrix=!matrix
  $('loadMatrix').textContent=matrix?'收起局部对比':'展开无损局部对比'
  if(matrix)still(i)
  else{epoch++;$('matrix').replaceChildren();$('matrixNote').textContent='查看三档分辨率的同一目标，按相同视野并排显示。'}
 }
 document.querySelector('a[href="#compare"]').addEventListener('click',()=>{if(!matrix)$('loadMatrix').click()})
 document.addEventListener('keydown',e=>{
  if(['SELECT','INPUT','TEXTAREA'].includes(e.target.tagName))return
  if(e.key==='ArrowLeft'){e.preventDefault();still(i-1)}
  if(e.key==='ArrowRight'){e.preventDefault();still(i+1)}
  if(e.code==='Space'){e.preventDefault();play()}
 })
 const opt=new URLSearchParams(location.search),start=rows.find(x=>x.key===opt.get('case'))||rows[0]
 select(start,+opt.get('h')||480);setMode('follow');aggregate()
 if(opt.has('compare'))$('loadMatrix').click()
 if(location.hash==='#compare'&&!matrix)$('loadMatrix').click()
 if(['#compare','#method','#scoreboard'].includes(location.hash))requestAnimationFrame(()=>$(location.hash.slice(1)).scrollIntoView())
}
init().catch(e=>{$('status').textContent='未能载入评测数据';console.error(e)})
