'use strict';
// Compact repeated fixed parts into a single draw per material.
function fieldBatch(g){
  g.updateWorldMatrix(true,true);
  const local=g.matrixWorld.clone().invert(),sets=new Map();
  g.traverse(o=>{
    if(!o.isMesh||o.material.transparent||o.geometry.attributes.color)return;
    if(!sets.has(o.material))sets.set(o.material,[]);
    sets.get(o.material).push(o)
  });
  for(const [mat,objects] of sets){
    if(objects.length<2)continue;
    const pos=[],n=[],tex=[],faces=[];
    for(const obj of objects){
      const shape=obj.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(local,obj.matrixWorld));
      const first=pos.length/3,att=shape.attributes;
      for(const v of att.position.array)pos.push(v);
      for(const v of att.normal.array)n.push(v);
      if(att.uv)for(const v of att.uv.array)tex.push(v);
      for(let i=0;i<(shape.index?.count||att.position.count);i++)faces.push(first+(shape.index?shape.index.getX(i):i));
      obj.removeFromParent()
    }
    const b=new T.BufferGeometry();
    b.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    b.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    if(tex.length)b.setAttribute('uv',new T.Float32BufferAttribute(tex,2));b.setIndex(faces);
    mesh(g,b,mat,0,0,0)
  }
  g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false})
}
function fBox(g,m,x,y,z,w,h,d,r=0){
  return mesh(g,geo(['fb',w,h,d,r].join(),()=>r?new T.RoundedBoxGeometry(w,h,d,r>.09?3:1,r):new T.BoxGeometry(w,h,d)),m,x,y,z)
}
function fRod(g,m,a,b,r,n=10){
  const v=vec(...b).sub(vec(...a)),l=v.length(),p=vec(...a).lerp(vec(...b),.5);
  const o=cyl(g,m,p.x,p.y,p.z,r,l,0,r,n);o.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize());return o
}
function fieldShadow(g,w,d,x=0,z=0){
  const m=geo('shadowPlate',()=>new T.PlaneGeometry(1,1));
  const sh=mesh(g,m,materialFieldShadow,x,.012,z);sh.scale.set(w,d,1);sh.rotation.x=-half;sh.castShadow=sh.receiveShadow=false;return sh
}
const materialFieldShadow=new T.MeshBasicMaterial({transparent:true,opacity:.83,depthWrite:false,
  map:radial([[0,'#14200df8'],[.47,'#132207bd'],[.8,'#1c25084a'],[1,'#152e0700']])});
