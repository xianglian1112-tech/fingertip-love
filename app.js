const $ = id => document.getElementById(id);
const stage = $('stage'), video = $('video'), overlay = $('tracking');
const pen = overlay.getContext('2d');
const fingers = ['食指','中指','无名指','小指'];
const effects = [
  ['I','I','#ad4854','#fae9e8','#ffd0cc'],['Love','Love','#af533e','#fbece0','#ffc5ab'],
  ['U','U','#785784','#f2eaf4','#e5c3ff'],['💋','飞吻','#ae2949','#fbe4e6','#ee4164'],
  ['So','So','#526d92','#eaf0f8','#c3ddff'],['Much','Much','#766095','#f0eaf8','#e0ccff'],
  ['♥','爱心','#ae476a','#fbe8ef','#ff5787'],['♡','爱心雨','#ac3d62','#fae6ec','#ff5787']
];
const handIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 13V5.2a1.4 1.4 0 0 1 2.8 0V11 3.7a1.4 1.4 0 0 1 2.8 0V11 4.8a1.4 1.4 0 0 1 2.8 0V12 7.3a1.4 1.4 0 0 1 2.8 0v7.3c0 4.1-2.4 6.7-6.2 6.7-2.7 0-4.4-1.4-6.2-3.8l-3.2-4.4c-1.1-1.6.6-3.1 1.9-2z"/></svg>';
const cards = [];
for (let side=0; side<2; side++){
  const group=document.createElement('div');group.className='group';
  const name=side?'右手':'左手';
  group.innerHTML='<h3 class="group-name">'+handIcon+name+' <small lang="en">'+(side?'Right hand':'Left hand')+'</small></h3><div class="cards"></div>';
  for(let f=0;f<4;f++){
    const i=side*4+f, [word,title,tint,tile]=effects[i];
    const btn=document.createElement('button');btn.className='card';
    btn.setAttribute('aria-label',name+fingers[f]+'，预览'+title);
    btn.style.setProperty('--tint',tint);btn.style.setProperty('--tile',tile);
    btn.innerHTML='<span class="word">'+word+'</span><span class="finger">'+fingers[f]+'</span>';
    btn.onclick=()=>emit(i,stage.clientWidth*(side?.75:.25),stage.clientHeight*.72);
    group.lastChild.append(btn);cards.push(btn);
  }
  $('hands').append(group);
}
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const timers=[];
const spokenWords=['I','love','you',null,'so','much',null,null];
const wordBuffers=new Map();
let voiceContext, nextWordAt=0;
function enableVoice(){
  const AudioEngine=window.AudioContext || window.webkitAudioContext;
  if(!AudioEngine)return;
  voiceContext ??= new AudioEngine();
  if(voiceContext.state==='suspended')voiceContext.resume().catch(()=>{});
}
function playWord(word){
  if(!word)return;
  enableVoice();
  if(!voiceContext){
    if(window.speechSynthesis){
      const utterance=new SpeechSynthesisUtterance(word);
      utterance.lang='en-US';
      speechSynthesis.speak(utterance);
    }
    return;
  }
  if(!wordBuffers.has(word)){
    const clip=voiceClips[word], bytes=atob(clip.pcm);
    const buffer=voiceContext.createBuffer(1,bytes.length/2,clip.rate);
    const samples=buffer.getChannelData(0);
    for(let n=0;n<samples.length;n++){
      const value=bytes.charCodeAt(2*n)+256*bytes.charCodeAt(2*n+1);
      samples[n]=(value>=32768?value-65536:value)/32768;
    }
    wordBuffers.set(word,buffer);
  }
  const source=voiceContext.createBufferSource();
  source.buffer=wordBuffers.get(word);
  source.connect(voiceContext.destination);
  const startAt=Math.max(voiceContext.currentTime,nextWordAt);
  source.start(startAt);
  nextWordAt=startAt+source.buffer.duration+.015;
}
function animateNode(className,text,color,x,y,frames,options){
  const n=document.createElement('span');n.className=className;n.textContent=text;
  n.style.color=color;n.style.left=x+'px';n.style.top=y+'px';
  $('fx').append(n);
  const anim=n.animate(frames,options);anim.onfinish=()=>n.remove();anim.oncancel=()=>n.remove();
}
function emit(i,x,y){
  const [word,title,,,color]=effects[i];
  playWord(spokenWords[i]);
  const w=stage.clientWidth,h=stage.clientHeight,endX=w*(i<4?.465:.535),endY=h*.49;
  const offset=(scale,dx,dy)=>'translate(-50%, -50%) translate('+dx+'px,'+dy+'px) scale('+scale+')';
  const dx=endX-x,dy=endY-y;
  const frames=reduced.matches?[{opacity:0},{opacity:1,offset:.18},{opacity:1,offset:.8},{opacity:0}]:[
    {transform:offset(.27,0,0),opacity:.5},
    {transform:offset(.5,dx*.38,dy*.45-18),opacity:1,offset:.22},
    {transform:offset(1.06,dx,dy),opacity:1,offset:.55},
    {transform:offset(.98,dx,dy),opacity:1,offset:.78},
    {transform:offset(.98,dx,dy-12),opacity:0}
  ];
  animateNode(i>=6?'flying big-heart':'flying',word,color,reduced.matches?endX:x,reduced.matches?endY:y,frames,{duration:1550,easing:'ease-out'});
  if(!reduced.matches){
    const rain=i===7, kiss=i===3, count=rain?24:kiss?6:12;
    for(let n=0;n<count;n++){
      const a=Math.random()*Math.PI*2, radius=(.12+Math.random()*.24)*Math.min(w,h);
      const bx=rain?w*(.05+Math.random()*.90):endX,by=rain?-30:endY;
      const ex=rain?(Math.random()-.5)*70:Math.cos(a)*radius,ey=rain?h+40:Math.sin(a)*radius;
      if(rain){
        const size=.74+Math.random()*.52;
        animateNode('spark rain-heart','♥',color,bx,by,[
          {transform:offset(size,0,0),opacity:0},{opacity:1,offset:.09},
          {opacity:1,offset:.84},{transform:offset(size,ex,ey+24),opacity:0}
        ],{duration:1700+Math.random()*450,delay:Math.random()*620,fill:'backwards',easing:'linear'});
      }else{
        animateNode('spark',kiss?'💋':i===6?'♡':'·',color,bx,by,[
          {transform:offset(.3,0,0),opacity:0},{opacity:1,offset:.12},
          {transform:offset(.5+Math.random()*.7,ex,ey),opacity:0}
        ],{duration:920,delay:460+Math.random()*200,fill:'backwards',easing:'ease-out'});
      }
    }
  }
  cards[i].classList.add('active');clearTimeout(timers[i]);
  timers[i]=setTimeout(()=>cards[i].classList.remove('active'),650);
  $('announcement').textContent=(i<4?'左手':'右手')+fingers[i%4]+'，'+title;
}

