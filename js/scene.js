'use strict';
function environment(){
  // Equirectangular studio light panels for brushed and polished metal.
  const w=512,h=256,data=new Float32Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    let u=x/w,v=y/h,i=(x+w*y)*4;
    let lum=v<.41?.39:v<.52?.07:v<.79?.23:.58;
    if(v>.55&&v<.88&&((u>.055&&u<.21)||(u>.51&&u<.592)||(u>.815&&u<.85)))lum=3.1;
    if((v>.375&&v<.43&&u<.72)||(v>.92))lum=1.6;
    if((u>.33&&u<.379)||(u>.73&&u<.75))lum=.021;
    data.set([lum*.98,lum,lum*1.035,1],i)
  }
  const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
  map.needsUpdate=true;map.mapping=T.EquirectangularReflectionMapping;return map
}
function freeObject(group){
  group.traverse(o=>{
    if(o.geometry&&!o.geometry.userData.keep&&!o.isSprite)o.geometry.dispose();
    if(o.material&&o.material!==glass&&o.material!==contactMat&&![...materials.values()].includes(o.material)){
      if(o.material.map!==glowTexture)o.material.map?.dispose();o.material.dispose()
    }
  });group.removeFromParent()
}
function cord(g,points,color){
  let curve=new T.CatmullRomCurve3(points);
  let cable=tube(g,material(colors[color],.04,.32),curve,.087,56,12);
  for(let i of [0,1]){
    let p=curve.getPointAt(i),d=curve.getTangentAt(i).multiplyScalar(i?-1:1);
    for(let [dist,r,l,mat] of [[.13,.098,.25,nickel],[.285,.116,.19,material(colors[color],.06,.39)],[.39,.102,.049,rubber]]){
      let a=p.clone().addScaledVector(d,dist),part=cyl(g,mat,a.x,a.y,a.z,r,l);
      part.quaternion.setFromUnitVectors(vec(0,1,0),d);
    }
  }
  return cable
}
// Markers follow arc length along a 3D path. Orient each chevron with
// the projected tangent, including the sign of conventional current.
function currentMarkers(scene){
  const texture=sheet(96,96,c=>{
    c.lineJoin='round';c.lineCap='round';
    c.beginPath();c.moveTo(28,20);c.lineTo(66,48);c.lineTo(28,76);
    c.shadowBlur=15;c.shadowColor='#ffbf00';c.strokeStyle='#563a0b';c.lineWidth=28;c.stroke();
    c.shadowBlur=0;c.strokeStyle='#ffce2a';c.lineWidth=20;c.stroke();
    c.strokeStyle='#fff9ab';c.lineWidth=10;c.stroke();
  });
  texture.colorSpace=T.NoColorSpace;
  const shader=new T.ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,
    uniforms:{image:{value:texture},size:{value:24},aspect:{value:1}},
    vertexShader:`
      attribute vec3 tangent;attribute float magnitude,clearance;
      uniform float aspect,size;
      varying vec2 dir;
      void main(){
        vec4 a=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec4 b=projectionMatrix*modelViewMatrix*vec4(position+tangent,1.);
        dir=normalize((b.xy*a.w-a.xy*b.w)*vec2(aspect,1.)+vec2(.0000001,0.));
        // Clear the cable's insulation, but respect occluding objects.
        vec4 eye=modelViewMatrix*vec4(position,1.);
        eye.z=min(-.11,eye.z+clearance);
        vec4 front=projectionMatrix*eye;
        gl_Position=a;gl_Position.z=front.z*a.w/front.w;
        gl_PointSize=size*magnitude;
      }`,
    fragmentShader:`
      uniform sampler2D image;varying vec2 dir;
      void main(){
        vec2 p=gl_PointCoord-.5;p.y=-p.y;
        vec2 uv=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)))+.5;
        if(any(greaterThan(abs(uv-.5),vec2(.5))))discard;
        gl_FragColor=texture2D(image,uv);
      }`
  });
  let paths=[],capacity=0,geometry=new T.BufferGeometry(),clock=0;
  const points=new T.Points(geometry,shader);points.renderOrder=10;points.frustumCulled=false;points.visible=false;scene.add(points);
  function rebuild(model,res,wires,pins){
    paths=[];points.visible=false;
    if(!res||res.error)return;
    const add=(curve,i,component,id)=>{
      if(!Number.isFinite(i)||(!res.dynamic&&Math.abs(i)<1e-10))return;
      const length=curve.getLength();if(length<.1)return;
      const count=Math.max(1,Math.min(56,Math.round(length/(component?1.95:1.32))));
      paths.push({curve,i,component,count,length,id,phase:0,fade:1})
    };
    for(let w of model.wires)if(wires[w.id])add(wires[w.id].userData.curve,res.wireI[w.id],false,w.id);
    for(let c of model.parts){
      const i=res.data[c.id]?.i;if(!Number.isFinite(i)||(!res.dynamic&&!i))continue;
      const a=pins[c.id+':0'],b=pins[c.id+':1'];
      if(!a||!b)continue;
      const center=a.clone().lerp(b,.5);
      center.y=({source:1.67,bulb:1.22,key:.98,rheo:1.41,diode:1.24,res:1.2,coil:1.91,cap:1.6})[c.type]||.84;
      add(new T.CatmullRomCurve3([a,center,b]),i,true,c.id)
    }
    const max=Math.max(1e-10,...paths.map(p=>Math.abs(p.i)));
    let n=0;
    for(const p of paths){
      n+=p.count;
      p.speed=Math.sign(p.i)*(.62+1.58*Math.sqrt(Math.abs(p.i)/max))/p.length
    }
    if(n>capacity){
      capacity=Math.max(64,n*2);geometry.dispose();points.geometry=geometry=new T.BufferGeometry();
      for(const [key,dims] of [['position',3],['tangent',3],['magnitude',1],['clearance',1]]){
        geometry.setAttribute(key,new T.BufferAttribute(new Float32Array(dims*capacity),dims).setUsage(T.DynamicDrawUsage))
      }
    }
    geometry.setDrawRange(0,n)
  }
  function sample(res,ref,paused){
    for(const p of paths){
      p.i=(p.component?res.data[p.id]?.i:res.wireI[p.id])||0;
      const rel=Math.min(1,Math.abs(p.i)/Math.max(ref,1e-12));
      p.speed=paused?0:Math.sign(p.i)*2.65*Math.sqrt(rel)/p.length;
      p.fade=Math.min(1,Math.sqrt(rel*15))
    }
  }
  const pos=vec(),tan=vec();
  function draw(dt,enabled,w,h,ratio){
    points.visible=enabled&&paths.length>0;
    if(!points.visible)return;
    clock+=dt;shader.uniforms.size.value=(w<650?18:25)*ratio;shader.uniforms.aspect.value=w/h;
    const {position,tangent,magnitude,clearance}=geometry.attributes;
    let j=0;
    for(const p of paths){
      p.phase=(p.phase+p.speed*dt)%1;
      for(let k=0;k<p.count;k++){
        const f=(k+.5)/p.count+p.phase,t=f-Math.floor(f);
        p.curve.getPointAt(t,pos);p.curve.getTangentAt(t,tan).multiplyScalar(Math.sign(p.i)*.055);
        const edge=Math.min(1,Math.min(t,1-t)*p.length/.24);
        position.setXYZ(j,pos.x,pos.y,pos.z);tangent.setXYZ(j,tan.x,tan.y,tan.z);
        clearance.setX(j,p.component?1.15:.22);
        magnitude.setX(j++,edge*p.fade*(p.component?.78:1))
      }
    }
    position.needsUpdate=tangent.needsUpdate=magnitude.needsUpdate=clearance.needsUpdate=true
  }
  return {draw,rebuild,sample,get count(){return paths.length}}
}
function makeScene(canvas,onFrame){
  let renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:true});
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
  const camera=new T.PerspectiveCamera(26,1,.1,600),scene=new T.Scene();
  scene.environment=environment();
  let hemi=new T.HemisphereLight(0xfffaff,0xb6c4df,.8);scene.add(hemi);
  let sun=new T.DirectionalLight(0xfff8ef,1.89);sun.position.set(-5.4,11,-4.71);
  sun.castShadow=true;scene.add(sun,sun.target);
  const shadow=sun.shadow;const shadowSize=matchMedia("(pointer:coarse)").matches?1024:2048;shadow.mapSize.set(shadowSize,shadowSize);shadow.bias=-.00027;shadow.normalBias=.015;shadow.radius=9;shadow.blurSamples=10;
  Object.assign(shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:48});shadow.camera.updateProjectionMatrix();
  const rim=new T.DirectionalLight(0xd3e0fa,.69);rim.position.set(6,5,4);scene.add(rim);
  const ground=mesh(scene,new T.PlaneGeometry(800,800),new T.ShadowMaterial({opacity:.24}),0,0,0);
  ground.rotation.x=-half;ground.castShadow=false;ground.receiveShadow=true;
  const ray=new T.Raycaster(),floor=new T.Plane(vec(0,1,0),0);
  let world=group(scene),parts={},pins={},wires={},spots={},width=1,height=1;
  let target=vec(0,.68,0),yaw=.23,pitch=.86,zoom=1,dist=32,center=[0,0],pending=false;
  let nature,walking=false,eye=vec(),angle=0,tilt=-.46,hour=10.5,windOn=true,last=0,animateAt=0,walkDist=0;
  let movement=new Set(),flowOn=false,flowModel,flowResult,flowDt=0;
  const markers=currentMarkers(scene);
  function updateFlow(){markers.rebuild(flowModel,flowResult,wires,pins)}
  function showInstant(res,ref,paused){
    flowResult=res;markers.sample(res,ref,paused);
    for(const [id,p] of Object.entries(parts))p.userData.refreshValue?.(res.data[id]);
    if(!flowOn||!windOn)render()
  }
  function setFlow(on){flowOn=on;render()}
  function paint(){
    markers.draw(flowDt,flowOn,width,height,renderer.getPixelRatio());flowDt=0;
    renderer.render(scene,camera)
  }
  function setHour(t){hour=t;nature.timeOfDay(t)}
  function setWind(v){windOn=v;nature.wind(v?1:0);render()}
  function walk(on){
    walking=on;movement.clear();
    if(on){
      const [w,d]=nature.bounds;
      eye.set(0,7.3,d+(width<height?16:9.6));angle=0;tilt=width<height?-.30:-.309;
    }else{camera.fov=26;camera.clearViewOffset()}
    render()
  }
  function look(dx,dy){
    angle-=dx*.0046;tilt=Math.min(1.34,Math.max(-1.5,tilt-dy*.0046));render()
  }
  function tick(t){
    requestAnimationFrame(tick);
    const dt=Math.max(0,Math.min(.075,(t-last)/1000));last=t;
    if(document.hidden||canvas.clientWidth<1)return;
    const active=walking&&movement.size;
    if(active){
      const ax=+movement.has('d')-movement.has('a'),az=+movement.has('s')-movement.has('w');
      let step=dt*12.2/Math.max(1,Math.hypot(ax,az));
      const [w,d]=nature.bounds,sw=w+1.4,sd=d+1.4;
      const limit=Math.max(31,sw+15,sd+17);
      let nx=T.MathUtils.clamp(eye.x+(ax*Math.cos(angle)+az*Math.sin(angle))*step,-limit,limit);
      let nz=T.MathUtils.clamp(eye.z+(-ax*Math.sin(angle)+az*Math.cos(angle))*step,-limit,limit);
      if(Math.abs(nx)>=sw||Math.abs(eye.z)>=sd)eye.x=nx;
      if(Math.abs(nz)>=sd||Math.abs(eye.x)>=sw)eye.z=nz;
      walkDist+=dt*8;eye.y=7.3+Math.sin(walkDist)*.075;
      angle+=(+movement.has('left')-movement.has('right'))*dt*1.77;
      tilt=T.MathUtils.clamp(tilt+(+movement.has('up')-movement.has('down'))*dt*1.4,-1.5,1.34)
    }
    const animating=flowOn&&markers.count;
    flowDt=Math.min(.09,flowDt+dt);
    if(active||(animating||windOn)&&t-animateAt>=(animating?20:walking?28:59)){
      nature.update(t/1000);animateAt=t;
      if(!pending){if(walking)updateCam();paint()}
    }
  }
  function resizeTable(){
    const a=new T.Box3().setFromObject(world,true);
    if(a.isEmpty()){nature.size(9,5.48);return}
    nature.size(Math.max(-a.min.x,a.max.x)+.16,Math.max(-a.min.z,a.max.z)+.16)
  }
  function thumbnails(){
    renderer.setPixelRatio(1);renderer.setSize(236,156,false);renderer.shadowMap.enabled=false;ground.visible=false;
    const icons={};
    for(let [type,meta] of Object.entries(kinds)){
      let obj;
      if(type==='wire'){
        obj=group(scene);cord(obj,[vec(-1.6,.6,.81),vec(-1.21,.55,-.56),vec(-.06,.48,-.86),vec(.62,.42,.6),vec(1.7,.45,.32)],'red')
      }else obj=partObject(scene,makePart(type,'0',0,0),null);
      let h=({key:2.9,node:1.55,bulb:4.22,cap:3.26,source:3.57,rheo:3.42,coil:3.63,res:2.95,wire:2.64})[type]||3.33;
      let cam=new T.OrthographicCamera(-h*.755,h*.755,h/2,-h/2,.01,100);
      let aim=vec(0,({bulb:1.64,cap:1.04,node:.39,source:.84,coil:1.0})[type]||.6,0);
      cam.position.copy(aim).add(vec(4.5,type==='bulb'?6.4:9,12));cam.lookAt(aim);
      obj.traverse(o=>{if(o.material===contactMat)o.visible=false});
      renderer.render(scene,cam);icons[type]=canvas.toDataURL();freeObject(obj)
    }
    renderer.shadowMap.enabled=true;ground.visible=false;
    nature=outdoors(scene,camera,sun,hemi,rim,renderer,render);
    renderer.shadowMap.autoUpdate=false;
    setHour(hour);requestAnimationFrame(tick);return icons
  }
  // A lead pointing back through its own component must exit around the
  // side of the base. Manual waypoints always take precedence.
  function terminalExit(pin,p,goal,side){
    const [id,index]=pin.split(':'),part=parts[id],meta=kinds[part.userData.kind];
    if(!meta?.span)return [];
    const outward=vec(+index?1:-1,0,0).applyQuaternion(part.quaternion);
    const delta=goal.clone().sub(p).setY(0);
    if(delta.dot(outward)>-.4*delta.length()||delta.length()<.45)return [];
    const tangent=vec(-outward.z,0,outward.x);
    if(tangent.dot(side)<0)tangent.negate();
    const reach=meta.depth/2+.64,offset=p.clone().sub(part.position).dot(tangent);
    const near=p.clone().addScaledVector(outward,.26).addScaledVector(tangent,.65);
    const corner=p.clone().addScaledVector(outward,.08).addScaledVector(tangent,Math.max(1.05,reach-offset)).setY(.53);
    const exit=part.position.clone().addScaledVector(tangent,reach+.17).setY(.29);
    return [near,corner,exit]
  }
  function newWire(w){
    let a=pins[w.a],b=pins[w.b];if(!a||!b)return;
    const obj=group(world);obj.userData.id=w.id;wires[w.id]=obj;
    let pts;
    if(w.via)pts=w.via.map(([x,z,y])=>vec(x,y,z));
    else{
      const d=b.clone().sub(a),len=d.length(),mid=a.clone().lerp(b,.5);
      const side=vec(-d.z,0,d.x).normalize();
      if(side.dot(mid)<0)side.negate();
      if(w.a.split(':')[0]===w.b.split(':')[0]){
        pts=[.03,.5,.97].map((t,i)=>a.clone().lerp(b,t).addScaledVector(side,i===1?2.45:1.43).setY(i===1?.26:.75))
      }else{
        const left=terminalExit(w.a,a,b,side),right=terminalExit(w.b,b,a,side);
        const start=left.at(-1)||a,end=right.at(-1)||b;
        const bend=left.length||right.length?Math.min(.62,start.distanceTo(end)*.13):Math.min(1.7,.32+len*.14);
        let lift=len<2?1.32:Math.max(.22,1.14-len*.167);
        // Keep the cable above intervening bodies.
        for(let [id,o] of Object.entries(parts)){
          if(id===w.a.split(':')[0]||id===w.b.split(':')[0])continue;
          if(new T.Line3(start,end).closestPointToPoint(o.position,true,vec()).distanceTo(o.position)<1.9)lift=Math.max(lift,4.2);
        }
        pts=[.22,.5,.78].map((t,i)=>start.clone().lerp(end,t).addScaledVector(side,bend*(i===1?1:.7)).setY(i===1?lift:lift*.58+.43));
        if(left.length||right.length)pts=[...left,...pts,...right.reverse()]
      }
    }
    obj.userData.curve=cord(obj,[a,...pts,b],w.color).geometry.parameters.path
  }
  function updatePins(){
    world.updateMatrixWorld(true);pins={};
    for(let [id,p] of Object.entries(parts))p.userData.pins.forEach((s,i)=>pins[id+':'+i]=s.localToWorld(vec(0,.372,0)))
  }
  function build(m,result){
    freeObject(world);world=group(scene);parts={};wires={};
    for(let c of m.parts){
      parts[c.id]=partObject(world,c,result?.data[c.id],result?.dynamic);
      parts[c.id].userData.kind=c.type
    }
    updatePins();m.wires.forEach(newWire);flowModel=m;flowResult=result;updateFlow();resizeTable();setHour(hour);render()
  }
  function curveWire(w,p){
    if(!wires[w.id])return;
    if(p)w.via=[[p.x,p.z,.24]];
    else delete w.via;
    freeObject(wires[w.id]);newWire(w);updateFlow();resizeTable();render()
  }
  function move(m,c){
    parts[c.id].position.set(c.x,0,c.z);updatePins();
    for(let w of m.wires)if(w.a.startsWith(c.id+':')||w.b.startsWith(c.id+':')){
      delete w.via;freeObject(wires[w.id]);newWire(w)
    }
    updateFlow();resizeTable();render()
  }
  let revealOffset=[0,0];
  function reveal(id,left,top){
    revealOffset=[0,0];
    if(id&&parts[id]){
      updateCam();
      const p=project(parts[id].position.clone().setY(.85));
      const portrait=left<25;
      const x=portrait?width*.5:left*.58,y=portrait?top*.75:height*.52;
      if(portrait||p.x>left-115||p.y<80||p.y>height-95)revealOffset=[x-p.x,y-p.y]
    }
    render()
  }
  function updateCam(){
    if(walking){
      camera.clearViewOffset();camera.fov=width<height?76:62;camera.aspect=width/height;
      camera.position.copy(eye);camera.rotation.order='YXZ';camera.rotation.set(tilt,angle,0,'YXZ');
      camera.updateProjectionMatrix();camera.updateMatrixWorld();return
    }
    const dir=vec(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
    camera.position.copy(target).addScaledVector(dir,dist/zoom);camera.up.set(0,1,0);camera.lookAt(target);
    camera.aspect=width/height;camera.setViewOffset(width,height,-center[0]-revealOffset[0],-center[1]-revealOffset[1],width,height);
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
  }
  function project(p){
    let v=p.clone().project(camera);return {x:(1+v.x)*width/2,y:(1-v.y)*height/2,visible:v.z<1&&v.z>-1}
  }
  function render(){
    if(pending)return;pending=true;
    requestAnimationFrame(()=>{pending=false;updateCam();paint();
      if(walking)return;
      spots=Object.fromEntries(Object.entries(pins).map(([id,p])=>[id,project(p)]));
      onFrame({project,parts,wires,spots,zoom,yaw,pitch,width,height,scale:height/(dist/zoom*.462)})})
  }
  function fit(reset=true){
    revealOffset=[0,0];
    if(reset){zoom=1;yaw=.255;pitch=.90}
    let mobile=width<=690 || height<500,compact=width<870;
    const side=mobile?16:compact?38:64,top=mobile?78:height<720?119:134,bottom=mobile?79:height<720?115:133;
    center=[mobile?0:8,(top-bottom)/2];
    let bb=new T.Box3().setFromObject(world,true);
    if(bb.isEmpty())bb.set(vec(-7,0,-4),vec(7,3,4));
    target=bb.getCenter(vec());target.y=.76;
    let maxW=Math.max(150,width-2*side),maxH=Math.max(120,height-top-bottom);
    dist=32;updateCam();
    let ex=Infinity,ey=Infinity,X=-Infinity,Y=-Infinity;
    function include(p){
      let a=project(p);ex=Math.min(ex,a.x);X=Math.max(X,a.x);ey=Math.min(ey,a.y);Y=Math.max(Y,a.y)
    }
    world.traverse(o=>{
      if(!o.isMesh||o.material===contactMat)return;
      if(o.geometry.type==='TubeGeometry'){
        const attr=o.geometry.attributes.position;
        for(let i=0;i<attr.count;i+=5)include(vec().fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld));
        return
      }
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
      const bounds=o.geometry.boundingBox;
      for(let x of [bounds.min.x,bounds.max.x])for(let y of [bounds.min.y,bounds.max.y])for(let z of [bounds.min.z,bounds.max.z])include(vec(x,y,z).applyMatrix4(o.matrixWorld))
    });
    let ratio=Math.max((X-ex)/maxW,(Y-ey)/maxH,17/32,height/32/Math.min(maxW/(mobile?7:10),maxH/6.55)/.462);
    if(Object.keys(parts).length===0)ratio=Math.max(1,ratio);
    dist=Math.min(460,32*ratio*1.01);
    if(isFinite(ex)){
      center[0]-=((ex+X)/2-width/2-center[0])*32/dist;
      center[1]-=((ey+Y)/2-height/2-center[1])*32/dist
    }
    render()
  }
  function resize(){
    width=canvas.clientWidth;height=canvas.clientHeight;if(!width||!height)return;
    renderer.setPixelRatio(Math.min(2,Math.max(1,window.devicePixelRatio||1),Math.max(1,Math.sqrt(2950000/(width*height)))));renderer.setSize(width,height,false);if(walking)render();else fit()
  }
  function pointRay(x,y){
    ray.setFromCamera(new T.Vector2(x/width*2-1,1-y/height*2),camera)
  }
  function groundAt(x,y){pointRay(x,y);return ray.ray.intersectPlane(floor,vec())||target.clone()}
  function hit(x,y,touch=false,noPin=false){
    let d=touch?25:16,id;
    if(!noPin)for(let [k,p] of Object.entries(spots)){
      if(!p.visible)continue;
      let l=Math.hypot(p.x-x,p.y-y);if(l<d){d=l;id=k}
    }
    if(id)return {pin:id,id:id.split(':')[0]};
    for(let [dx,dy] of [[0,0],[4,0],[0,4],[-4,0],[0,-4],...(touch?[[9,0],[-9,0],[0,9],[0,-9]]:[])]){
      pointRay(x+dx,y+dy);
      let h=ray.intersectObjects(world.children,true).find(o=>o.object.material!==contactMat&&!o.object.isSprite);
      if(h){
        let t=h.object;while(t.parent!==world)t=t.parent;
        return {id:t.userData.id}
      }
    }return {}
  }
  function orbit(dx,dy){yaw-=dx*.007;pitch=Math.max(.22,Math.min(1.565,pitch+dy*.006));render()}
  function pan(dx,dy){
    let d=groundAt(width/2,height/2).sub(groundAt(width/2+dx,height/2+dy));
    target.add(d);updateCam();render()
  }
  function magnify(r){zoom=Math.min(6,Math.max(.23,zoom*r));updateCam();render()}
  return {thumbnails,build,resize,move,reveal,setFlow,showInstant,get flowing(){return flowOn&&markers.count>0},curveWire,setHour,setWind,walk,look,movement,get walking(){return walking},get eye(){return eye},hit,groundAt,render,fit,orbit,pan,magnify,
    get spots(){return spots}, get target(){return target},get zoom(){return zoom},get yaw(){return yaw},
    get canvas(){return canvas}}
}