function fieldVan(parent,nature){
  const root=group(parent),body=group(root),hull=group(body);
  const enamel=material(0x637b5d,.39,.39),inside=material(0x253435,.53,.26),edge=material(0x394b39,.35,.58),
    cream=material(0xe9e5d6,.31,.39),tire=material(0x1e2224,.04,.86),black=material(0x121819,.16,.52),
    glassVan=material(0x243b49,.69,.14),metal=material(0xa6aba5,.66,.29),
    orange=material(0xe19432,.36,.33),lamp=material(0xdce9ee,.52,.18,{emissive:0xffe6b2,emissiveIntensity:.23}),
    amber=material(0xe77c17,.25,.22,{emissive:0x9f4b00,emissiveIntensity:.36}),
    brake=material(0xa02216,.35,.25,{emissive:0xac1800,emissiveIntensity:.35});
  // Reflect the panorama in the windows as the van and observer move.
  glassVan.onBeforeCompile=shader=>{
    shader.uniforms.windowSky={value:nature.sky};shader.uniforms.windowDay=nature.day;
    shader.fragmentShader='uniform sampler2D windowSky;uniform float windowDay;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 wd=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      vec2 wuv=vec2(atan(wd.z,wd.x)/6.2831853+.405,asin(clamp(wd.y+.023,-1.,1.))/3.14159265+.5);
      vec3 landscape=texture2D(windowSky,wuv).rgb;
      float fr=pow(1.-abs(dot(normalize(vViewPosition),normal)),2.);
      outgoingLight=outgoingLight*.34+(landscape*landscape*vec3(.18,.24,.31)+vec3(.005,.012,.014))*(.21+.79*windowDay)*(1.+fr);
      #include <opaque_fragment>`)
  };
  const b=(...a)=>fBox(hull,...a),line=(...a)=>fRod(hull,...a);
  function circle(m,x,y,z,r,d){
    const o=cyl(hull,m,x,y,z,r,d,0,r,28);o.rotation.x=half;return o
  }
  // Body panels, pressed roof, waist trim and front cap.
  b(black,0,.445,0,1.52,.23,3.98,.084);
  b(enamel,0,.936,0,1.936,.967,4.32,.196);
  b(enamel,0,1.55,-.037,1.905,1.065,4.22,.21);
  b(edge,0,1.982,-.044,1.967,.067,4.273,.032);
  b(cream,0,2.053,-.044,1.966,.171,4.262,.081);
  b(cream,0,2.117,-.044,1.793,.08,4.056,.04);
  for(let i=-3;i<=3;i++)b(cream,i*.21,2.16,-.05,.047,.015,3.71,.007);
  b(enamel,0,1.203,2.058,1.797,.235,.174,.075);
  b(metal,0,1.219,2.156,1.59,.015,.022,.006);
  for(const s of [-1,1]){
    const glass=group(hull,.405*s,1.628,2.048);glass.rotation.x=-.111;
    fBox(glass,black,0,0,0,.836,.62,.107,.052);
    fBox(glass,glassVan,0,0,.032,.791,.567,.081,.039);
    line(black,[s*.195,1.328,2.173],[s*.54,1.494,2.128],.012);
    line(tire,[s*.393,1.47,2.132],[s*.759,1.534,2.123],.016);
    for(const [z,d] of [[1.383,.856],[.38,.895],[-.655,.89],[-1.549,.699]]){
      const window=group(hull,.925*s,1.616,z);
      fBox(window,black,0,0,0,.102,.604,d,.049);
      fBox(window,glassVan,s*.023,0,0,.076,.551,d-.054,.037);
      fBox(window,edge,s*.061,0,-.116,.012,.548,.019);
      b(edge,s*.965,.965,z,.02,.025,d-.1,.009)
    }
    for(const z of [.882,1.885,-.125,-1.151]){
      b(edge,.965*s,.953,z,.015,.703,.012);
      b(edge,.951*s,1.619,z,.014,.61,.012)
    }
    b(cream,.968*s,1.218,-.01,.012,.061,3.886);
    b(orange,.973*s,1.158,-.01,.013,.043,3.91);
    for(const z of [1.01,.039,-.25]){
      b(black,.989*s,1.099,z,.036,.059,.186,.014);
      b(metal,1.013*s,1.105,z,.031,.029,.16,.013)
    }
    b(black,1.008*s,.418,.04,.181,.067,1.593,.025);
    for(const z of [1.22,-1.19]){
      const arch=mesh(hull,geo('vanArch',()=>new T.CylinderGeometry(.445,.445,.064,32,1,false,-half,pi)),tire,s*.959,.396,z);
      arch.rotation.z=-s*half;
      const trim=mesh(hull,geo('vanFlare',()=>new T.TorusGeometry(.446,.031,7,30,pi)),edge,.993*s,.399,z);
      trim.rotation.y=half;
      b(tire,.904*s,.31,z-.442,.263,.36,.039,.013)
    }
    for(let i=0;i<7;i++)b(inside,s*.97,.954,-1.57+i*.046,.012,.19,.018);
    line(black,[.94*s,1.363,1.843],[1.144*s,1.456,1.879],.019);
    line(black,[1.144*s,1.456,1.879],[1.155*s,1.649,1.879],.016);
    b(black,s*1.155,1.651,1.876,.166,.28,.072,.035);
    b(metal,s*1.155,1.657,1.835,.139,.24,.013,.006);
    circle(edge,.697*s,.899,2.163,.169,.071);
    circle(metal,.697*s,.899,2.207,.133,.035);
    circle(black,.697*s,.899,2.225,.115,.019);
    circle(lamp,.697*s,.899,2.238,.1,.02);
    for(let i=-2;i<=2;i++)b(metal,.697*s+i*.031,.899,2.251,.003,.138,.005);
    circle(black,s*.723,1.111,2.163,.073,.046);
    circle(amber,s*.723,1.111,2.196,.059,.041);
    b(black,s*.724,1.615,-2.116,.088,.619,.042,.018);
    b(black,.4*s,1.592,-2.143,.694,.596,.08,.037);
    b(glassVan,.4*s,1.592,-2.166,.635,.534,.061,.03);
    b(tire,.79*s,.853,-2.143,.139,.443,.081,.036);
    b(brake,.79*s,.824,-2.189,.109,.239,.042,.017);
    b(amber,.79*s,1.002,-2.19,.11,.086,.04,.015);
    b(edge,.373*s,.971,-2.159,.619,.031,.021,.01);
    b(black,.78*s,.571,2.202,.093,.22,.123,.039);
    b(black,.75*s,2.223,-.19,.038,.057,3.431,.013);
    for(const z of [-1.76,-.72,.47,1.38])b(black,.745*s,2.184,z,.063,.17,.082);
    b(black,.846*s,2.334,-.15,.033,.036,3.285);
    for(let i=0;i<8;i++)b(black,s*.84,2.291,1.48-i*.465,.027,.093,.024)
  }
  b(enamel,0,1.629,2.067,.047,.655,.091,.022);
  b(black,0,.524,2.175,2.022,.162,.175,.057);b(black,0,.524,-2.182,2.011,.169,.181,.061);
  b(edge,0,.873,2.156,1.021,.535,.072,.036);
  b(black,0,.876,2.197,.914,.457,.011,.005);
  for(let i=0;i<9;i++)b(enamel,0,.675+i*.05,2.21,.962,.015,.023,.007);
  for(let i=-5;i<=5;i++)b(edge,i*.074,.888,2.208,.009,.47,.013);
  for(const s of [-1,1]){
    line(metal,[0,1.087,2.238],[s*.171,1.157,2.227],.015);
    line(metal,[0,1.087,2.238],[s*.056,1.177,2.227],.012)
  }
  b(edge,0,1.321,-2.168,.017,1.16,.013);
  for(const end of [-1,1]){
    const z=end>0?2.276:-2.283;
    b(cream,end>0?0:-.41,.551,z,.481,.105,.018,.006);
    print(hull,end>0?0:-.41,.551,z+.011*end,.432,.091,'В 452 ЛБ','#232831',0).rotation.y=end>0?0:pi
  }
  for(let i=0;i<14;i++)b(edge,0,2.247,1.45-i*.246,1.704,.031,.044);
  for(const z of [-1.781,1.478])b(black,0,2.334,z,1.699,.034,.033);
  b(material(0x745637,.02,.82),-.23,2.424,-1.088,1.015,.332,.753,.075);
  b(edge,.462,2.456,-.888,.41,.371,.929,.062);
  for(const x of [-.54,.054,.465])b(tire,x,2.422,-1.076,.042,.36,.792,.02);
  const wheels=[];
  function wheel(p,x,y,z,s,spare=false){
    const fork=group(p,x,y,z),hub=group(fork);
    const rim=(mat,r,depth,off)=>cyl(hub,mat,off*s,0,0,r,depth,half,r,32);
    rim(tire,.367,.242,0);rim(black,.343,.253,0);
    for(let i=0;i<28;i++){
      const a=i/28*2*pi;
      fBox(hub,tire,0,.369*Math.cos(a),.369*Math.sin(a),.258,.033,.057,.006).rotation.x=a
    }
    ring(hub,tire,s*.125,0,0,.301,.043,true);
    rim(cream,.223,.025,.136);rim(inside,.18,.019,.15);rim(metal,.14,.037,.155);rim(tire,.066,.059,.181);
    for(let i=0;i<5;i++)cyl(hub,nickel,s*.187,.098*Math.cos(i*1.257),.098*Math.sin(i*1.257),.013,.028,half,.013,6);
    fieldBatch(hub);
    if(!spare){wheels.push({hub,fork,front:z>0});fieldShadow(root,.7,.87,x,z)}
    return fork
  }
  for(const s of [-1,1])for(const z of [-1.19,1.22])wheel(root,.908*s,.382,z,s);
  wheel(body,.292,1.04,-2.318,1,true).rotation.y=half;
  fieldShadow(root,4.26,7.06);fieldShadow(root,3.38,4.46);
  fieldBatch(hull);
  const beamMap=radial([[0,'#fff5b4df'],[.46,'#ffec9383'],[1,'#ffe49300']]);
  const beam=new T.MeshBasicMaterial({map:beamMap,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(let s of [-1,1]){
    const spot=mesh(root,planeGeometry,beam,s*.96,.14,5.75);
    spot.rotation.x=-half;spot.scale.set(4.01,8.64,1);spot.receiveShadow=spot.castShadow=false
  }
  const cockpit=vanCab(root);
  function update(v,turn,t,dt,night,driving,stopping,insideCab){
    cockpit(insideCab,turn,v);body.visible=!insideCab;
    for(const w of wheels)w.fork.visible=!insideCab;
    for(const {hub,fork,front} of wheels){
      hub.rotation.x+=v*dt/.383;if(front)fork.rotation.y=turn
    }
    body.rotation.z=turn*v*.008;
    body.rotation.x=.003*Math.sin(t*7)*Math.min(1,Math.abs(v))+(stopping?.019:0);
    body.position.y=driving?.005*Math.sin(t*27)+.013*Math.sin(t*9)*Math.min(1,Math.abs(v)):0;
    lamp.emissiveIntensity=driving?night?3:1:.09;beam.opacity=night&&driving?.83:0;
    brake.emissiveIntensity=stopping?2.8:driving?.66:.18
  }
  return {root,update,body,wheels,enamel,lamp,beam}
}

// Original, non-functional props. The same solid artwork is used on the
// wooden bench, in the selection screen and in the foreground.
const huntingKits=[
  {name:'Янтарь',color:0xc38a4a,limit:12,delay:.72,reach:48,noise:46,detail:'Охотничье ружьё · Орех'},
  {name:'Сумрак',color:0x7d9784,limit:16,delay:.48,reach:48,noise:46,detail:'Охотничье ружьё · Графит'}
];
let walnutSkin;
function fieldWalnut(){
  if(!walnutSkin){
    const map=sheet(512,256,(c,w,h)=>{
      const r=fieldSeed(419);
      c.fillStyle='#8c4524';c.fillRect(0,0,w,h);
      for(let i=0;i<1150;i++){
        c.strokeStyle=['#5f2a17','#d08544','#482519','#c37746'][i%4];
        c.globalAlpha=.12+.21*r();c.lineWidth=.46+r()*1.7;
        const y=r()*h,q=y*.046;c.beginPath();c.moveTo(-2,y);
        c.bezierCurveTo(100,y+19*Math.sin(q),310,y+21*Math.sin(q*.44),w+1,y+3*r());c.stroke()
      }
    });
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(1.7,3.8);
    walnutSkin=new T.MeshStandardMaterial({map,roughness:.36,metalness:.15})
  }
  return walnutSkin
}
function huntingProp(parent,id,nature){
  const g=group(parent),skin=id?material(0x364438,.21,.56):fieldWalnut(),
    blueSteel=material(id?0x23282d:0x322f2c,.72,.28),accent=material(huntingKits[id].color,.64,.34),
    black=material(0x121619,.37,.45);
  // Reflect the same sky as the windows, with a satin finish and fine surface grain.
  blueSteel.onBeforeCompile=shader=>{
    shader.uniforms.fieldSky={value:nature.sky};shader.uniforms.lightLevel=nature.day;
    shader.vertexShader='varying vec3 localPos;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position;');
    shader.fragmentShader='varying vec3 localPos; uniform sampler2D fieldSky; uniform float lightLevel;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 vdir=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-vdir,normal),viewMatrix);
      vec2 uvSky=vec2(atan(reflected.z,reflected.x)/6.2831853+.405,asin(clamp(reflected.y+.023,-1.,1.))/3.14159265+.5);
      vec3 env=texture2D(fieldSky,uvSky,3.).rgb;
      float grazing=pow(1.-clamp(dot(vdir,normal),0.,1.),3.);
      vec3 grain=floor(localPos*vec3(3011.,3673.,933.));
      float brush=fract(sin(dot(mod(grain,151.),vec3(12.71,45.55,3.8)))*24698.35);
      outgoingLight+=env*env*vec3(.09,.115,.143)*(.27+.93*grazing)*(.1+.9*lightLevel);
      outgoingLight*=.92+.16*brush;
      #include <opaque_fragment>`)
  };
  const relief=(mat,points,depth,soft=.006,off=0)=>{
    const shape=new T.Shape(points.map(p=>new T.Vector2(...p)));shape.closePath();
    const geom=geo('hunt.'+points.join()+'_'+depth,()=>new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,
      bevelSize:soft,bevelThickness:soft,bevelSegments:3,steps:1}));
    const m=mesh(g,geom,mat,off-depth/2,0,0);m.rotation.y=half
  };
  relief(skin,[[-.447,-.126],[-.457,.006],[-.292,.01],[-.203,-.012],[-.118,.021],[.055,.019],
    [.07,-.044],[-.128,-.046],[-.178,-.067],[-.222,-.051],[-.29,-.075]],.066,.009);
  relief(black,[[-.474,-.124],[-.48,.006],[-.457,.008],[-.447,-.128]],.073,.005);
  relief(blueSteel,[[-.14,-.043],[-.136,.032],[-.08,.051],[.107,.046],[.148,.004],[.105,-.051],[-.05,-.055]],.081,.008);
  relief(skin,[[.089,-.046],[.131,.014],[.337,.011],[.373,-.005],[.354,-.032],[.236,-.044]],.069,.007);
  relief(blueSteel,[[.065,.009],[.074,.042],[.673,.034],[.673,.012]],id?.035:.042,.006);
  relief(black,[[.122,.044],[.656,.036],[.658,.04],[.137,.05]],.013,.002);
  relief(blueSteel,[[-.074,-.045],[-.055,-.092],[.038,-.092],[.071,-.046]],.022,.004);
  for(const s of [-1,1]){
    relief(accent,[[-.113,-.028],[-.093,-.012],[-.031,-.018],[.042,.016],[-.029,-.028]],.001,.001,.05*s);
    for(let i=0;i<6;i++)fBox(g,id?black:blueSteel,.041*s,-.013,-.179-i*.022,.003,.032,.006,.001).rotation.x=.29;
    for(let z of [.081,-.06])cyl(g,accent,.049*s,.013,z,.005,.006,half,.005,12)
  }
  if(id){
    relief(black,[[-.138,-.036],[-.081,-.042],[-.13,-.166],[-.186,-.154]],.041,.008);
    relief(blueSteel,[[-.145,.037],[-.11,.072],[.027,.073],[.047,.042]],.052,.005);
    fBox(g,accent,0,.07,.104,.045,.009,.029,.003)
  }else{
    fBox(g,accent,0,.037,.119,.078,.006,.012,.002);
    fBox(g,accent,0,.019,-.345,.077,.009,.012,.002)
  }
  fieldBatch(g);
  return g
}
function kitBench(parent,nature){
  const wood=nature.topMat;
  const holder=group(parent),g=group(holder),tools=[];holder.userData.items=tools;
  const trim=material(0x354539,.29,.45),foam=material(0x27342d,.06,.86);
  const b=(...a)=>fBox(g,...a);
  for(const x of [-.753,.753])for(const z of [-.348,.348]){
    b(trim,x,.417,z,.055,.817,.055,.006);b(bakelite,x,.059,z,.064,.116,.064,.006)
  }
  for(const z of [-.39,.39])b(trim,0,.749,z,1.71,.12,.049,.008);
  b(wood,0,.836,0,1.77,.073,.919,.024);
  b(trim,0,.773,.446,1.709,.151,.045,.009);
  print(g,0,.769,.471,1.263,.113,'ОХОТНИЧИЙ ЛАГЕРЬ','#fff5cd',0);
  b(foam,-.163,.887,.011,1.36,.031,.804,.012);
  for(const i of [0,1]){
    const z=i?-.179:.216,k=huntingKits[i];
    const item=huntingProp(holder,i,nature);tools.push(item);
    item.position.set(-.053,.963,z);item.rotation.set(0,half-.054,half);
    const c=material(k.color,.21,.63);
    b(c,.691,.98,z,.275,.205,.28,.014);
    b(foam,.691,1.051,z,.283,.043,.291,.007);
    print(g,.691,.971,z+.143,.253,.057,k.name.toUpperCase(),'#fff5cd',0);
    print(g,.691,1.085,z,.236,.093,'× '+k.limit,'#fff5cd');
    for(let x of [-.365,.197])b(trim,x,.92,z,.056,.046,.262,.011)
  }
  fieldShadow(g,3.54,2.4);fieldBatch(g);return holder
}