// Use palm-relative distances, with separate contact/release thresholds for each hand.
const tips=[8,12,16,20];
const connections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
const entryLimit=[.35,.40,.36,.36];
const fresh=()=>({held:-1,near:-1,since:0,lastSeen:-Infinity,releaseAt:null,previous:[]});
let gates=[fresh(),fresh()];
function contact(side,distances,now){
  if(now-gates[side].lastSeen>370)gates[side]=fresh();
  const g=gates[side], previous=g.previous, gap=now-g.lastSeen;
  g.lastSeen=now;g.previous=distances;
  let nearest=-1;
  for(let f=0;f<4;f++){
    if(distances[f]<=entryLimit[f] && (nearest<0 || distances[f]<distances[nearest]))nearest=f;
  }
  if(g.near>=0 && nearest>=0 && distances[g.near]<=entryLimit[g.near] && distances[g.near]<=distances[nearest]+.035)nearest=g.near;
  if(g.held>=0){
    const oldGap=distances[g.held];
    const switched=nearest>=0 && nearest!==g.held && oldGap>entryLimit[g.held] && oldGap-distances[nearest]>.13;
    if(!switched){
      if(oldGap<entryLimit[g.held]+.12){g.releaseAt=null;return -1}
      if(g.releaseAt===null)g.releaseAt=now;
      if(oldGap<entryLimit[g.held]+.26 && now-g.releaseAt<28)return -1;
    }
    g.held=-1;g.near=-1;g.releaseAt=null;
  }
  if(nearest!==g.near){g.near=nearest;g.since=now}
  if(nearest<0)return -1;
  // A decisive closing motion can land in just one captured frame.
  const quickTap=gap<=150 && previous[nearest]>entryLimit[nearest]+.08 && distances[nearest]<.22;
  if(!quickTap && now-g.since<22)return -1;
  g.held=nearest;g.near=-1;return nearest;
}

