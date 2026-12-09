const $ = id => document.getElementById(id);
const stage = $('stage'), video = $('video'), overlay = $('tracking');
const pen = overlay.getContext('2d');
const fingers = ['食指','中指','无名指','小指'];
const effects = [
  ['I','I','var(--sky)'],['Love','Love','var(--blush)'],
  ['U','U','var(--sky)'],['♥','蓝色爱心','var(--sky)'],
  ['Yes','Yes','var(--sky)'],['No','No','var(--blush)'],
  ['♥','爱心','var(--blush)'],['♡','爱心雨','var(--blush)']
];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const spokenWords=['I','love','you',null,'yes','no',null,null];
const wordBuffers=new Map();
let voiceContext, nextWordAt=0;
function enableVoice(){
  const AudioEngine=window.AudioContext || window.webkitAudioContext;
  if(!AudioEngine)return;
  if(!voiceContext){
    voiceContext=new AudioEngine();
    voiceContext.onstatechange=()=>{$('sound').hidden=voiceContext.state==='running'};
  }
  $('sound').hidden=voiceContext.state==='running';
  if(voiceContext.state!=='running' && navigator.userActivation?.isActive!==false)voiceContext.resume().catch(()=>{});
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
  if(voiceContext.state!=='running')return;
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
  const [word,title,color]=effects[i];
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
  const flightClass=i===3?'flying big-heart blue-heart':i>=6?'flying big-heart':'flying';
  animateNode(flightClass,word,color,reduced.matches?endX:x,reduced.matches?endY:y,frames,{duration:1550,easing:'ease-out'});
  if(!reduced.matches && i!==3){
    const mixedRain=i===4, rain=mixedRain||i===7, count=rain?24:12;
    for(let n=0;n<count;n++){
      const a=Math.random()*Math.PI*2, radius=(.12+Math.random()*.24)*Math.min(w,h);
      const bx=rain?w*(.05+Math.random()*.90):endX,by=rain?-30:endY;
      const ex=rain?(Math.random()-.5)*70:Math.cos(a)*radius,ey=rain?h+40:Math.sin(a)*radius;
      if(rain){
        const size=.74+Math.random()*.52;
        const star=mixedRain && n%2===0;
        const rainColor=(star || (!mixedRain && n%3===0))?'var(--sky)':'var(--blush)';
        animateNode('spark rain-heart',star?'★':'♥',rainColor,bx,by,[
          {transform:offset(size,0,0),opacity:0},{opacity:1,offset:.09},
          {opacity:1,offset:.84},{transform:offset(size,ex,ey+24),opacity:0}
        ],{duration:1700+Math.random()*450,delay:Math.random()*620,fill:'backwards',easing:'linear'});
      }else{
        animateNode('spark',i===6?'♡':'·',color,bx,by,[
          {transform:offset(.3,0,0),opacity:0},{opacity:1,offset:.12},
          {transform:offset(.5+Math.random()*.7,ex,ey),opacity:0}
        ],{duration:920,delay:460+Math.random()*200,fill:'backwards',easing:'ease-out'});
      }
    }
  }else if(i===4){
    animateNode('spark rain-heart','★','var(--sky)',endX-62,endY-32,frames,{duration:1550});
    animateNode('spark rain-heart','♥','var(--blush)',endX+42,endY+8,frames,{duration:1550});
  }
  $('announcement').textContent=(i<4?'左手':'右手')+fingers[i%4]+'，'+title;
}

