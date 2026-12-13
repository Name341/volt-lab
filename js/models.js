'use strict';
const T=THREE, vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),pi=Math.PI,half=pi/2;
const materials=new Map(), geometries=new Map();
function material(color,metalness=0,roughness=.38,opts={}){
  const k=[color,metalness,roughness,JSON.stringify(opts)].join('/');
  if(!materials.has(k))materials.set(k,new T.MeshStandardMaterial({color,metalness,roughness,...opts}));
  return materials.get(k)
}
function geo(key,f){if(!geometries.has(key)){let g=f();g.userData.keep=true;geometries.set(key,g)}return geometries.get(key)}
const nickel=material(0xbcc4d0,.92,.19),steel=material(0x9ea5ae,.96,.29),gold=material(0xf6b752,.9,.21),
copper=material(0xe98b50,.88,.26),bakelite=material(0x1a1c21,.08,.36),rubber=material(0x12151c,.05,.56),
china=material(0xe3e2dd,.07,.29),dark=material(0x343b46,.25,.32),red=material(0xdb1320,.11,.25),blue=material(0x0b52b9,.12,.27);
function group(parent,x=0,y=0,z=0){let obj=new T.Group();obj.position.set(x,y,z);parent.add(obj);return obj}
function mesh(g,shape,mat,x,y,z){
  const m=new T.Mesh(shape,mat);g.add(m);m.position.set(x,y,z);
  m.castShadow=true;m.receiveShadow=true;return m
}
function box(g,mat,x,y,z,w,h,d,r=.04){
  return mesh(g,geo(['b',w,h,d,r].join(),()=>r?new T.RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d)),mat,x,y,z)
}
function cyl(g,mat,x,y,z,r,h,rot=0,r2=r,n=48){
  let o=mesh(g,geo(['c',r,h,r2,n].join(),()=>new T.CylinderGeometry(r,r2,h,n)),mat,x,y,z);o.rotation.z=rot;return o
}
function lathe(g,mat,x,y,z,p,axis=false){
  let o=mesh(g,geo('l'+p.join(),()=>new T.LatheGeometry(p.map(([a,b])=>new T.Vector2(a,b)),64)),mat,x,y,z);
  if(axis)o.rotation.z=-half;return o
}
function ring(g,mat,x,y,z,r,t,axis=false){
  let m=mesh(g,geo(['o',r,t].join(),()=>new T.TorusGeometry(r,t,12,48)),mat,x,y,z);
  if(axis)m.rotation.y=half;else m.rotation.x=half;return m
}
function tube(g,mat,points,r,n=32,sections=10){
  const curve=points.getPoint?points:new T.CatmullRomCurve3(points.map(([x,y,z])=>vec(x,y,z)));
  return mesh(g,new T.TubeGeometry(curve,n,r,sections,false),mat,0,0,0)
}
function sheet(w,h,draw){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d');draw(ctx,w,h);
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;return texture
}
function radial(stops){
  return sheet(128,128,c=>{let gr=c.createRadialGradient(64,64,0,64,64,64);stops.forEach(([s,v])=>gr.addColorStop(s,v));c.fillStyle=gr;c.fillRect(0,0,128,128)})
}
const contactMat=new T.MeshBasicMaterial({map:radial([[0,'#19202dba'],[.46,'#20283852'],[.72,'#31384523'],[1,'#363e4b00']]),depthWrite:false,transparent:true});
const planeGeometry=geo('plane',()=>new T.PlaneGeometry(1,1));
function contact(g,x,y,z,w,d){
  let s=mesh(g,planeGeometry,contactMat,x,y,z);s.rotation.x=-half;s.scale.set(w,d,1);
  s.receiveShadow=s.castShadow=false;return s
}
function print(g,x,y,z,w,h,text,color,angle=-half){
  const key='label'+text+color;
  if(!materials.has(key)){
    const map=sheet(512,128,(c,W,H)=>{c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font='bold 102px Arial';c.fillText(text,W/2,H*.54,W)});
    materials.set(key,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  }
  let m=mesh(g,planeGeometry,materials.get(key),x,y,z);m.receiveShadow=false;m.scale.set(w,h,1);m.rotation.x=angle;m.castShadow=false;return m
}
function screw(g,x,y,z,r=.11,mat=nickel){
  cyl(g,mat,x,y,z,r,.038);
  box(g,rubber,x,y+.019,z,1.66*r,.007,.031,.003).rotation.y=.8;
}
function base(g,w,d,mat=china){
  contact(g,0,.009,0,w*1.48,d*1.64);
  for(let side of [-1,1])contact(g,side*w*.32,.012,0,w*.71,d*1.44);
  box(g,rubber,0,.1,0,w-.11,.14,d-.12,.06);
  box(g,mat,0,.26,0,w,.34,d,.115);
  box(g,mat,0,.421,0,w-.13,.026,d-.13,.013)
}
function terminal(g,side,x,y,z,mat=nickel,small=false){
  const t=group(g,x,y,z);
  contact(t,0,.006,0,.99,.97);
  cyl(t,steel,0,.042,0,.308,.079);
  cyl(t,mat,0,.133,0,.275,.14,0,.296);
  ring(t,mat,0,.201,0,.253,.023);
  cyl(t,gold,0,.238,0,.143,.122);
  cyl(t,mat,0,.335,0,.235,.109,0,.228,24);
  ring(t,mat,0,.387,0,.204,.031);
  cyl(t,nickel,0,.405,0,.179,.046);
  cyl(t,steel,0,.43,0,.118,.012);
  cyl(t,rubber,0,.44,0,.083,.012);
  t.userData.pin=side;
  if(small)t.scale.setScalar(.85);
  g.userData.pins[side]=t
}
function rectifier(g){
  base(g,3.8,1.48);
  contact(g,0,.44,0,2.6,1.07);
  cyl(g,nickel,0,.89,0,.057,3,half);
  for(const s of [-1,1]){
    terminal(g,(s+1)/2,1.49*s,.437,0,nickel,true);
    print(g,s*1.49,.442,.479,1.24,.306,s<0?'A':'K','#192439');
    cyl(g,steel,s*.91,.89,0,.105,.115,half)
  }
  lathe(g,material(0x161b23,.09,.31),0,.89,0,
    [[.06,-.88],[.285,-.88],[.318,-.866],[.343,-.835],[.346,-.78],[.346,.78],[.343,.835],[.318,.866],[.285,.88],[.06,.88]],true);
  cyl(g,material(0xdfe4eb,.32,.32),.586,.89,0,.349,.221,half);
  print(g,-.156,1.242,0,1.01,.223,'DIODE','#e3e7ed');
}
function resistor(g,c){
  base(g,3.8,1.18);
  contact(g,0,.441,0,2.77,.93);
  cyl(g,nickel,0,.89,0,.052,3.01,half);
  for(let i of [-1,1]){
    terminal(g,(i+1)/2,i*1.49,.437,0,nickel,true);
    cyl(g,steel,i*1.16,.89,0,.076,.14,half);
  }
  lathe(g,material(0xd5a769,.11,.33),0,.89,0,[[.048,-1.12],[.2,-1.115],[.272,-1.084],[.327,-1.02],[.348,-.954],[.348,-.72],[.331,-.644],[.286,-.48],[.281,-.36],[.281,.36],[.286,.48],[.331,.644],[.348,.72],[.348,.954],[.327,1.02],[.272,1.084],[.2,1.115],[.048,1.12]],true);
  const bands=[0x141214,0x793416,0xc41219,0xf6630e,0xffc714,0x008545,0x0b49ab,0x713792,0x898784,0xebece9];
  let p=Math.floor(Math.log10(c.value))-1, v=Math.round(c.value/Math.pow(10,p));if(v>=100){p++;v=10}
  const colors=[material(bands[Math.floor(v/10)],.14,.28),material(bands[v%10],.18,.27),p<0?p===-1?gold:nickel:material(bands[p],.13,.25),gold];
  [-.814,-.343,.177,.814].forEach((x,i)=>cyl(g,colors[i],x,.89,0,Math.abs(x)>.5?.351:.284,.145,half))
}
function battery(g,c){
  base(g,4.55,1.84,bakelite);
  box(g,rubber,0,.448,0,3.33,.16,1.4,.08);
  for(let i of [-1,1]){
    terminal(g,(i+1)/2,i*1.88,.435,0,i===-1?red:bakelite);
    box(g,steel,i*1.538,.759,0,.061,.649,.79,.026);
    cyl(g,nickel,i*1.478,1.001,0,.317,.087,half);
    ring(g,nickel,i*1.424,1.001,0,.458,.038,true);
  }
  const b=group(g,0,1.069,0);
  cyl(b,rubber,.336,0,0,.619,2.16,half);
  cyl(b,material(0x1d2129,.54,.31),.35,0,0,.626,2.098,half);
  cyl(b,copper,-1.049,0,0,.626,.685,half);
  ring(b,copper,-1.383,0,0,.582,.042,true);
  ring(b,nickel,1.385,0,0,.59,.037,true);
  cyl(b,nickel,-.697,0,0,.628,.026,half);
  for(let i=0;i<2;i++){
    const a=pi*i+.27,h=group(b);h.rotation.x=a;
    print(h,.28,.631,0,1.78,.446,fmt(c.value)+' V','#f8f8f8');
    print(h,.24,.586,.232,.95,.158,'ALKALINE','#b9bec5',-half+.39);
    print(h,-1.05,.631,0,1.42,.352,'+','#321712');
    print(h,1.031,.631,0,1.34,.326,'−','#ffffff');
  }
}
function knife(g,c){
  base(g,3.78,1.7,bakelite);
  for(let i of [-1,1]){
    box(g,copper,i*1.115,.489,0,1.058,.114,.594,.042);
    terminal(g,(i+1)/2,i*1.43,.548,0,nickel,true);
    for(let k of [-1,1]){
      box(g,gold,.829*i,.768,.166*k,.415,.522,.092,.04);
      let pin=cyl(g,steel,i*.829,.868,.237*k,.092,.07);pin.rotation.x=half
    }
    for(let s of [-1,1])screw(g,i*1.56,.44,s*.592,.072);
  }
  let bar=group(g,-.83,.893,0);if(!c.closed)bar.rotation.z=.62;
  box(bar,copper,.898,0,0,2.024,.236,.234,.041);
  cyl(bar,copper,1.293,.21,0,.086,.454);
  cyl(bar,red,1.293,.49,0,.149,.335,0,.12);
  ring(bar,red,1.293,.648,0,.114,.037);
  cyl(bar,red,1.293,.659,0,.115,.043)
}
const glass=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,
  vertexShader:`varying vec3 N;varying vec3 V;
    void main(){vec4 mv=modelViewMatrix*vec4(position,1.);V=-mv.xyz;N=normalMatrix*normal;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying vec3 N;varying vec3 V;
    void main(){
      vec3 n=normalize(N);vec3 v=normalize(V);vec3 r=reflect(-v,n);
      float f=pow(1.-abs(dot(n,v)),2.35);
      float strip=(1.-smoothstep(.15,.202,abs(r.x+.56)))*(1.-smoothstep(.45,.55,abs(r.y-.39)))*smoothstep(.1,.45,r.z);
      float edge=(1.-smoothstep(.018,.075,abs(r.x-.885)))*(1.-smoothstep(.46,.79,abs(r.y-.1)))*step(.0,r.z);
      float halo=pow(max(0.,dot(r,normalize(vec3(-.6,.59,.77)))),12.);
      float l=clamp(.65*strip+.71*edge+.37*halo+.64*pow(max(0.,r.y),17.),0.,1.);
      vec3 shade=mix(vec3(.26,.36,.48),vec3(.85,.94,1.),smoothstep(-.88,-.11,r.y));
      shade=mix(shade,vec3(.14,.21,.27),smoothstep(.17,.95,f));
      gl_FragColor=vec4(mix(shade,vec3(1.),l),(.12+.73*f+.89*l)*(gl_FrontFacing?1.:.42));
    }`
});
const glowTexture=radial([[0,'#fffedfef'],[.11,'#ffec96e2'],[.36,'#ffb02482'],[.62,'#ff9b0a49'],[1,'#ff940000']]);
function lightbulb(g,c,power,dynamic){
  base(g,3.49,2.38);
  contact(g,0,.445,0,2.61,2.58);
  for(let i of [-1,1]){
    terminal(g,(i+1)/2,i*1.35,.438,0,nickel,true);
    for(let j of [-1,1])screw(g,i*1.42,.446,j*.86,.085)
  }
  lathe(g,bakelite,0,0,0,[[.01,.429],[.927,.43],[.969,.475],[.96,.565],[.919,.617],[.806,.662],[.742,.784],[.713,.904],[.711,1.014],[.681,1.073],[.51,1.086],[.45,.82]]);
  for(let i=0;i<3;i++)ring(g,bakelite,0,.79+i*.097,0,.72-i*.013,.035);
  cyl(g,gold,0,1.278,0,.568,.525);
  for(let i=0;i<4;i++)ring(g,i%2===0?gold:copper,0,1.082+i*.121,0,.554,.061);
  ring(g,steel,0,1.539,0,.532,.035);
  const shape=new T.SplineCurve([[.506,1.52],[.526,1.747],[.715,2.042],[.941,2.388],[1.019,2.767],[.951,3.129],[.756,3.439],[.422,3.68],[.14,3.755],[0,3.76]].map(p=>new T.Vector2(...p)));
  const bulb=lathe(g,glass,0,0,0,shape.getPoints(50).map(p=>[p.x,p.y]));
  bulb.castShadow=bulb.receiveShadow=false;bulb.renderOrder=3;
  const stem=cyl(g,glass,0,1.96,0,.11,.84,0,.221);stem.castShadow=stem.receiveShadow=false;
  for(let i of [-1,1])tube(g,steel,[[i*.084,1.552,0],[i*.117,2.255,0],[i*.404,2.52,0],[i*.47,2.944,0]],.023);
  const filament=tube(g,power||dynamic?material(0xfff8d3,0,.38,{emissive:0xffee93,emissiveIntensity:2}):bakelite,Array.from({length:113},(_,j)=>[-.47+.94*j/112,2.93+.041*Math.sin(.82*j)-.11*Math.sin(pi*j/112),.047*Math.cos(.82*j)]),.024,126,6);
  if(power||dynamic){
    const glow=filament.material,sprites=[];
    let f=Math.min(1,.14+Math.sqrt(power)/3.2);
    const l=new T.PointLight(0xffad39,11*f,7);l.position.y=2.32;g.add(l);
    for(let i=0;i<2;i++){
      const mat=new T.SpriteMaterial({map:glowTexture,transparent:true,opacity:f*(i?.58:.76),depthWrite:false,blending:i?T.AdditiveBlending:T.NormalBlending});
      const s=new T.Sprite(mat);s.position.y=2.803;s.scale.setScalar(i?2.54:4.84);s.renderOrder=4;g.add(s);sprites.push(s)
    }
    if(dynamic)g.userData.refreshValue=v=>{
      const intensity=Math.min(1,Math.sqrt(Math.abs(v?.p||0))/2.7);
      l.intensity=11*intensity;
      sprites.forEach((s,j)=>s.material.opacity=intensity*(j?.58:.76));
      filament.material=intensity>.025?glow:bakelite
    }
  }
}
function meter(g,c,reading){
  const amp=c.type==='amp';
  base(g,3.5,2.65,dark);
  box(g,bakelite,0,.73,-.215,3.14,.81,1.89,.145);
  box(g,steel,0,1.117,-.215,2.838,.092,1.563,.072);
  const faceDraw=(ctx,w,h)=>{
    ctx.fillStyle='#fffcf0';ctx.fillRect(0,0,w,h);ctx.save();ctx.translate(w/2,300);
    ctx.strokeStyle='#171d2d';ctx.fillStyle='#171d2d';ctx.textAlign='center';ctx.font='bold 24px Arial';
    for(let j=-20;j<=20;j++){
      ctx.save();ctx.rotate(j*.045);ctx.lineWidth=j%5?2:4;ctx.beginPath();ctx.moveTo(0,-232);ctx.lineTo(0,j%5?-215:-199);ctx.stroke();if(j%10===0)ctx.fillText(String((j+20)/40*(amp?4:20)),0,-171);ctx.restore()
    }
    ctx.font='bold 77px Arial';ctx.fillText(amp?'A':'V',0,-52);ctx.rotate(-.9+1.8*Math.min(1,(Math.abs(reading)||0)/(amp?4:20)));ctx.fillStyle='#d2241e';ctx.fillRect(-3,-241,6,244);ctx.restore();
    ctx.fillStyle='#1f2230';ctx.beginPath();ctx.arc(w/2,300,29,0,pi*2);ctx.fill()
  };
  const map=sheet(640,350,faceDraw);
  g.userData.refreshValue=v=>{
    reading=v?.[amp?'i':'u']||0;
    faceDraw(map.image.getContext('2d'),640,350);map.needsUpdate=true
  };
  const face=mesh(g,planeGeometry,new T.MeshBasicMaterial({map}),0,1.167,-.215);face.rotation.x=-half;face.scale.set(2.694,1.413,1);face.castShadow=false;
  for(let i of [-1,1])terminal(g,(i+1)/2,i*1.39,.436,.93,i<0?red:bakelite,true)
}
function rheostat(g,c){
  base(g,4.06,1.82);
  for(let i of [-1,1]){
    terminal(g,(i+1)/2,i*1.63,.439,.36,nickel);
    box(g,dark,i*1.26,.934,-.18,.169,1.225,1.062,.07)
  }
  cyl(g,steel,0,.988,-.176,.427,2.51,half);
  for(let i=0;i<36;i++)ring(g,i%2?copper:gold,-1.131+i*.065,.99,-.176,.43,.031,true);
  box(g,nickel,0,1.5,-.177,2.822,.095,.161);
  let pos=-1.05+2.1*c.value/(c.value+10);
  box(g,bakelite,pos,1.612,-.18,.379,.297,.623,.068);
  box(g,red,pos,1.77,-.18,.09,.023,.55,.01)
}
function inductor(g){
  base(g,4.38,2.06,china);
  contact(g,0,.446,0,3.8,1.94);
  const enamel=material(0xd96829,.79,.208),endcap=material(0x24252a,.25,.23);
  const h=1.295;
  cyl(g,steel,0,h,0,.445,2.68,half);
  for(const s of [-1,1]){
    terminal(g,(s+1)/2,1.75*s,.438,.28,nickel);
    box(g,bakelite,1.1*s,.694,0,.32,.52,1.26,.072);
    cyl(g,endcap,s*1.14,h,0,.789,.155,half);
    ring(g,endcap,s*1.198,h,0,.749,.036,true);
    cyl(g,steel,s*1.32,h,0,.39,.066,half);
    cyl(g,dark,s*1.36,h,0,.312,.035,half);
    ring(g,nickel,s*1.377,h,0,.307,.02,true);
    tube(g,enamel,[[s*1.75,.79,.28],[s*1.55,1.01,.59],[s*1.27,1.02,.746],[s*1.01,h,.626]],.056);
    print(g,s*1.76,.443,.788,1.04,.245,s<0?'1':'2','#20242e')
  }
  const winding=[];
  for(let j=0;j<=16*32;j++){
    const a=2*pi*j/32;
    winding.push([-1.01+2.02*j/512,h+Math.sin(a)*.626,Math.cos(a)*.626])
  }
  tube(g,enamel,winding,.0615,600,10)
}
function capacitor(g,c){
  base(g,3.24,1.62);for(let i of [-1,1])terminal(g,(i+1)/2,i*1.21,.437,0,nickel);
  print(g,-1.21,.443,.534,1.15,.282,'+','#bf291e');
  print(g,1.21,.443,.534,1.15,.282,'−','#20242e');
  cyl(g,blue,0,1.35,0,.64,1.76);cyl(g,nickel,0,2.236,0,.589,.046);
  ring(g,blue,0,2.199,0,.591,.05);
  for(let i of [-1,1])box(g,steel,0,2.263,0,.859,.009,.033).rotation.y=.8*i;
  print(g,0,1.38,.644,1.02,.246,fmt(c.value)+' µF','#ffffff',0)
}
function partObject(parent,c,reading,dynamic=false){
  let g=group(parent,c.x,0,c.z);g.rotation.y=-half*c.rot;g.userData={id:c.id,pins:[]};
  switch(c.type){
    case 'source':battery(g,c);break;
    case 'res':resistor(g,c);break;
    case 'diode':rectifier(g);break;
    case 'bulb':lightbulb(g,c,reading?.p,dynamic);break;
    case 'key':knife(g,c);break;
    case 'rheo':rheostat(g,c);break;
    case 'cap':capacitor(g,c);break;
    case 'coil':inductor(g);break;
    case 'volt':case 'amp':meter(g,c,reading?.[c.type==='volt'?'u':'i']);break;
    case 'node':cyl(g,bakelite,0,.14,0,.455,.25);terminal(g,0,0,.256,0,gold);break;
  }
  return g
}
