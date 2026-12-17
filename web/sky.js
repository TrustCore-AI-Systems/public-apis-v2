/* Project the Natural Earth dot mask onto an orthographic globe. Static, with no tracking. */
function drawSky(canvas,mask,light){
  const c=canvas.getContext('2d');
  if(!c)return;
  const w=860,h=274,R=232,cx=528,cy=239;
  c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,w,h);
  let seed=217;
  const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const rad=Math.PI/180;
  const ink=(a)=>light?'rgba(181,69,20,'+a+')':'rgba(255,135,67,'+a+')';
  function dot(x,y,r,col){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()}
  function halo(x,y,r,a){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,ink(a));g.addColorStop(.4,ink(a*.34));g.addColorStop(1,ink(0));c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
  }
  const tilt=18*rad,rot=-13*rad,lon0=14;
  function project(lon,lat){
    const a=lat*rad,b=(lon-lon0)*rad;
    const u=Math.cos(a)*Math.sin(b),v=-Math.cos(tilt)*Math.sin(a)+Math.sin(tilt)*Math.cos(a)*Math.cos(b);
    const z=Math.sin(tilt)*Math.sin(a)+Math.cos(tilt)*Math.cos(a)*Math.cos(b);
    return [cx+R*(u*Math.cos(rot)-v*Math.sin(rot)),cy+R*(u*Math.sin(rot)+v*Math.cos(rot)),z];
  }
  halo(cx+10,cy-140,360,light?.13:.16);
  for(let n=0;n<680;n++){
    const x=rng()*w,y=rng()*h,b=rng();
    dot(x,y,.23+.9*b*b*b,ink(.12+b*.48));
  }
  c.save();
  c.translate(cx,cy);c.rotate(-.27);
  [280,327,381,435].forEach((radius,i)=>{
    c.beginPath();c.ellipse(0,0,radius,radius*.54,0,0,Math.PI*2);
    c.strokeStyle=ink(.12+i*.02);c.lineWidth=.8;
    c.setLineDash(i%2?[2,6]:[]);c.stroke();
  });c.restore();
  const atmosphere=c.createRadialGradient(cx,cy,R*.52,cx,cy,R*1.17);
  [0,.45,.65,.735,.744,.8,1].forEach((pos,i)=>atmosphere.addColorStop(pos,ink([0,.025,.095,.23,.26,.1,0][i])));
  dot(cx,cy,R*1.17,atmosphere);
  c.save();
  c.beginPath();c.arc(cx,cy,R,0,2*Math.PI);c.strokeStyle=ink(.57);c.lineWidth=.8;c.stroke();c.clip();
  const grid=(fn)=>{
    c.beginPath();let drawing=false;
    for(let i=-180;i<=180;i++){
      const [x,y,z]=fn(i);
      if(z<0){drawing=false;continue}
      if(drawing)c.lineTo(x,y);else c.moveTo(x,y);drawing=true;
    }
    c.strokeStyle=ink(light?.19:.18);c.lineWidth=.7;c.stroke();
  };
  for(let j=-80;j<=80;j+=15)grid(i=>project(i,j));
  for(let j=-180;j<180;j+=15)grid(i=>project(j,i*.5));
  for(const [j,k] of mask){
    const lat=90-j*1.2,n=Math.max(1,Math.round(300*Math.cos(lat*rad))),lon=k*360/n-180;
    const [x,y,z]=project(lon,lat);
    if(z<0||y>h+3)continue;
    const brightness=Math.max(0,Math.min(1,.42+rng()*.52+(.45-z)*.23));
    dot(x,y,(.77+.56*Math.sqrt(z))*(.77+.33*rng()),ink(brightness));
  }
  c.restore();
  const city=(l,a)=>project(l,a).slice(0,2);
  const a=city(-74,40),b=city(-.12,51.5),d=city(25,60),e=city(76,29),f=city(33,8),g=city(-16,15),i=city(46,27),j=city(10,36);
  function arc(p,t,dx,dy,alpha){
    c.beginPath();c.moveTo(...p);c.quadraticCurveTo((p[0]+t[0])/2+dx,(p[1]+t[1])/2+dy,...t);
    c.strokeStyle=ink(alpha);c.lineWidth=1.05;c.stroke();
  }
  arc([155,208],a,-3,-132,.66);arc(a,b,24,-110,.96);arc(a,g,52,-46,.48);
  arc(b,d,4,-42,.6);arc(d,e,26,-100,.8);arc(b,i,18,-48,.7);arc(g,j,-22,-55,.64);
  arc(j,f,18,-8,.73);arc(e,[854,138],-30,-72,.6);arc(i,e,8,-25,.48);arc(f,[806,238],23,-66,.64);
  for(const p of [a,b,d,e,f,g,i,j,[212,115],[795,109]]){
    halo(p[0],p[1],19,.84);dot(...p,5.5,ink(.34));dot(...p,3,light?'#e26f28':'#ffb05b');dot(...p,1.65,'#fff5d5');
  }
}
