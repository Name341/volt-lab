'use strict';
// A world unit is about ten centimetres. The tabletop stays at y = 0.
function outdoors(scene,camera,sun,hemi,rim,renderer,invalidate){
  const loader=new T.TextureLoader(),floorY=-7.65;
  const load=(key,srgb=false)=>{
    const t=loader.load(maps[key],()=>{renderer.shadowMap.needsUpdate=true;invalidate()});
    if(srgb)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
  };
  const wood=load('wood',true),grain=load('grain'),sky=load('noon');
  const U={pano:{value:sky},sunDir:{value:vec()},day:{value:1},golden:{value:0},night:{value:0},
    time:{value:0},wind:{value:1},tableSize:{value:new T.Vector2(9,5.4)},floorY:{value:floorY}};
  U.atmosphere={value:0};U.explore={value:0};U.offset={value:new T.Vector2()};U.meadows={value:null};
  // A fixed grass texture beneath the moving tufts prevents the distant
  // panorama from sliding over the ground when travelling in the van.
  function meadowTile(){
    const t=sheet(512,512,c=>{
      c.fillStyle='#84944a';c.fillRect(0,0,512,512);
      for(let j=0;j<39000;j++){
        const x=rand()*512,y=rand()*512,s=rand()*6.28,d=rand()*13+2;
        c.strokeStyle=['#536927','#b9ac58','#a0ac70','#3a5825','#7f853c','#b2b974'][j%6];
        c.globalAlpha=rand()*.57+.16;c.lineWidth=.5+rand()*2.2;
        c.beginPath();c.moveTo(x,y);c.lineTo(x+Math.cos(s)*d,y+Math.sin(s)*d);c.stroke()
      }
    });
    t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;return t
  }
  U.cover={value:null};U.coverAt={value:new T.Vector2()};
  function contactMap(origin,car,bench,animals,enemies=[]){
    if(!U.cover.value){
      const texture=sheet(384,384,()=>{});
      texture.colorSpace=T.NoColorSpace;texture.generateMipmaps=false;texture.minFilter=T.LinearFilter;
      U.cover.value=texture
    }
    const map=U.cover.value,c=map.image.getContext('2d');
    const ox=Math.round(origin.x),oz=Math.round(origin.z);
    U.coverAt.value.set(ox*10,oz*10);
    c.setTransform(12,0,0,-12,192-ox*12,192+oz*12);
    c.fillStyle='white';c.fillRect(ox-17,oz-17,34,34);
    const pen=c.createRadialGradient(0,0,.1,0,0,1);
    pen.addColorStop(0,'#000');pen.addColorStop(.52,'#000b');pen.addColorStop(1,'#0000');
    c.fillStyle=pen;
    function spot(x,z,r,d,rot,alpha){
      c.save();c.translate(x,z);c.rotate(rot);c.scale(r,d);c.globalAlpha=alpha;
      c.fillRect(-1,-1,2,2);c.restore()
    }
    const dir=U.sunDir.value;
    spot(0,0,hw*.18,hd*.19,0,.55);
    spot(bench.x,bench.z,1.56,1,0,.61);
    const {x,z}=car.position;
    spot(x,z,1.75,3.54,-car.rotation.y,.89);
    spot(x-dir.x*.94,z-dir.z*.94,1.57,3.13,-car.rotation.y,.55);
    for(const a of animals){
      if(a.life==='collected')continue;
      if(Math.abs(a.x-ox)>18||Math.abs(a.z-oz)>18)continue;
      const k=a.k;
      spot(a.x,a.z,1.28*k,k*.52,a.yaw,.42);
      const delta=a.life==='roaming'?.79:.17;
      spot(a.x-dir.x*k*delta,a.z-dir.z*k*delta,1.14*k,k*.47,a.yaw,.51)
    }
    for(const a of enemies){
      if(a.g.visible&&Math.abs(a.x-ox)<17&&Math.abs(a.z-oz)<17){
        spot(a.x,a.z,.64,.59,a.turn,.47);
        for(let j=1;j<=4;j++)spot(a.x-dir.x*j*.39,a.z-dir.z*j*.39,.39,.39,a.turn,.29)
      }
    }
    map.needsUpdate=true
  }
  const shared=`
    uniform sampler2D pano;
    uniform vec3 sunDir;
    uniform float day,golden,night,explore,atmosphere;
    uniform sampler2D meadows,cover;
    uniform vec2 coverAt;
    float lane(vec2 p){
      float a=length(p-vec2(0.,330.))-360.;
      return abs(abs(a)-8.6);
    }
    float shadeAt(vec2 xz){
      vec2 uv=(xz-coverAt)/320.;
      return mix(.29+.71*texture2D(cover,uv+.5).r,1.,smoothstep(.415,.492,max(abs(uv.x),abs(uv.y))));
    }
    const float PI=3.14159265;
    vec2 polar(vec3 d){return vec2(atan(d.z,d.x)/(2.*PI)+.405,asin(clamp(d.y,-1.,1.))/PI+.5);}
    float hash(vec2 p){return fract(sin(dot(mod(p,4096.),vec2(12.9898,78.233)))*43758.5453);}
    vec3 grade(vec3 col){
      return col*mix(vec3(.16,.22,.38),vec3(1.02,1.04,1.035),day)*mix(vec3(1.),vec3(1.32,.93,.56),golden);
    }`;
  const skyMat=new T.ShaderMaterial({uniforms:U,side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 dir;
      void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    fragmentShader:shared+`
      varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);vec2 uv=polar(d);
        vec3 c=texture2D(pano,uv).rgb;
        float mask=smoothstep(.03,.24,c.b-c.r+.045)*smoothstep(.26,.65,c.b);
        vec3 skyColor=grade(c);
        float k=max(0.,dot(d,sunDir));
        float haze=exp(-max(0.,d.y)*3.3);
        skyColor=mix(skyColor,mix(vec3(.018,.035,.114),vec3(.11,.18,.32),haze),night*mask);
        skyColor=mix(skyColor,mix(vec3(.2,.289,.54),vec3(1.,.52,.213),haze),golden*mask*.94);
        skyColor+=mask*(vec3(1.,.73,.46)*(.39*pow(k,18.)+.86*pow(k,234.))*(.4+golden)+vec3(1.)*smoothstep(.99965,.99987,k))*(1.-night);
        vec2 st=uv*vec2(1110.,560.);
        float star=smoothstep(.995,1.,hash(floor(st)))*(1.-smoothstep(.04,.375,length(fract(st)-.5)));
        float moon=max(0.,dot(d,normalize(vec3(.37,.45,-.82))));
        skyColor+=night*mask*(star+vec3(.78,.89,1.)*(smoothstep(.99953,.99966,moon)+.26*pow(moon,120.)));
        vec3 cloud=mix(vec3(.43,.50,.53),vec3(.18,.23,.27),smoothstep(.0,.53,d.y))*(.21+.79*day);
        skyColor=mix(skyColor,cloud,atmosphere);
        gl_FragColor=vec4(skyColor,1.);
      }`});
  let dome=new T.Mesh(new T.SphereGeometry(290,48,32),skyMat);dome.frustumCulled=false;dome.renderOrder=-5;scene.add(dome);
  const grassland=new T.Mesh(new T.PlaneGeometry(380,380),new T.ShaderMaterial({uniforms:U,
    vertexShader:`varying vec3 pos;
      void main(){pos=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(pos,1.);}`,
    fragmentShader:shared+`varying vec3 pos;
      void main(){
        vec3 d=normalize(vec3(pos.x,-14.,pos.z));vec3 c=texture2D(pano,polar(d)).rgb;
        float v=smoothstep(22.,82.,length(pos.xz));
        c=mix(c*vec3(.67,.77,.57),c,v);
        if(explore>.5){
          vec3 q=pos-cameraPosition;
          vec2 uv=pos.xz*.052;
          float meadowShade=sin(uv.x*1.6+cos(uv.y*1.3))*sin(uv.y*.6+sin(uv.x*.57))*.1+.91;
          vec3 grass=texture2D(meadows,uv).rgb*vec3(.75,.905,.64)*meadowShade;
          grass*=.8+texture2D(meadows,uv*.14).g*.35;
          float dist=length(q.xz);
          grass=mix(grass,vec3(.39,.46,.256)*meadowShade,.19+smoothstep(66.,229.,dist)*.25);
          float d=lane(pos.xz);
          vec3 soil=texture2D(meadows,uv*1.6).rgb;
          float pathMix=(1.-smoothstep(.76,3.8+3.1*soil.g,d))*smoothstep(.16,.71,soil.g);
          grass=mix(grass,vec3(.69,.535,.334)*(.73+.67*soil.r),pathMix);
          grass*=shadeAt(pos.xz);
          grass=mix(grass,vec3(.43,.50,.53),atmosphere*smoothstep(0.,580.,dist));
          c=mix(grass,texture2D(pano,polar(normalize(q))).rgb,smoothstep(640.,1870.,dist));
        }
        gl_FragColor=vec4(grade(c),1.);
      }`}));
  grassland.rotation.x=-half;grassland.position.y=floorY;scene.add(grassland);
  const shade=new T.Mesh(planeGeometry,new T.ShadowMaterial({opacity:.34,transparent:true}));
  shade.rotation.x=-half;shade.position.y=floorY+.022;shade.scale.set(110,110,1);shade.receiveShadow=true;scene.add(shade);

  let seed=78471;
  function rand(){seed=(seed*16807)%2147483647;return seed/2147483647}
  // Blade height controls wind displacement. Tufts have independent positions,
  // orientations and phases so the roots remain attached to the ground.
  U.tuft={value:sheet(256,256,(ctx)=>{
    for(let i=0;i<115;i++){
      const x=12+rand()*232,dx=(rand()-.5)*95+(x-128)*.31,ht=(65+rand()*165)*(1-Math.abs(x-128)*.0024),v=Math.floor(119+rand()*134);
      let w=1.6+rand()*3.5;ctx.fillStyle='rgb('+v+','+v+','+v+')';ctx.beginPath();
      ctx.moveTo(x-w,257);ctx.quadraticCurveTo(x-w*.25,252-ht*.67,x+dx,256-ht);
      ctx.quadraticCurveTo(x+w*1.41,250-ht*.6,x+w*.35,257);ctx.fill();
      if(i%21===0){
        ctx.strokeStyle='#e2d782';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x+dx,256-ht);ctx.lineTo(x+dx*1.12,242-ht);ctx.stroke()
      }
    }
  })};
  U.tuft.value.colorSpace=T.NoColorSpace;
  const grassGeo=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,3));
  const blades=[],coarse=matchMedia('(pointer:coarse)').matches;
  for(let i=0;i<(coarse?11500:18600);i++){
    let r=Math.sqrt(rand())*(i<6500?30:70),a=2*pi*rand(),x=r*Math.sin(a),z=r*Math.cos(a);
    blades.push(x,z,rand()*6.28,rand())
  }
  grassGeo.setAttribute('blade',new T.InstancedBufferAttribute(new Float32Array(blades),4));grassGeo.instanceCount=blades.length/4;
  const greenery=new T.Mesh(grassGeo,new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
    vertexShader:`
      attribute vec4 blade; varying vec3 patchPos; uniform float time,wind,floorY;
      uniform vec2 tableSize;
      varying vec2 tex;varying float tone,ao,distanceFade;
      void main(){
        tex=uv;vec2 p=blade.xy;float r=length(p);
        float a=blade.z,phase=time*1.8+p.x*.39+p.y*.23;
        float t=uv.y,b=sin(phase)+sin(.74*phase+time*.87+p.y*.43)*.49;
        float patchiness=sin(p.x*.62+cos(p.y*.82))*sin(p.y*.5);
        float height=(1.16+1.38*blade.w+.49*patchiness)*mix(1.,1.5,smoothstep(23.,57.,r));
        float sway=wind*t*t*height*(.18*b+.12);
        vec2 off=vec2(cos(a),sin(a))*position.x*height*1.25+vec2(sway,.36*sway);
        vec3 vertex=vec3(p.x+off.x,floorY-.06+height*t-.23*abs(sway),p.y+off.y);
        vec2 edge=abs(p)-tableSize;
        ao=mix(.41,1.,smoothstep(-2.,1.,max(edge.x,edge.y)));
        tone=.89+patchiness*.12+blade.w*.18+sin(a)*.12+b*.035;
        distanceFade=1.-smoothstep(41.,70.,r);
        patchPos=vertex;gl_Position=projectionMatrix*viewMatrix*vec4(vertex,1.);
      }`,
    fragmentShader:shared+`
      uniform sampler2D tuft;varying vec3 patchPos;
      varying vec2 tex;varying float tone,ao,distanceFade;
      void main(){
        vec4 c=texture2D(tuft,tex);if(c.a*distanceFade<.26)discard;
        vec3 base=mix(vec3(.075,.17,.047),vec3(.61,.74,.33),pow(tex.y,.88));
        base=mix(base,vec3(.82,.74,.36),smoothstep(.12,.27,c.g-c.b));
        vec3 col=base*ao*tone*(.36+.84*c.g);
        float farMix=smoothstep(22.,54.,length(patchPos.xz));
        vec3 p=patchPos+(patchPos-cameraPosition)*((patchPos.y+7.65)/max(1.,cameraPosition.y-patchPos.y));
        vec3 background=texture2D(pano,polar(normalize(vec3(p.x,-14.,p.z)))).rgb;
        float g=smoothstep(22.,82.,length(p.xz));
        background=mix(background*vec3(.67,.77,.57),background,g);
        gl_FragColor=vec4(grade(mix(col,background,farMix)),1.);
      }`}));
  greenery.frustumCulled=false;scene.add(greenery);
  let movingGrass;
  function roam(on,p){
    if(on&&!U.meadows.value)U.meadows.value=meadowTile();
    if(on&&!movingGrass){
      const shape=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1,1,2)),data=[];
      for(let j=0;j<(coarse?13200:22800);j++)data.push(rand(),rand(),rand()*pi*2,rand());
      shape.setAttribute('blade',new T.InstancedBufferAttribute(new Float32Array(data),4));shape.instanceCount=data.length/4;
      const mat=new T.ShaderMaterial({uniforms:U,side:T.DoubleSide,
        vertexShader:`
         attribute vec4 blade;
         varying vec2 tex;varying float tone,dist,root;varying vec2 worldXZ;varying float jitter;
         uniform float time,wind,floorY;uniform vec2 offset;
         void main(){
           float grid=blade.w<.53?68.:190.;
           vec2 p=mod(blade.xy*grid-offset+grid*.5,grid)+offset-grid*.5;
           float r=length(p-offset);dist=1.-smoothstep(.21,.5,r/grid);
           vec2 m=p*.1;
           if(abs(m.x-25.)<3.65||abs(m.y+43.)<3.65||abs(m.y-92.)<6.||length((m-vec2(-74.,-67.))/vec2(23.,16.))<1.||length((m-vec2(85.,49.))/vec2(19.,12.5))<1.||length((m-vec2(115.,-81.))/vec2(16.,11.5))<1.)dist=0.;
           worldXZ=p;jitter=fract(blade.z*61.03);
           float t=uv.y;tex=uv;
           float clump=.55+.45*sin(.159*p.x+sin(.22*p.y))*sin(.123*p.y);
           float h=(.89+clump*1.31+fract(blade.w*2.)*.94)*mix(.67,1.,smoothstep(8.,45.,length(p)));
           h*=.44+.56*dist;
           h*=.035+.965*smoothstep(1.7,4.7,abs(abs(length(p-vec2(0.,330.))-360.)-8.6));
           float sway=t*t*wind*h*(.13+.2*sin(time*2.+p.x*.37+p.y*.23));
           vec2 v=p+vec2(cos(blade.z),sin(blade.z))*position.x*h*(grid>100.?1.98:1.19)+vec2(sway,sway*.4);
           tone=clump*.23+.73+cos(blade.z)*.11;root=length(p);
           gl_Position=projectionMatrix*viewMatrix*vec4(v.x,floorY-.17+h*t,v.y,1.);
         }`,
        fragmentShader:shared+`
         varying vec2 tex;varying float tone,dist,root;uniform sampler2D tuft;
         varying vec2 worldXZ;varying float jitter;
         void main(){
           float sides=1.-smoothstep(.25,.5,abs(tex.x-.5));
           vec4 c=texture2D(tuft,tex);
           if(c.a*sides*dist<.27+jitter*.17)discard;
           vec3 leaf=mix(vec3(.15,.265,.067),vec3(.67,.744,.321),pow(tex.y,.84));
           leaf=mix(leaf,vec3(.85,.73,.365),smoothstep(.10,.21,c.g-c.b));
           vec3 floorTint=texture2D(meadows,worldXZ*.052).rgb*vec3(.74,.87,.61);
           vec3 stems=mix(floorTint,leaf*tone*(.45+.84*c.g),smoothstep(.03,.46,tex.y)*dist);
           stems*=.87+.22*jitter;
           gl_FragColor=vec4(grade(stems*shadeAt(worldXZ)),1.);
         }`});
      movingGrass=new T.Mesh(shape,mat);movingGrass.frustumCulled=false;scene.add(movingGrass)
    }
    U.explore.value=on?1:0;greenery.visible=!on;
    if(movingGrass){movingGrass.visible=on;movingGrass.geometry.instanceCount=Math.floor(movingGrass.geometry.attributes.blade.count*[.32,.62,.86,1][fieldPrefs.quality])}
    if(p)U.offset.value.set(p.x,p.z);
    const f=on?19:1;grassland.scale.set(f,f,1);dome.scale.setScalar(on?8:1)
  }
  const table=group(scene),topMat=new T.MeshStandardMaterial({map:wood,normalMap:grain,normalScale:new T.Vector2(.55,.55),roughness:.52,color:0xfff2d6});
  topMat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      diffuseColor.rgb=pow(diffuseColor.rgb,vec3(.79)) * vec3(1.03,1.02,.96)+vec3(.016,.008,.003);
    `)
  };
  const timber=topMat.clone();timber.color.setHex(0xc69b72);timber.roughness=.69;
  const top=box(table,topMat,0,-.275,0,18,.55,10.96,.115);
  const legs=[],rails=[];
  for(let i of [-1,1]){
    for(let j of [-1,1]){
      const leg=box(table,timber,0,-4,0,.85,7.44,.85,.047);
      legs.push({i,j,leg})
    }
    const a=box(table,timber,0,-1.23,0,16,1.38,.42,.032);
    const b=box(table,timber,0,-1.23,0,.41,1.38,9,.032);
    rails.push({i,a,b})
  }
  let hw=9,hd=5.48;
  function size(w,d){
    hw=Math.max(9,w);hd=Math.max(5.48,d);
    U.tableSize.value.set(hw,hd);
    top.scale.set(hw/9,1,hd/5.48);
    for(let t of [wood,grain]){t.repeat.set(hw/8.9,hd/8.9);t.offset.set(.066,.204)}
    for(let {i,j,leg} of legs){leg.position.x=i*(hw-1);leg.position.z=j*(hd-.88)}
    for(let {i,a,b} of rails){
      a.position.z=i*(hd-.88);a.scale.x=(hw-1)/8;
      b.position.x=i*(hw-1);b.scale.z=(hd-.9)/4.5
    }
    const extent=Math.max(14.5,hw*1.3,hd*1.3);
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,far:extent*6});
    sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true
  }
  function timeOfDay(hour){
    const ang=(hour-6)*pi/12,h=Math.sin(ang);
    const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
    let day=smooth(h,-.21,.48),golden=smooth(h,-.27,.1)*(1-smooth(h,.1,.59)),night=1-smooth(h,-.34,.04);
    U.day.value=day;U.golden.value=golden;U.night.value=night;
    let dir=vec(-Math.cos(ang),Math.max(.18,h),-.47).normalize();
    if(h<-.1)dir.set(.37,.45,-.82).normalize();
    U.sunDir.value.copy(dir);
    sun.position.copy(dir).multiplyScalar(Math.max(28,hw*2,hd*2));
    sun.target.position.set(0,0,0);
    sun.color.setHex(0xfff6df).lerp(new T.Color(0xff8234),golden).lerp(new T.Color(0x9ab8ff),night);
    sun.intensity=1.75*day+golden*1.29+.195;
    hemi.color.setHex(0xe4efff).lerp(new T.Color(0xfac19d),golden).lerp(new T.Color(0x718ce0),night);
    hemi.groundColor.setHex(0xcda783);hemi.intensity=.77*day+.43*golden+.27;
    rim.intensity=.44*day+.14;shade.material.opacity=.19+.18*day;
    for(let m of [...materials.values(),topMat,timber])if(m.isMeshStandardMaterial){m.envMapIntensity=.13+.625*day+.31*golden}
    renderer.shadowMap.needsUpdate=true;invalidate()
  }
  size(hw,hd);
  return {size,timeOfDay,roam,contactMap,sky,sunDir:U.sunDir,atmosphere:U.atmosphere,day:U.day,topMat,update(t){U.time.value=t},get bounds(){return [hw,hd]},wind(v){U.wind.value=v}}
}