function pinchDistances(points,world){
  // Include the pads on the last finger segments. Soft contact often leaves a visible gap between tips.
  const pad=(tip,joint,part)=>({x:tip.x+(joint.x-tip.x)*part,y:tip.y+(joint.y-tip.y)*part,
    z:(tip.z??0)+((joint.z??0)-(tip.z??0))*part});
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
  const measure=hand=>{
    const palm=Math.max(gap(hand[5],hand[17]),.85*gap(hand[0],hand[9]),.0001);
    const thumbPad=pad(hand[4],hand[3],.20);
    return tips.map(t=>{
      const fingerPad=pad(hand[t],hand[t-1],.22);
      return Math.min(gap(hand[4],hand[t])/palm,
        Math.min(gap(thumbPad,hand[t]),gap(hand[4],fingerPad),gap(thumbPad,fingerPad))/palm+.025);
    });
  };
  const imageGap=measure(points);
  if(!world)return imageGap;
  const spatialGap=measure(world);
  // Image alignment helps when the model estimates noisy depth at occluded tips.
  // Keep a 3D distance floor so merely crossing fingers in projection doesn't count.
  return spatialGap.map((d,f)=>Math.min(d,Math.max(.60*d,.65*imageGap[f]+.35*d)));
}
function drawHands(result,now){
  const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){
    overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);
  }
  pen.setTransform(dpr,0,0,dpr,0,0);pen.clearRect(0,0,w,h);
  const scale=Math.min(w/video.videoWidth,h/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale;
  for(let hand=0;hand<result.landmarks.length;hand++){
    const landmarks=result.landmarks[hand];
    // Tasks Vision labels the source frame. Mirroring applies only to display coordinates.
    const side=result.handedness[hand][0].categoryName==='Right'?1:0;
    const points=landmarks.map(p=>({x:(w-vw)/2+(1-p.x)*vw,y:(h-vh)/2+p.y*vh}));
    const world=result.worldLandmarks?.[hand];
    const chosen=contact(side,pinchDistances(points,world),now);
    const xs=points.map(p=>p.x);
    const silver=pen.createLinearGradient(Math.min(...xs),0,Math.max(...xs)+1,0);
    silver.addColorStop(0,'#a3adb8');silver.addColorStop(.42,'#f8fafc');
    silver.addColorStop(.72,'#bdc7d0');silver.addColorStop(1,'#e7ecf0');
    pen.lineCap='round';
    pen.beginPath();
    for(const [a,b] of connections){pen.moveTo(points[a].x,points[a].y);pen.lineTo(points[b].x,points[b].y)}
    pen.strokeStyle='#323b4899';pen.lineWidth=4.2;pen.stroke();
    pen.strokeStyle=silver;pen.lineWidth=2.5;pen.stroke();
    pen.strokeStyle='#687381';pen.lineWidth=1.2;pen.fillStyle='#eff3f7';
    for(const p of points){pen.beginPath();pen.arc(p.x,p.y,3.6,0,Math.PI*2);pen.fill();pen.stroke()}
    pen.font='italic bold 21px Georgia, serif';pen.textAlign='center';pen.lineJoin='round';
    for(let f=0;f<4;f++){
      const p=points[tips[f]],id=side*4+f,label=effects[id][0];
      if(gates[side].near===f || gates[side].held===f){
        pen.beginPath();pen.arc(p.x,p.y,8,0,2*Math.PI);
        pen.strokeStyle=effects[id][4];pen.lineWidth=2.5;pen.stroke();
      }
      const x=Math.max(28,Math.min(w-28,p.x)),y=Math.max(23,p.y-12);
      pen.strokeStyle='#271622e6';pen.lineWidth=4;pen.strokeText(label,x,y);
      pen.fillStyle=effects[id][4];pen.fillText(label,x,y);
      if(chosen===f)emit(id,x,y);
    }
  }
  const caption=result.landmarks.length?'用指尖轻碰同手拇指':'请将手掌朝向镜头';
  if($('caption').textContent!==caption)$('caption').textContent=caption;
}
let detector,stream,frame=0,epoch=0,lastTime=-1,lastRun=0,loading=false;
function notice(s){$('notice').textContent=s;$('notice').hidden=!s}
function buttonText(s){$('camera').querySelector('span').textContent=s}
function stop(){
  epoch++;loading=false;cancelAnimationFrame(frame);
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
  detector?.close();detector=null;gates=[fresh(),fresh()];lastTime=-1;lastRun=0;
  stage.classList.remove('live');pen.clearRect(0,0,overlay.width,overlay.height);
  buttonText('开启摄像头');$('mode').textContent='预览模式';$('caption').textContent='开启摄像头，或点击下方卡片体验';
}
function loop(now){
  if(!stream)return;
  if(video.readyState>=2 && video.currentTime!==lastTime && now-lastRun>=32){
    lastTime=video.currentTime;lastRun=now;
    try{drawHands(detector.detectForVideo(video,now),now)}
    catch{stop();notice('追踪已中断，请重新开启摄像头。');return}
  }
  frame=requestAnimationFrame(loop);
}
async function start(){
  enableVoice();
  notice('');const ticket=++epoch;loading=true;buttonText('取消启动');
  $('mode').textContent='等待授权';
  let phase='camera';
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('insecure');
    const source=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:540}},audio:false});
    if(ticket!==epoch){source.getTracks().forEach(t=>t.stop());return}
    stream=source;source.getVideoTracks()[0].onended=()=>{if(ticket===epoch){stop();notice('摄像头连接已结束，可重新开启。')}};
    video.srcObject=source;await video.play();if(ticket!==epoch)return;
    stage.classList.add('live');$('mode').textContent='加载手部追踪';$('caption').textContent='正在准备手部识别模型…';
    phase='model';
    const base=new URL('./',location.href).href;
    const {FilesetResolver,HandLandmarker}=await import(base+'vision_bundle.mjs');
    const files=await FilesetResolver.forVisionTasks(base.slice(0,-1));
    if(ticket!==epoch)return;
    const options={baseOptions:{modelAssetPath:base+'hand_landmarker.task'},runningMode:'VIDEO',numHands:2,minHandDetectionConfidence:.55,minTrackingConfidence:.55};
    let model;
    try{model=await HandLandmarker.createFromOptions(files,{...options,baseOptions:{...options.baseOptions,delegate:'GPU'}})}
    catch{if(ticket!==epoch)return;model=await HandLandmarker.createFromOptions(files,options)}
    if(ticket!==epoch){model.close();return}
    detector=model;loading=false;buttonText('关闭摄像头');$('mode').textContent='实时追踪';frame=requestAnimationFrame(loop);
  }catch(e){
    if(ticket!==epoch)return;stop();
    notice(phase==='model'?'手部模型加载失败，请使用新版 Chrome 或 Edge 重试。':
      e.name==='NotAllowedError'?'请在浏览器的网站权限中允许使用摄像头，再重新开启。':
      e.name==='NotFoundError'?'未找到摄像头。连接摄像头后可以重试，也可以点击卡片体验。':
      e.message==='insecure'?'请通过 HTTPS 或本机地址打开网页以使用摄像头。':'摄像头暂时不可用。请检查是否正被其他应用占用。');
  }
}
$('camera').onclick=()=>{if(loading||stream){stop();notice('')}else start()};
window.addEventListener('pagehide',stop);
$('help').onclick=()=>$('guide').showModal();
$('close').onclick=$('got').onclick=()=>$('guide').close();
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}catch{notice('当前浏览器不支持舞台全屏。')}};
document.addEventListener('fullscreenchange',()=>{const t=document.fullscreenElement?'退出全屏':'全屏舞台';$('full').title=t;$('full').setAttribute('aria-label',t)});
