/* pt-fast:start. Faster video saving, shared by every tool that saves videos. Edit dev/pt-fast.js, then run `python3 dev/build.py stamp`. */
/* Where the browser can encode video itself (WebCodecs), each frame is drawn, encoded and packed into a WebM or MP4 file as fast as the
   computer allows, instead of being recorded while it plays. Sound is made the same way: rendered offline, or cut from a file, then encoded.
   PTFAST.video() gives back null when this browser can't (no WebCodecs, no AAC for MP4 with sound, odd sizes): the tool then records as before. */
const PTFAST=(()=>{
  const ok=typeof VideoEncoder==='function'&&typeof VideoFrame==='function',idle=()=>new Promise(r=>setTimeout(r,0));
  const copyDesc=d=>d?new Uint8Array(d.buffer?d.buffer.slice(d.byteOffset||0,(d.byteOffset||0)+d.byteLength):d):null;
  async function pick(fmt,W,H,fps,withSound,vbps){if(!ok||W%2||H%2)return null;const br=Math.round(vbps||(W*H>600000?12e6:8e6));
    const vc=fmt==='mp4'?['avc1.640028','avc1.4d0028','avc1.42e028','avc1.640033']:['vp09.00.10.08','vp8'];let v=null;
    for(const codec of vc){const cfg={codec,width:W,height:H,bitrate:br,framerate:fps,latencyMode:'quality',...(fmt==='mp4'?{avc:{format:'avc'}}:{})};
      try{if((await VideoEncoder.isConfigSupported(cfg)).supported){v=cfg;break;}}catch(e){}}
    if(!v)return null;let a=null;
    if(withSound){if(typeof AudioEncoder!=='function'||typeof AudioData!=='function')return null;a={codec:fmt==='mp4'?'mp4a.40.2':'opus',sampleRate:48000,numberOfChannels:2,bitrate:160000};
      try{if(!(await AudioEncoder.isConfigSupported(a)).supported)return null;}catch(e){return null;}}
    return{fmt,v,a};}
  async function encode(plan,n,fps,draw,sound,prog,free){const vChunks=[],aChunks=[];let vDesc=null,aDesc=null,fail=null;
    const ve=new VideoEncoder({output:(ch,md)=>{const b=new Uint8Array(ch.byteLength);ch.copyTo(b);vChunks.push({b,t:ch.timestamp,d:ch.duration||Math.round(1e6/fps),k:ch.type==='key'});
        if(!vDesc&&md&&md.decoderConfig&&md.decoderConfig.description)vDesc=copyDesc(md.decoderConfig.description);},error:e=>{fail=e;}});
    ve.configure(plan.v);
    try{for(let i=0;i<n;i++){if(fail)throw fail;const c=await draw(i,i/fps),f=new VideoFrame(c,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});
        ve.encode(f,{keyFrame:i%(fps*2)===0});f.close();if(free)c.width=c.height=0;
        while(ve.encodeQueueSize>3&&!fail)await new Promise(r=>setTimeout(r,2));prog(i/n*.97);if(i%4===0)await idle();}
      await ve.flush();}finally{try{ve.close();}catch(e){}}
    if(fail)throw fail;
    if(sound&&plan.a){const ae=new AudioEncoder({output:(ch,md)=>{const b=new Uint8Array(ch.byteLength);ch.copyTo(b);aChunks.push({b,t:ch.timestamp,d:ch.duration});
        if(!aDesc&&md&&md.decoderConfig&&md.decoderConfig.description)aDesc=copyDesc(md.decoderConfig.description);},error:e=>{fail=e;}});
      ae.configure(plan.a);const sr=sound.sampleRate,L=sound.length,c0=sound.getChannelData(0),c1=sound.numberOfChannels>1?sound.getChannelData(1):c0,step=4800;
      try{for(let p=0;p<L;p+=step){const m=Math.min(step,L-p),data=new Float32Array(m*2);data.set(c0.subarray(p,p+m),0);data.set(c1.subarray(p,p+m),m);
          const ad=new AudioData({format:'f32-planar',sampleRate:sr,numberOfFrames:m,numberOfChannels:2,timestamp:Math.round(p*1e6/sr),data});ae.encode(ad);ad.close();
          while(ae.encodeQueueSize>8&&!fail)await new Promise(r=>setTimeout(r,2));}
        await ae.flush();}finally{try{ae.close();}catch(e){}}
      if(fail)throw fail;}
    prog(1);const dur=n/fps;
    return plan.fmt==='mp4'?mp4({W:plan.v.width,H:plan.v.height,v:vChunks,vDesc,a:aChunks,aDesc,dur}):webm({W:plan.v.width,H:plan.v.height,vCodec:plan.v.codec.startsWith('vp8')?'V_VP8':'V_VP9',v:vChunks,a:aChunks,aDesc,dur});}
  /* sound for a video: render(oc) puts sounds into an OfflineAudioContext of the right length; it comes back as 48 kHz stereo */
  async function offline(dur,render){const C=window.OfflineAudioContext||window.webkitOfflineAudioContext;if(!C)return null;const oc=new C(2,Math.max(1,Math.ceil(dur*48000)),48000);await render(oc);return oc.startRendering();}
  /* part of a decoded sound, from start for len seconds */
  function cut(buf,start,len){return offline(len,oc=>{const s=oc.createBufferSource();s.buffer=buf;s.connect(oc.destination);s.start(0,Math.min(start,Math.max(0,buf.duration-.01)),len);});}
  /* o: {fmt:'webm'|'mp4', W, H, fps, dur or n, draw(i,t) -> canvas (may be async), free: true when draw gives a new canvas each time,
        wantSound, sound: an AudioBuffer or an async function giving one (or null for silence), vbps, onProg(0..1)} */
  async function video(o){if(!ok)return null;const fps=o.fps||30,n=o.n||Math.max(1,Math.round(o.dur*fps));
    const plan=await pick(o.fmt==='mp4'?'mp4':'webm',o.W,o.H,fps,!!o.wantSound,o.vbps);if(!plan)return null;
    let snd=null;if(o.wantSound&&o.sound)snd=typeof o.sound==='function'?await o.sound():o.sound;
    return encode(plan,n,fps,o.draw,snd,o.onProg||(()=>{}),!!o.free);}

  /* ---------- packing a WebM file ---------- */
  function webm(o){const enc=new TextEncoder(),U=(v,n)=>{const b=new Uint8Array(n);for(let i=n-1;i>=0;i--){b[i]=v%256;v=Math.floor(v/256);}return b;};
    const uint=v=>{let n=1;while(n<8&&v>=2**(8*n))n++;return U(v,n);},f64=v=>{const b=new Uint8Array(8);new DataView(b.buffer).setFloat64(0,v);return b;};
    const vsize=s=>{let n=1;while(n<8&&s>=2**(7*n)-1)n++;const b=U(s,n);b[0]|=1<<(8-n);return b;};
    const idb=id=>{const a=[];while(id>0){a.unshift(id&255);id=Math.floor(id/256);}return new Uint8Array(a);};
    /* an element: its id, its size and its contents, kept as a list of pieces so big files aren't copied over and over */
    const E=(id,kids)=>{const parts=[];let len=0;for(const k of[].concat(kids)){if(k instanceof Uint8Array){parts.push(k);len+=k.length;}else{parts.push(...k.parts);len+=k.len;}}
      const h1=idb(id),h2=vsize(len);return{parts:[h1,h2,...parts],len:h1.length+h2.length+len};};
    const T=s=>enc.encode(s);
    const head=E(0x1A45DFA3,[E(0x4286,uint(1)),E(0x42F7,uint(1)),E(0x42F2,uint(4)),E(0x42F3,uint(8)),E(0x4282,T('webm')),E(0x4287,uint(4)),E(0x4285,uint(2))]);
    const info=E(0x1549A966,[E(0x2AD7B1,uint(1e6)),E(0x4D80,T('Photo Tools')),E(0x5741,T('Photo Tools')),E(0x4489,f64(o.dur*1000))]);
    const tracks=[E(0xAE,[E(0xD7,uint(1)),E(0x73C5,uint(1)),E(0x83,uint(1)),E(0x86,T(o.vCodec)),E(0xE0,[E(0xB0,uint(o.W)),E(0xBA,uint(o.H))])])];
    if(o.a.length){let oh=o.aDesc;if(!oh||oh.length<19){oh=new Uint8Array(19);oh.set(T('OpusHead'),0);const dv=new DataView(oh.buffer);oh[8]=1;oh[9]=2;dv.setUint16(10,312,true);dv.setUint32(12,48000,true);}
      tracks.push(E(0xAE,[E(0xD7,uint(2)),E(0x73C5,uint(2)),E(0x83,uint(2)),E(0x86,T('A_OPUS')),E(0x63A2,oh),E(0x56AA,uint(6500000)),E(0x56BB,uint(80000000)),E(0xE1,[E(0xB5,f64(48000)),E(0x9F,uint(2))])]));}
    /* blocks in time order; a new cluster starts at each video key frame */
    const blocks=[...o.v.map(c=>({...c,tr:1})),...o.a.map(c=>({...c,tr:2,k:true}))].sort((x,y)=>x.t-y.t||x.tr-y.tr);
    const clusters=[];let cur=null,cT=0;
    for(const bk of blocks){const ms=Math.round(bk.t/1000);if(!cur||(bk.tr===1&&bk.k)||ms-cT>30000){cur=[];cT=ms;clusters.push({t:cT,b:cur});}
      const hd=new Uint8Array(4);hd[0]=0x80|bk.tr;new DataView(hd.buffer).setInt16(1,ms-cT);hd[3]=bk.k?0x80:0;cur.push(E(0xA3,[hd,bk.b]));}
    const seg=E(0x18538067,[info,E(0x1654AE6B,tracks),...clusters.map(c=>E(0x1F43B675,[E(0xE7,uint(c.t)),...c.b]))]);
    return new Blob([...head.parts,...seg.parts],{type:'video/webm'});}

  /* ---------- packing an MP4 file ---------- */
  function mp4(o){const enc=new TextEncoder();
    const box=(type,...kids)=>{let len=8;const parts=[];for(const k of kids.flat()){if(k instanceof Uint8Array){parts.push(k);len+=k.length;}else{parts.push(...k.parts);len+=k.len;}}
      const h=new Uint8Array(8);new DataView(h.buffer).setUint32(0,len);h.set(enc.encode(type),4);return{parts:[h,...parts],len};};
    /* bytes from [value,byte count] pairs, text, or byte lists */
    const B=(...xs)=>{const out=[];for(const x of xs){if(Array.isArray(x)){const[v,n]=x;for(let i=n-1;i>=0;i--)out.push(Math.floor(v/2**(8*i))&255);}else if(typeof x==='string')out.push(...enc.encode(x));else out.push(...x);}return new Uint8Array(out);};
    const full=(type,ver,flags,...kids)=>box(type,B([ver,1],[flags,3]),...kids);
    const matrix=B([0x10000,4],[0,4],[0,4],[0,4],[0x10000,4],[0,4],[0,4],[0,4],[0x40000000,4]);
    const VTS=90000,ATS=48000,durMs=Math.round(o.dur*1000);
    const runs=ds=>{const r=[];for(const d of ds){if(r.length&&r[r.length-1][1]===d)r[r.length-1][0]++;else r.push([1,d]);}return r;};
    const stbl=(entry,samples,ts,offs,keys)=>box('stbl',full('stsd',0,0,B([1,4]),entry),
        full('stts',0,0,(()=>{const r=runs(samples.map(s=>Math.max(1,Math.round((s.d||0)*ts/1e6))));return B([r.length,4],...r.flatMap(([c,d])=>[[c,4],[d,4]]));})()),
        ...(keys?[full('stss',0,0,B([keys.length,4],...keys.map(k=>[k,4])))]:[]),
        full('stsc',0,0,B([1,4],[1,4],[1,4],[1,4])),full('stsz',0,0,B([0,4],[samples.length,4],...samples.map(s=>[s.b.length,4]))),
        full('stco',0,0,B([offs.length,4],...offs.map(x=>[x,4]))));
    const build=base=>{let off=base;const vOff=o.v.map(c=>{const x=off;off+=c.b.length;return x;}),aOff=o.a.map(c=>{const x=off;off+=c.b.length;return x;});
      const keys=o.v.map((c,i)=>c.k?i+1:0).filter(Boolean);
      const avc1=box('avc1',B([0,6],[1,2],[0,16],[o.W,2],[o.H,2],[0x480000,4],[0x480000,4],[0,4],[1,2],new Uint8Array(32),[0x18,2],[0xFFFF,2]),box('avcC',o.vDesc||new Uint8Array(0)));
      const vTrak=box('trak',full('tkhd',0,3,B([0,4],[0,4],[1,4],[0,4],[durMs,4],[0,8],[0,2],[0,2],[0,2],[0,2]),matrix,B([o.W*65536,4],[o.H*65536,4])),
        box('mdia',full('mdhd',0,0,B([0,4],[0,4],[VTS,4],[Math.round(o.dur*VTS),4],[0x55C4,2],[0,2])),full('hdlr',0,0,B([0,4],'vide',[0,12],'VideoHandler',[0,1])),
          box('minf',full('vmhd',0,1,B([0,8])),box('dinf',full('dref',0,0,B([1,4]),full('url ',0,1))),stbl(avc1,o.v,VTS,vOff,keys))));
      const traks=[vTrak];
      if(o.a.length){const asc=o.aDesc||new Uint8Array([0x11,0x90]),dsc=(tag,body)=>B([tag,1],[body.length,1],body);
        const esd=dsc(3,B([1,2],[0,1],dsc(4,B([0x40,1],[0x15,1],[0,3],[160000,4],[160000,4],dsc(5,asc))),dsc(6,B([2,1]))));
        const mp4a=box('mp4a',B([0,6],[1,2],[0,8],[2,2],[16,2],[0,2],[0,2],[ATS*65536,4]),full('esds',0,0,esd));
        traks.push(box('trak',full('tkhd',0,3,B([0,4],[0,4],[2,4],[0,4],[durMs,4],[0,8],[0,2],[1,2],[0x100,2],[0,2]),matrix,B([0,4],[0,4])),
          box('mdia',full('mdhd',0,0,B([0,4],[0,4],[ATS,4],[Math.round(o.dur*ATS),4],[0x55C4,2],[0,2])),full('hdlr',0,0,B([0,4],'soun',[0,12],'SoundHandler',[0,1])),
            box('minf',full('smhd',0,0,B([0,4])),box('dinf',full('dref',0,0,B([1,4]),full('url ',0,1))),stbl(mp4a,o.a.map(c=>({...c,d:c.d||1024*1e6/ATS})),ATS,aOff,null)))));}
      return box('moov',full('mvhd',0,0,B([0,4],[0,4],[1000,4],[durMs,4],[0x10000,4],[0x100,2],[0,10]),matrix,B([0,24],[traks.length+1,4])),...traks);};
    const ftyp=box('ftyp',B('isom',[512,4],'isom','iso2','avc1','mp41'));
    const mdatLen=8+o.v.reduce((s,c)=>s+c.b.length,0)+o.a.reduce((s,c)=>s+c.b.length,0);
    let moov=build(0);moov=build(ftyp.len+moov.len+8);
    const mh=new Uint8Array(8);new DataView(mh.buffer).setUint32(0,mdatLen);mh.set(enc.encode('mdat'),4);
    return new Blob([...ftyp.parts,...moov.parts,mh,...o.v.map(c=>c.b),...o.a.map(c=>c.b)],{type:'video/mp4'});}
  return{ok,video,offline,cut,webm,mp4};})();
/* pt-fast:end */
