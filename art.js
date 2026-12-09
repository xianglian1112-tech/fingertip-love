// A point-cloud heart, drawn once per size so camera inference keeps its frame budget.
(() => {
  const canvas = document.querySelector('#art');
  const ctx = canvas.getContext('2d');
  function render() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = w*dpr; canvas.height = h*dpr;
    ctx.scale(dpr,dpr);
    let seed = 247921;
    const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    const glow = (x,y,r,inner,outer) => {
      const g = ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,inner); g.addColorStop(1,outer);
      ctx.fillStyle = g; ctx.fillRect(x-r,y-r,2*r,2*r);
    };
    ctx.fillStyle='#1b1625'; ctx.fillRect(0,0,w,h);
    glow(w*.49,h*.48,w*.53,'#593148b3','#271b2d00');
    glow(w*.35,h*.24,h*.85,'#64304261','#3b233300');
    glow(w*.8,h*.68,h*1.3,'#34284970','#271b2d00');
    for(let i=0;i<w*1.9;i++){
      ctx.fillStyle='rgba(255,215,213,'+(rand()*.44+.04)+')';
      const sz=.25+rand()**4*1.4;ctx.fillRect(rand()*w,rand()*h,sz,sz);
    }
    const scale=Math.min(h*.021,w*.016);
    const cx=w*.5,cy=h*.47;
    function project(t,p){
      const fac = Math.cos(p);
      const x=16*Math.sin(t)**3*fac;
      const y=(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))*fac;
      const z=7.6*Math.sin(p);
      return [cx+scale*(.957*x+.29*z+.085*y),cy+scale*(-.98*y+.14*z-.08*x),z];
    }
    const dots=[];
    for(let i=0;i<17000;i++){
      const t=rand()*Math.PI*2,p=(rand()-.5)*Math.PI;
      const [x,y,z]=project(t,p);
      const ridge=Math.abs(Math.cos(p*27+Math.sin(t*3)*.9));
      const a=(.11+.58*ridge**8+.16*rand())*(z<0?.51:1);
      const r=(.28+rand()**3*1.12)*Math.max(.77,scale/7);
      dots.push([x+(rand()-.5)*1.9,y+(rand()-.5)*1.9,r,a,t,z]);
    }
    dots.sort((a,b)=>a[5]-b[5]);
    for(const [x,y,r,a,t,z] of dots){
      const warm=(Math.sin(t+.4)+1)/2;
      ctx.fillStyle='rgba(255,'+Math.round(118+warm*79+z*1.4)+','+Math.round(169+warm*27)+','+a+')';
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    // Loose stardust loops wrap in front of the heart and trail off on either side.
    for(let i=0;i<4300;i++){
      const t=rand()*Math.PI*2, band=rand(), radius=scale*(25+band*3.5);
      const x=Math.cos(t)*radius, y=Math.sin(t)*scale*(4+band*2);
      if(Math.sin(t)<0 && Math.abs(x)<scale*16)continue;
      const spread=(rand()+rand()+rand()-1.5)*(band>.85?8:2.7);
      const sx=cx+x+spread,sy=cy+scale*3+y-x*.21+spread;
      ctx.fillStyle='rgba(255,'+Math.round(158+rand()*67)+',192,'+(.08+rand()*.55)+')';
      const sz=.3+rand()**4*1.4;ctx.fillRect(sx,sy,sz,sz);
    }
    for(let i=0;i<30;i++){
      const x=rand()*w,y=rand()*h,r=1+rand()**2*3.6;
      glow(x,y,r*2.8,'#ffc7da30','#ffc7da00');
      ctx.fillStyle='#ffe7e3b3';ctx.beginPath();ctx.moveTo(x,y-r);
      ctx.quadraticCurveTo(x+.2,y-.3,x+r*.75,y);ctx.quadraticCurveTo(x+.2,y+.3,x,y+r);
      ctx.quadraticCurveTo(x-.2,y+.3,x-r*.75,y);ctx.quadraticCurveTo(x-.2,y-.3,x,y-r);ctx.fill();
    }
  }
  new ResizeObserver(render).observe(canvas);
})();