// Use palm-relative distances, with separate contact/release thresholds for each hand.
const tips=[8,12,16,20];
const connections=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[0,17],[17,18],[18,19],[19,20]];
const contactLimits=[[.41,.46,.42,.42],[.35,.40,.36,.36]];
const fresh=()=>({held:-1,near:-1,since:0,lastSeen:-Infinity,releaseAt:null,previous:[],heldMin:Infinity,openPeak:0});
let gates=[fresh(),fresh()];
function contact(side,distances,now,quickFinger=-1,raw=distances){
  const left=side===0,entryLimit=contactLimits[side];
  const g=gates[side], previous=g.previous, gap=now-g.lastSeen;
  g.lastSeen=now;g.previous=distances;
  let nearest=-1;
  for(let f=0;f<4;f++){
    if(distances[f]<=entryLimit[f] && (nearest<0 || distances[f]<distances[nearest]))nearest=f;
  }
  if(g.near>=0 && nearest>=0 && distances[g.near]<=entryLimit[g.near] && distances[g.near]<=distances[nearest]+.035)nearest=g.near;
  if(g.held>=0){
    const oldGap=distances[g.held];
    // A small but distinct opening and closing can be a second tap even inside the entry radius.
    if(left && (g.held===1 || g.held===2)){
      const separation=raw[g.held];
      g.heldMin=Math.min(g.heldMin,separation);
      if(separation>=g.heldMin+.15)g.openPeak=Math.max(g.openPeak,separation);
      if(nearest===g.held && g.openPeak-separation>=.13 && separation<=entryLimit[nearest]){
        g.heldMin=separation;g.openPeak=0;g.releaseAt=null;return nearest;
      }
    }
    const newInnerFinger=left && (nearest===1 || nearest===2);
    const switched=nearest>=0 && nearest!==g.held && (
      (oldGap>entryLimit[g.held] && oldGap-distances[nearest]>(left?.10:.13)) ||
      (newInnerFinger && oldGap>.28 && oldGap-distances[nearest]>(quickFinger===nearest?.08:.18)));
    if(!switched){
      if(oldGap<entryLimit[g.held]+(left?.08:.12)){g.releaseAt=null;return -1}
      if(g.releaseAt===null)g.releaseAt=now;
      if(oldGap<entryLimit[g.held]+.26 && now-g.releaseAt<28)return -1;
    }
    g.held=-1;g.near=-1;g.releaseAt=null;
  }
  if(nearest!==g.near){g.near=nearest;g.since=now}
  if(nearest<0)return -1;
  // A decisive closing motion can land in just one captured frame.
  const distinct=raw[nearest]<.23 && raw.every((d,f)=>f===nearest || d>raw[nearest]+.12);
  const quickTap=distinct || (gap<=150 && previous[nearest]>entryLimit[nearest]+.08 && distances[nearest]<(left?.30:.22));
  if(nearest!==quickFinger && !quickTap && now-g.since<(left?14:22))return -1;
  g.held=nearest;g.heldMin=raw[nearest];g.openPeak=0;g.near=-1;return nearest;
}

