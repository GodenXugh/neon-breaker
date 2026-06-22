// Generates neon brick-breaker PWA icons as PNG using only Node built-ins (zlib).
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function crc32(buf){ let c=~0>>>0; for(let i=0;i<buf.length;i++){ c^=buf[i]; for(let k=0;k<8;k++) c=(c>>>1)^(0xEDB88320 & -(c&1)); } return (~c)>>>0; }
function chunk(type,data){
  const len=Buffer.alloc(4); len.writeUInt32BE(data.length,0);
  const cd=Buffer.concat([Buffer.from(type,'ascii'),data]);
  const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(cd),0);
  return Buffer.concat([len,cd,crc]);
}
function encodePNG(w,h,rgba){
  const sig=Buffer.from([137,80,78,71,13,10,26,10]);
  const ihdr=Buffer.alloc(13);
  ihdr.writeUInt32BE(w,0); ihdr.writeUInt32BE(h,4); ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  const stride=w*4+1; const raw=Buffer.alloc(stride*h);
  for(let y=0;y<h;y++){ raw[y*stride]=0; rgba.copy(raw,y*stride+1,y*w*4,(y+1)*w*4); }
  const idat=zlib.deflateSync(raw,{level:9});
  return Buffer.concat([sig,chunk('IHDR',ihdr),chunk('IDAT',idat),chunk('IEND',Buffer.alloc(0))]);
}

function mk(size, maskable){
  const w=size,h=size; const buf=Buffer.alloc(w*h*4); // transparent
  const cx=w/2, cy=h/2;
  // corner radius for "any" icons (transparent rounded). Maskable = full bleed square.
  const radius = maskable ? 0 : size*0.22;
  const inRound=(x,y)=>{
    if(radius<=0) return true;
    const rx=Math.min(x, w-1-x), ry=Math.min(y, h-1-y);
    if(rx>=radius||ry>=radius) return true;
    const dx=radius-rx, dy=radius-ry; return dx*dx+dy*dy<=radius*radius;
  };
  function setpx(x,y,r,g,b,a){
    x|=0;y|=0; if(x<0||y<0||x>=w||y>=h) return; if(!inRound(x,y)) return;
    const i=(y*w+x)*4; const A=a/255;
    buf[i]  =Math.round(buf[i]  *(1-A)+r*A);
    buf[i+1]=Math.round(buf[i+1]*(1-A)+g*A);
    buf[i+2]=Math.round(buf[i+2]*(1-A)+b*A);
    buf[i+3]=Math.min(255,Math.max(buf[i+3],Math.round(a + buf[i+3]*(1-A))));
  }
  // background radial gradient
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    const d=Math.hypot(x-cx,y-cy)/(size*0.7);
    const t=Math.min(1,d);
    const r=Math.round(13*(1-t)+5*t), g=Math.round(20*(1-t)+6*t), b=Math.round(48*(1-t)+15*t);
    setpx(x,y,r,g,b,255);
  }
  // subtle grid lines
  const grid=Math.round(size*0.083);
  for(let y=0;y<h;y+=grid) for(let x=0;x<w;x++) setpx(x,y,0,240,255,10);
  for(let x=0;x<w;x+=grid) for(let y=0;y<h;y++) setpx(x,y,0,240,255,10);

  function fillRect(x0,y0,rw,rh,r,g,b,a){ for(let y=y0;y<y0+rh;y++) for(let x=x0;x<x0+rw;x++) setpx(x,y,r,g,b,a); }
  function glowRect(x0,y0,rw,rh,r,g,b){
    const gl=Math.round(size*0.02);
    for(let y=y0-gl;y<y0+rh+gl;y++) for(let x=x0-gl;x<x0+rw+gl;x++){
      const inside = x>=x0&&x<x0+rw&&y>=y0&&y<y0+rh;
      if(inside){ setpx(x,y,r,g,b,255); }
      else { const dx=Math.max(x0-x,0,x-(x0+rw-1)), dy=Math.max(y0-y,0,y-(y0+rh-1)); const dd=Math.hypot(dx,dy); const a=Math.max(0,1-dd/gl)*90; if(a>0) setpx(x,y,r,g,b,a); }
    }
  }
  function glowCircle(cx0,cy0,rad,r,g,b){
    const gl=rad*2.2;
    for(let y=Math.floor(cy0-gl);y<=cy0+gl;y++) for(let x=Math.floor(cx0-gl);x<=cx0+gl;x++){
      const d=Math.hypot(x-cx0,y-cy0);
      if(d<=rad) setpx(x,y,r,g,b,255);
      else { const a=Math.max(0,1-(d-rad)/(gl-rad))*120; if(a>0) setpx(x,y,r,g,b,a); }
    }
  }
  // brick rows
  const cols=4, gap=Math.round(size*0.03);
  const areaW=size*0.74, left=(size-areaW)/2;
  const bw=(areaW-gap*(cols-1))/cols, bh=size*0.085;
  const top=size*0.20;
  const rowColors=[[0,240,255],[255,43,214],[255,230,0]];
  for(let row=0;row<3;row++){
    for(let c=0;c<cols;c++){
      const x=Math.round(left+c*(bw+gap)), y=Math.round(top+row*(bh+gap));
      const col=rowColors[row];
      glowRect(x,y,Math.round(bw),Math.round(bh),col[0],col[1],col[2]);
    }
  }
  // ball
  glowCircle(size*0.40, size*0.66, size*0.045, 255,255,255);
  // paddle (cyan->magenta)
  const pw=size*0.34, ph=size*0.06, px0=Math.round(cx-pw/2), py0=Math.round(size*0.80);
  for(let x=0;x<pw;x++){ const t=x/pw; const r=Math.round(0*(1-t)+255*t), g=Math.round(240*(1-t)+43*t), b=Math.round(255*(1-t)+214*t);
    for(let y=0;y<ph;y++) setpx(px0+x,py0+y,r,g,b,255); }
  // paddle glow
  glowRect(px0,py0,Math.round(pw),Math.round(ph),0,240,255);

  return encodePNG(w,h,buf);
}

const outDir=path.join(__dirname,'..','icons');
fs.mkdirSync(outDir,{recursive:true});
fs.writeFileSync(path.join(outDir,'icon-192.png'), mk(192,false));
fs.writeFileSync(path.join(outDir,'icon-512.png'), mk(512,false));
fs.writeFileSync(path.join(outDir,'icon-maskable-512.png'), mk(512,true));
fs.writeFileSync(path.join(outDir,'apple-touch-icon.png'), mk(180,false));
fs.writeFileSync(path.join(outDir,'favicon-32.png'), mk(32,false));
console.log('icons written to', outDir);