// Separate cab interior in the moving vehicle's frame.
function vanCab(parent){
  const interior=group(parent),dash=group(interior),trim=material(0x24352f,.39,.45),rim=material(0x171d1c,.17,.65),
   lining=material(0x9d9981,.1,.79),ivory=material(0xece3be,.22,.38),dashGreen=material(0x485d45,.35,.37);
  const b=(...a)=>fBox(dash,...a);
  b(trim,0,.49,.59,1.98,.14,3.54,.02);
  b(lining,0,2.053,.62,1.997,.191,3.19,.047);
  b(dashGreen,0,1.126,1.932,1.998,.438,.461,.043);
  b(rim,0,1.342,1.927,1.961,.063,.409,.028);
  b(trim,0,1.346,2.108,2.01,.066,.059,.013);
  for(const s of [-1,1]){
    b(trim,s*.923,1.602,2.064,.141,.796,.111,.044).rotation.x=-.113;
    b(rim,s*.849,1.642,2.054,.031,.675,.111,.015).rotation.x=-.113;
    b(rim,.46*s,1.939,2.02,.92,.05,.089,.02);
    b(railVan,s*.48,1.948,1.89,.62,.084,.035,.01).rotation.x=-.19;
    b(trim,s*.961,.895,1.312,.114,.914,1.542,.016);
    b(rim,s*.921,1.319,1.462,.1,.101,1.184,.019);
    b(trim,s*.964,1.609,.974,.092,.742,.066);
    fRod(dash,rim,[s*.18,1.38,2.135],[s*.548,1.413,2.12],.009);
    fRod(dash,rim,[s*.337,1.405,2.12],[s*.819,1.447,2.121],.01)
  }
  b(trim,0,1.619,2.042,.059,.644,.079,.014).rotation.x=-.11;
  b(rim,.013,1.822,1.968,.298,.099,.063,.025);
  b(material(0x5d707b,.7,.18),.013,1.822,1.93,.268,.078,.016,.006);
  fRod(dash,rim,[0,1.845,1.982],[0,2,2.063],.012);
  for(let i=0;i<8;i++)b(rim,-.675,1.056+i*.025,1.694,.31,.012,.026,.004);
  for(const x of [.109,.569,.773,-.204]){
    b(rim,x,1.164,1.681,.064,.073,.047,.015);b(ivory,x,1.165,1.651,.034,.036,.021,.009)
  }
  function dial(x,y,r){
    const map=sheet(256,256,(c,W,H)=>{
      c.translate(128,128);c.fillStyle='#192528';c.fillRect(-128,-128,256,256);
      c.fillStyle='#e3e1bf';c.textAlign='center';c.font='bold 21px Arial';
      for(let j=0;j<=30;j++){
        const a=-2.27+j*4.54/30;
        c.save();c.rotate(a);c.fillRect(-1.7,-119,3.4,j%5===0?19:8);c.restore();
        if(j%5===0)c.fillText(String(j*2),Math.sin(a)*82,-Math.cos(a)*82+8)
      }
      c.font='18px Arial';c.fillText('км/ч',0,62)
    });
    const plate=mesh(dash,new T.CircleGeometry(r,36),new T.MeshBasicMaterial({map}),x,y,1.657);plate.rotation.y=pi;
    ring(dash,steel,x,y,1.655,r,.006).rotation.x=0;
    const indicator=group(interior,x,y,1.645);
    fBox(indicator,amberNeedle,0,r*.39,0,.005,r*.83,.004);
    return indicator
  }
  const pointer=dial(.347,1.234,.091);dial(.191,1.228,.045).rotation.z=1.2;
  const steering=group(interior,.392,1.276,1.507);
  const outer=group(steering);outer.rotation.x=-.27;
  const wheel=group(outer);
  ring(wheel,rim,0,0,0,.203,.016).rotation.x=0;
  for(let i=0;i<3;i++){
    const a=pi*.486+i*2*pi/3;
    fRod(wheel,rim,[0,0,0],[.203*Math.cos(a),.203*Math.sin(a),0],.014)
  }
  cyl(wheel,rim,0,0,0,.062,.07).rotation.x=half;
  cyl(wheel,nickel,0,0,-.038,.033,.01).rotation.x=half;
  fRod(dash,trim,[.392,1.276,1.507],[.392,1.159,1.764],.041);
  fieldBatch(wheel);fieldBatch(dash);
  interior.visible=false;
  return (on,turn,v)=>{interior.visible=on;wheel.rotation.z=-turn*2.7;pointer.rotation.z=-2.27+4.54*3.6*Math.abs(v)/60}
}
const amberNeedle=material(0xff502c,.2,.3,{emissive:0xf44721,emissiveIntensity:.31}),railVan=material(0x7f806b,.05,.8);