function pinchDistances(points,world,side){
  // Include the pads on the last finger segments. Soft contact often leaves a visible gap between tips.
  const pad=(tip,joint,part)=>({x:tip.x+(joint.x-tip.x)*part,y:tip.y+(joint.y-tip.y)*part,
    z:(tip.z??0)+((joint.z??0)-(tip.z??0))*part});
  const gap=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
  const distanceToPad=(point,tip,joint,part)=>{
    const dx=joint.x-tip.x,dy=joint.y-tip.y,dz=(joint.z??0)-(tip.z??0);
    const dot=(point.x-tip.x)*dx+(point.y-tip.y)*dy+((point.z??0)-(tip.z??0))*dz;
    const along=Math.max(0,Math.min(part,dot/Math.max(1e-12,dx*dx+dy*dy+dz*dz)));
    return gap(point,pad(tip,joint,along));
  };
  const measure=hand=>{
    const palm=Math.max(gap(hand[5],hand[17]),.85*gap(hand[0],hand[9]),.0001);
    const thumbPad=pad(hand[4],hand[3],.20);
    return tips.map((t,f)=>{
      const inner=side===0 && (f===1 || f===2);
      if(inner){
        const thumb=hand[4],finger=hand[t],thumbBase=pad(thumb,hand[3],.45);
        const separation=Math.min(distanceToPad(thumb,finger,hand[t-1],.70),
          distanceToPad(thumbBase,finger,hand[t-1],.70),distanceToPad(finger,thumb,hand[3],.45),
          distanceToPad(pad(finger,hand[t-1],.70),thumb,hand[3],.45));
        return Math.min(gap(thumb,finger),separation+.025*palm)/palm;
      }
      const fingerPad=pad(hand[t],hand[t-1],.22);
      const padGap=Math.min(gap(thumbPad,hand[t]),gap(hand[4],fingerPad),gap(thumbPad,fingerPad));
      return Math.min(gap(hand[4],hand[t])/palm,padGap/palm+.025);
    });
  };
  const imageGap=measure(points);
  if(!world)return imageGap;
  const spatialGap=measure(world);
  // Image alignment helps when the model estimates noisy depth at occluded tips.
  // Keep a 3D distance floor so merely crossing fingers in projection doesn't count.
  return spatialGap.map((d,f)=>Math.min(d,Math.max(.60*d,.65*imageGap[f]+.35*d)));
}
// Compare the bend of each finger, independent of palm size and image rotation.
function fingerBends(hand){
  const length=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0));
  return tips.map(t=>{
    const chain=length(hand[t-3],hand[t-2])+length(hand[t-2],hand[t-1])+length(hand[t-1],hand[t]);
    return Math.max(0,1-length(hand[t-3],hand[t])/Math.max(.00001,chain));
  });
}
// Keep only a short window of the current left hand; no enrollment or saved pose.
let leftMotion=[];
function leftContact(gaps,bends,now){
  leftMotion=leftMotion.filter(sample=>now>sample.time && now-sample.time<=210);
  const scores=gaps.slice();
  let quickFinger=-1;
  for(const f of [1,2]){
    if(gaps[f]>.60)continue;
    const peers=[0,1,2,3].filter(j=>j!==f);
    const extraBend=Math.max(0,bends[f]-Math.max(...peers.map(j=>bends[j])));
    let closing=0, closingLead=0;
    for(const sample of leftMotion){
      const travel=sample.gaps[f]-gaps[f];
      const peerTravel=Math.max(0,...peers.map(j=>sample.gaps[j]-gaps[j]));
      closing=Math.max(closing,travel);
      closingLead=Math.max(closingLead,travel-peerTravel);
    }
    // Prioritise the finger that actually moves to the thumb over a curled neighbour.
    scores[f]-=Math.min(.18,.62*extraBend)+Math.min(.12,.38*closingLead);
    const isolated=peers.every(j=>gaps[j]>gaps[f]+.12);
    const lightTap=isolated && closing>.065 && gaps[f]<contactLimits[0][f]+.09;
    if(lightTap)scores[f]=Math.min(scores[f],contactLimits[0][f]-.01);
    if((lightTap || (gaps[f]<.49 && closing>.18 && (closingLead>.09 || extraBend>.15))) &&
       (quickFinger<0 || scores[f]<scores[quickFinger]))quickFinger=f;
  }
  leftMotion.push({time:now,gaps});
  const clearTap=quickFinger>=0 && scores.every((s,i)=>i===quickFinger || s>scores[quickFinger]+.08);
  return contact(0,scores,now,clearTap?quickFinger:-1,gaps);
}
function drawHands(result,now){
  const w=stage.clientWidth,h=stage.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(overlay.width!==Math.round(w*dpr)||overlay.height!==Math.round(h*dpr)){
    overlay.width=Math.round(w*dpr);overlay.height=Math.round(h*dpr);
  }
  pen.setTransform(dpr,0,0,dpr,0,0);pen.clearRect(0,0,w,h);
  const scale=Math.max(w/video.videoWidth,h/video.videoHeight),vw=video.videoWidth*scale,vh=video.videoHeight*scale;
  const visible=[false,false];
  for(let hand=0;hand<result.landmarks.length;hand++){
    const landmarks=result.landmarks[hand];
    // Tasks Vision labels the source frame. Mirroring applies only to display coordinates.
    const label=result.handedness[hand][0].categoryName;
    const side=label==='Left'?0:1;
    visible[side]=true;
    const points=landmarks.map(p=>({x:(w-vw)/2+(1-p.x)*vw,y:(h-vh)/2+p.y*vh}));
    const world=result.worldLandmarks?.[hand];
    const gaps=pinchDistances(points,world,side);
    const chosen=side===0?leftContact(gaps,fingerBends(world??points),now):contact(1,gaps,now);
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
    if(side===1){
      pen.font='italic bold 24px Georgia, serif';pen.textAlign='center';pen.lineJoin='round';
      const near=Math.abs(points[8].x-points[12].x)<45 && Math.abs(points[8].y-points[12].y)<28;
      for(const f of [0,1]){
        const p=points[tips[f]],word=effects[4+f][0];
        if(p.x<0||p.x>w||p.y<0||p.y>h)continue;
        const x=Math.max(24,Math.min(w-24,p.x));
        const y=Math.max(25,Math.min(h-7,p.y+(near && f===1?25:-12)));
        pen.lineWidth=4;pen.strokeStyle='#233045';pen.strokeText(word,x,y);
        pen.fillStyle=f===0?'#c4e6ff':'#ffdae4';pen.fillText(word,x,y);
      }
    }
    if(chosen>=0){
      const p=points[tips[chosen]];
      emit(side*4+chosen,Math.max(28,Math.min(w-28,p.x)),Math.max(23,p.y-12));
    }
  }
  for(let side=0;side<2;side++){
    if(!visible[side] && gates[side].lastSeen!==-Infinity && now-gates[side].lastSeen>370){
      gates[side]=fresh();
      if(side===0)leftMotion=[];
    }
  }
  const caption=result.landmarks.length?'用指尖轻碰同手拇指':'请将手掌朝向镜头';
  if($('caption').textContent!==caption)$('caption').textContent=caption;
}
let detector,stream,frame=0,epoch=0,lastTime=-1,lastCount=-1,lastProgress=0,stalled=false,loading=false;
function nextFrame(delay=0){frame=setTimeout(loop,delay)}
function cancelFrame(){clearTimeout(frame)}
function notice(s){$('notice').textContent=s;$('notice').hidden=!s}
function buttonText(s){$('camera').querySelector('span').textContent=s}
function stop(){
  leftMotion=[];
  epoch++;loading=false;cancelFrame();
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;
  detector?.close();detector=null;gates=[fresh(),fresh()];lastTime=-1;lastCount=-1;stalled=false;
  stage.classList.remove('live');pen.clearRect(0,0,overlay.width,overlay.height);
  buttonText('开启摄像头');$('mode').textContent='镜头已关闭';$('caption').textContent='点「开启摄像头」重新进入镜头';
}
function loop(){
  if(!stream || !detector)return;
  const now=performance.now(),time=video.currentTime;
  const count=video.getVideoPlaybackQuality?.()?.totalVideoFrames??-1;
  if(!video.paused && video.readyState>=2 && (time!==lastTime || count!==lastCount)){
    lastTime=time;lastCount=count;
    try{drawHands(detector.detectForVideo(video,now),now)}
    catch{stop();notice('追踪已中断，请重新开启摄像头。');return}
    lastProgress=performance.now();
    if(stalled){stalled=false;notice('');$('mode').textContent='实时追踪'}
  }else if(!stalled && !document.hidden && now-lastProgress>3000){
    stalled=true;gates=[fresh(),fresh()];leftMotion=[];
    pen.clearRect(0,0,overlay.width,overlay.height);
    $('mode').textContent='等待新画面';$('caption').textContent='摄像头画面恢复后会继续识别';
    notice('摄像头画面暂停了。可以关闭再开启摄像头；在微信中也可以点右上角「…」，用手机浏览器打开。');
  }
  nextFrame(Math.max(4,32-(performance.now()-now)));
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden && stream){lastProgress=performance.now();if(video.paused)video.play().catch(()=>{})}
});
async function start(){
  notice('');const ticket=++epoch;loading=true;buttonText('取消启动');
  $('mode').textContent='等待授权';$('caption').textContent='允许使用摄像头后，画面会自动出现';
  let phase='camera';
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw new Error('insecure');
    const source=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:540}},audio:false});
    if(ticket!==epoch){source.getTracks().forEach(t=>t.stop());return}
    stream=source;source.getVideoTracks()[0].onended=()=>{if(ticket===epoch){stop();notice('摄像头连接已结束，可重新开启。')}};
    video.srcObject=source;await video.play();if(ticket!==epoch)return;
    stage.classList.add('live');$('mode').textContent='加载手部追踪';$('caption').textContent='正在准备手部识别模型…';
    enableVoice();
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
    detector=model;loading=false;lastProgress=performance.now();buttonText('关闭摄像头');$('mode').textContent='实时追踪';nextFrame();
  }catch(e){
    if(ticket!==epoch)return;stop();
    notice(phase==='model'?'手部模型加载失败，请使用新版 Chrome 或 Edge 重试。':
      e.name==='NotAllowedError'?'请在浏览器的网站权限中允许使用摄像头，再重新开启。':
      e.name==='NotFoundError'?'未找到摄像头。连接后，点「开启摄像头」重试。':
      e.message==='insecure'?'请通过 HTTPS 或本机地址打开网页以使用摄像头。':'摄像头暂时不可用。请检查是否正被其他应用占用。');
  }
}
$('camera').onclick=()=>{if(loading||stream){stop();notice('')}else start()};
window.addEventListener('pagehide',stop);
$('help').onclick=()=>$('guide').showModal();
$('got').onclick=()=>$('guide').close();
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await stage.requestFullscreen()}catch{notice('当前浏览器不支持舞台全屏。')}};
document.addEventListener('fullscreenchange',()=>{const t=document.fullscreenElement?'退出全屏':'全屏舞台';$('full').title=t;$('full').setAttribute('aria-label',t)});

$('sound').onclick=enableVoice;
document.addEventListener('click',()=>{if(voiceContext && voiceContext.state!=='running')enableVoice()});
window.addEventListener('pageshow',event=>{if(event.persisted && !stream && !loading)start()});
start();
