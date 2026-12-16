'use strict';
// Field coordinates are in metres. The body axis of each animal points along +X.
const species=[
 {id:'deer',name:'Олень',color:'#b77941',pace:1.04,sprint:8.7,ear:1.05,space:4.7,height:1.32,
  habit:'Пасётся в стаде. Услышав шум, поднимает голову, затем увлекает за собой остальных.'},
 {id:'roe',name:'Косуля',color:'#de9856',pace:1.22,sprint:9.6,ear:1.22,space:5,height:.91,
  habit:'Держится парами. Отскакивает от шума длинными прыжками и меняет направление.'},
 {id:'wolf',name:'Волк',color:'#959ba2',pace:1.85,sprint:7.3,ear:1.12,space:4.2,height:.83,
  habit:'Патрулирует поле стаей. Смотрит на источник звука и уходит по дуге с сородичами.'},
 {id:'bear',name:'Медведь',color:'#815037',pace:.78,sprint:5.7,ear:.9,space:3.6,height:1.35,
  habit:'Ходит в одиночку, ищет корм. Сначала прислушивается, затем тяжело бежит к опушке.'},
 {id:'fox',name:'Лиса',color:'#e96829',pace:1.4,sprint:7.6,ear:1.2,space:3.7,height:.57,
  habit:'Крадётся и делает короткие броски. При шуме отскакивает в сторону, потом прячется в траве.'},
 {id:'hare',name:'Заяц',color:'#b7a08a',pace:1.32,sprint:8.3,ear:1,space:3.1,height:.40,
  habit:'Передвигается прыжками. Сначала замирает, затем убегает зигзагами.'}
];
function fieldSeed(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const fieldAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
function wildlifeModel(index){
  const deer=index===0,roe=index===1,ungulate=deer||roe,bear=index===3,fox=index===4,hare=index===5,wolf=index===2;
  const [coat,light,back,sock]=[
    [0x99572f,0xe8c39a,0x563323,0x483126],[0xc07b40,0xffe6bc,0x73432a,0x6a4834],
    [0x908679,0xf5ebd7,0x3e4146,0xc0ad8e],[0x57321e,0x996c49,0x321f18,0x281b15],
    [0xce561b,0xffedd7,0x833119,0x392724],[0x9c8064,0xece2d2,0x53412e,0x705846]
  ][index];
  const bones=[],pos=[],norm=[],col=[],joint=[],weight=[],indices=[];
  function bone(parent,x=0,y=0,z=0){
    const b=new T.Bone();b.position.set(x,y,z);b.userData.key=bones.length;bones.push(b);if(parent)parent.add(b);return b
  }
  const main=bone(),tint=new T.Color(),paint=new T.Color(),rand=fieldSeed(381+index);
  function piece(b,g,color,xyz,scale,rotation){
    b.updateWorldMatrix(true,false);
    const m=new T.Matrix4().compose(vec(...xyz),rotation||new T.Quaternion(),vec(...scale)).premultiply(b.matrixWorld);
    const nrm=new T.Matrix3().getNormalMatrix(m),a=g.attributes,p=vec(),n=vec(),base=pos.length/3;
    for(let i=0;i<a.position.count;i++){
      p.fromBufferAttribute(a.position,i);n.fromBufferAttribute(a.normal,i);
      if(typeof color==='number')tint.setHex(color);
      else {
        const [c,d,lo,hi]=color;
        tint.setHex(c).lerp(paint.setHex(d),T.MathUtils.smoothstep(n.y,lo,hi))
      }
      tint.multiplyScalar(.94+rand()*.12);p.applyMatrix4(m);n.applyNormalMatrix(nrm);
      pos.push(p.x,p.y,p.z);norm.push(n.x,n.y,n.z);col.push(tint.r,tint.g,tint.b);
      joint.push(b.userData.key,0,0,0);weight.push(1,0,0,0)
    }
    const idx=g.index;
    for(let j=0;j<(idx?idx.count:a.position.count);j++)indices.push(base+(idx?idx.getX(j):j))
  }
  function oval(b,c,x,y,z,w,h,d,angle=0,fine=0){
    const shape=geo('animalEll'+fine,()=>new T.SphereGeometry(1,fine?18:10,fine?12:7));
    piece(b,shape,c,[x,y,z],[w,h,d],new T.Quaternion().setFromAxisAngle(vec(0,0,1),angle))
  }
  function span(b,c,a,h,r,s){
    const v=vec(...h).sub(vec(...a)),l=v.length();
    const shape=geo('wildStem'+s/r,()=>new T.CylinderGeometry(s/r,1,1,10));
    piece(b,shape,c,vec(...a).lerp(vec(...h),.5).toArray(),[r,l,r],new T.Quaternion().setFromUnitVectors(vec(0,1,0),v.normalize()))
  }
  // Loft the ribcage from cross sections with a continuous shoulder and flank.
  function body(rows){
    const v=[],ii=[],N=20;
    for(const [x,y,h,w] of rows){
      const base=v.length/3;
      for(let j=0;j<N;j++){
        const a=j*2*pi/N;v.push(x,y+h*Math.cos(a),w*Math.sin(a));
        const l=base+j,r=base+(j+1)%N;
        if(base)ii.push(l-N,r-N,l,r-N,r,l)
      }
    }
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ii);g.computeVertexNormals();
    piece(main,g,[coat,back,.18,.94],[0,0,0],[1,1,1])
  }
  const L=ungulate?.51:bear?.68:hare?.36:.57;
  const y=ungulate?.84:bear?.76:hare?.58:.79,h=ungulate?.235:bear?.38:hare?.34:.24,w=ungulate?.187:bear?.352:hare?.25:.19;
  body([[-L-.175,y+.05,.005,.008],[-L-.128,y+.01,h*.65,w*.73],[-L,y,h,w],[-L*.65,y,h*1.04,w],
    [-L*.27,y-.021,h*.96,w*.91],[.07,y-.028,h*1.1,w],[L*.56,y-.015,h*1.14,w*1.05],[L*.86,y+.016,h*1.15,w*1.04],[L+.075,y+.016,h*.89,w*.81],[L+.18,y+.044,.026,.01]]);
  oval(main,light,.04,y-h*.78,0,L*.67,h*.39,w*.72,0,1);
  if(bear)oval(main,back,.33,1.023,0,.485,.236,.297,.14,1);
  if(ungulate)oval(main,light,-L-.116,y+.01,0,.074,.154,.146);
  const neck=bone(main,L-.09,y+.034);
  const nx=ungulate?.31:bear?.335:hare?.174:.29,ny=ungulate?.50:bear?.12:hare?.39:.248;
  const nr=bear?.263:hare?.216:ungulate?.15:.193;
  const neckCoat=deer?0x663a23:coat;
  span(neck,neckCoat,[0,-.045,0],[nx,ny,0],nr*1.35,nr*.69);
  oval(neck,neckCoat,nx*.51,ny*.46,0,Math.hypot(nx,ny)*.65,nr*1.09,nr*1.04,Math.atan2(ny,nx),1);
  if(!bear)oval(neck,ungulate?neckCoat:light,nx*.68+.07,ny*.35-.065,0,nr*.79,nr*1.18,nr*.8,-.4);
  const head=bone(neck,nx,ny),r=bear?.243:hare?.206:ungulate?.134:.163;
  oval(head,[coat,back,.4,1],.035,.013,0,r*1.16,r,r*.87,0,1);
  const snout=hare?.21:bear?.369:ungulate?.308:.302;
  const muzzle=bear?0xbd9167:hare?light:coat;
  span(head,muzzle,[.06,0,0],[snout,-.068,0],r*.85,r*(fox?.3:.44));
  oval(head,bear?0xab7850:light,snout*.68,-.102,0,snout*.44,r*.36,r*.49,-.22);
  oval(head,0x191719,snout+.009,-.058,0,r*.29,r*.31,r*.4);
  const ears=[],eyes=[];
  for(const s of [-1,1]){
    const eye=bone(head,r*.75,.043,s*r*.81);
    eyes.push(eye);
    oval(eye,bear?back:light,-r*.10,.001,-s*r*.11,r*.365,r*.205,.024,-.12);
    oval(eye,0x1e1713,0,0,0,.029,.026,.019);
    oval(eye,0xffefe0,r*.04,.01,s*.016,.007,.007,.006);
    const e=bone(head,-.029,r*.71,s*r*.55);
    ears.push(e);
    if(bear){oval(e,back,0,.039,0,.066,.081,.065);oval(e,0x271c19,.052,.04,.018*s,.024,.051,.041)}
    else{
      const ht=hare?.45:ungulate?.172:.147;
      span(e,fox||hare?back:coat,[0,0,0],[-.046,ht,.045*s],hare?.077:.073,.011);
      oval(e,hare?0xbe8879:0xe9bca1,.021,ht*.37,.022*s,.023,ht*.42,.044,.27);
    }
    if(deer||roe){
      let tip=[-.04,.104,s*.056];
      const branches=deer?[[.012,.23,.123],[-.034,.362,.207],[-.115,.49,.263],[-.176,.603,.27],[-.14,.718,.251]]:[[-.06,.21,.091],[-.081,.29,.12],[-.085,.40,.119]];
      for(let i=0;i<branches.length;i++){
        const [a,b,c]=branches[i],next=[a,b,c*s];
        const radius=(deer?.025:.019)*(1-i/branches.length*.74);
        span(head,0xab8256,tip,next,radius,i+1===branches.length?.003:radius*.89);
        if(i>0)span(head,0xc39c6c,tip,[tip[0]+(i===2?-.08:.105),tip[1]+(deer?.155:.103),tip[2]-.028*s],radius*.77,.002);
        tip=next
      }
    }
  }
  const tail=bone(main,-L-.075,y+.081);
  if(ungulate||bear||hare)oval(tail,hare?light:coat,-.077,-.063,0,.07,.124,.058,-.35);
  else{
    const f=fox?.92:.735;
    span(tail,coat,[0,0,0],[-f*.54,-.061,0],.07,fox?.128:.103);
    oval(tail,coat,-f*.56,-.058,0,f*.35,fox?.139:.11,.112,0,1);
    span(tail,fox?light:back,[-f*.766,-.057,0],[-f,-.04,0],fox?.11:.079,.014)
  }
  const legs=[];
  for(let front of [true,false])for(let s of [-1,1]){
    const long=ungulate||wolf||fox,bulky=bear||hare;
    const px=front?L-.04:-L+.036;
    const top=bone(main,px,y,s*w*.68),hip=front?-.038:.082;
    const thick=bear?.162:hare&&!front?.157:.085;
    const bend=(front?-.02:hare?-.095:-.101);
    const upper=y*.46,mid=y*.25,end=y-upper-mid;
    oval(top,coat,hip*.34,-.099,0,thick*(front?1.24:1.71),bulky?.31:.24,thick*1.08,front?-.12:.24,1);
    span(top,coat,[0,-.1,0],[hip,-upper,0],thick,.64*thick);
    const knee=bone(top,hip,-upper,0);
    span(knee,coat,[0,.022,0],[bend-hip,-mid,0],.677*thick,.47*thick);
    const foot=bone(knee,bend-hip,-mid,0);
    const paw=ungulate?.031:bear?.081:.051;
    const toe=front?.027:.06;
    span(foot,ungulate?coat:sock,[0,.02,0],[toe,-end+paw,0],thick*.48,long?.027:.055);
    oval(foot,ungulate?0x302525:sock,toe+.018,-end+paw,0,paw*1.65,paw,paw*1.19);
    legs.push({top,knee,foot,front,s})
  }
  const shape=new T.BufferGeometry();
  for(let [key,arr,k] of [['position',pos,3],['normal',norm,3],['color',col,3],['skinWeight',weight,4]])shape.setAttribute(key,new T.Float32BufferAttribute(arr,k));
  shape.setAttribute('skinIndex',new T.Uint16BufferAttribute(joint,4));shape.setIndex(indices);shape.computeBoundingSphere();
  const fur=material(0xffffff,0,.91,{vertexColors:true});
  fur.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 furCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfurCoord=position;');
    shader.fragmentShader='varying vec3 furCoord;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 grain=floor(furCoord*vec3(203.,477.,307.));
      float shade=fract(sin(dot(mod(grain,193.),vec3(12.71,45.55,3.8)))*24698.35);
      float rim=1.-abs(dot(normalize(vViewPosition),normal));
      outgoingLight*=.79+.31*shade+.29*rim*rim;
      #include <opaque_fragment>`)
  };
  const figure=new T.SkinnedMesh(shape,fur);figure.add(main);figure.bind(new T.Skeleton(bones));
  figure.frustumCulled=false;figure.castShadow=false;figure.receiveShadow=false;
  // Each vertex in this rig has a single bone. Floor contact can therefore be
  // evaluated with just the vertical row of each bone's skinning transform.
  const transforms=bones.map(()=>new T.Matrix4()),skin=bones.map(()=>new T.Matrix4());
  function groundFigure(){
    figure.position.y=0;figure.updateMatrix();
    for(let i=0;i<bones.length;i++){
      const b=bones[i];b.updateMatrix();
      const p=b===main?figure.matrix:transforms[b.parent.userData.key];
      transforms[i].multiplyMatrices(p,b.matrix);
      skin[i].multiplyMatrices(transforms[i],figure.skeleton.boneInverses[i])
    }
    const p=shape.attributes.position.array,j=shape.attributes.skinIndex.array;
    let low=Infinity;
    for(let i=0,v=0;i<p.length;i+=3,v+=4){
      const m=skin[j[v]].elements;
      low=Math.min(low,p[i]*m[1]+p[i+1]*m[5]+p[i+2]*m[9]+m[13])
    }
    figure.position.y=-low+.004
  }
  let resting=null;
  function fallPose(a){
    const f=a.fall,p=f.age/f.duration;
    if(resting?.f!==f){
      const initial=bones.map(b=>b.quaternion.clone());
      const jump=main.position.y;
      for(const b of bones)b.rotation.set(0,0,0);
      neck.rotation.z=ungulate?-1.03:hare?-.66:-.45;
      head.rotation.z=ungulate?-.34:.07;
      head.rotation.y=f.side*(deer?.63:.22);
      ears.forEach((b,i)=>{b.rotation.x=(i?1:-1)*.34;b.rotation.z=.92});
      tail.rotation.z=fox?.18:.37;tail.rotation.y=f.side*.095;
      for(const {top,knee,foot,front,s} of legs){
        const adj=s*f.side;
        top.rotation.z=(front?.77:-.31)+adj*.21;
        knee.rotation.z=(front?-1.38:1.04)+adj*.12;
        foot.rotation.z=(front?.31:-.93)+adj*.13;
        top.rotation.x=adj*.045
      }
      const target=bones.map(b=>b.quaternion.clone());
      resting={f,initial,target,jump,finished:false}
    }
    if(resting.finished)return;
    const blend=T.MathUtils.smoothstep;
    const {initial,target,jump}=resting;
    const tuck=blend(p,0,.62),settle=blend(p,.18,.94);
    const roll=blend(p,.12,.87)+.026*Math.sin(blend(p,.75,1)*pi);
    for(let i=0;i<bones.length;i++){
      const b=bones[i];
      b.quaternion.slerpQuaternions(initial[i],target[i],b===head||b===neck||b===tail?settle:tuck)
    }
    for(const eye of eyes)eye.scale.y=1-.91*blend(p,.19,.62);
    main.position.y=0;
    figure.scale.setScalar(a.k);
    figure.rotation.x=f.side*half*roll;
    figure.position.z=-f.side*a.k*y*Math.sin(half*roll)*.79;
    groundFigure();
    figure.position.y*=blend(p,0,.18);
    figure.position.y+=Math.max(0,jump)*a.k*(1-tuck);
    resting.finished=p>=1
  }
  function pose(a,t){
    if(a.fall){fallPose(a);return}
    if(resting){
      resting=null;figure.rotation.x=0;figure.position.set(0,0,0);
      for(const eye of eyes)eye.scale.y=1;
      for(const b of bones)b.rotation.set(0,0,0)
    }
    figure.scale.y=a.k*(fox&&a.rest>0&&a.heard?.77:1);
    const step=a.phase,gait=Math.min(1,a.v/(a.spec.pace*1.4)),run=Math.min(1,a.v/a.spec.sprint);
    const bound=hare||roe&&run>.3;
    main.position.y=.006*Math.cos(t*2.7)+gait*(bound?.17*Math.max(0,Math.sin(step)):.044*Math.abs(Math.sin(step*2)));
    main.rotation.z=.013*Math.sin(t*2.3)+run*Math.sin(step)*.044;
    neck.rotation.z=a.lower*(ungulate?-1.60:bear?-.64:-.78)+run*(ungulate?-.68:-.24)+.041*Math.sin(step)*gait;
    head.rotation.z=-(ungulate?.23:.072)-neck.rotation.z*.48;
    head.rotation.y=(.09+.36*(a.alert?1:0))*Math.sin(1.69*t+a.seed);
    for(let i=0;i<2;i++){
      const e=ears[i];e.rotation.x=(i?1:-1)*((ungulate?.86:.33)+.093*Math.sin(5*t+i));
      e.rotation.z=(hare?.19:0)+run*(hare?1.03:.31)+.17*Math.sin(4*t+i*.81)
    }
    tail.rotation.z=(fox?.45:.74)-run*.48+.09*Math.sin(step);
    tail.rotation.y=.17*Math.sin(t*4.3);
    for(const {top,knee,foot,front,s} of legs){
      const phase=step+(front?0:pi)+(s===1?(bound?.3:pi-run*2.09):0);
      const reach=Math.sin(phase)*gait*(bear?.34:.46+run*.39),lift=gait*Math.max(0,Math.cos(phase));
      top.rotation.z=reach;
      knee.rotation.z=-reach*.45+(front?-1:1)*lift*(.45+run*.62);
      foot.rotation.z=-reach*.56-knee.rotation.z*.62
    }
  }
  return {figure,pose}
}

// Small deterministic steering simulation, independent of rendering and audio.
function animalSimulation(){
  const rand=fieldSeed(521123),all=[];
  const starting=[
    [0,-.8,-7.2,.22],[0,-3.9,-9.6,2.77],[0,-6.5,-11.2,.61],[0,22,-31,1.3],
    [1,6.6,-7.9,2.98],[1,8.6,-10,2.24],[1,-28,18,-1],
    [2,-13,4.7,.3],[2,-16,6.4,.2],[2,-15,2.3,.23],
    [3,14,9.3,-1.7],[3,36,-20,.4],
    [4,3.8,-4.1,2.91],[4,-9,12,.37],[4,24,-15,.4],
    [5,-1.65,-2.16,-.19],[5,4.57,3.45,.64],[5,-10.7,-9,.82],[5,-21.6,23,1.36]
  ];
  for(const [kind,x,z,yaw] of starting){
    all.push({kind,spec:species[kind],x,z,yaw,goal:yaw,v:0,phase:rand()*6.28,seed:rand()*20,lower:0,
      chasing:false,cooldown:0,windup:0,alert:0,flight:0,rest:kind===2?0:rand()*3+1.4,next:2+rand()*3,life:'roaming',fall:null,panic:0,heard:null})
  }
  // A downed animal remains at its last position until it is collected.
  // Elapsed time, rather than a frame count, controls the fall.
  const initial=all.map(a=>({...a}));
  function reset(){
    all.forEach((a,i)=>Object.assign(a,initial[i]))
  }
  function down(a){
    if(!a||a.life!=='roaming')return false;
    const duration=[.91,.73,.68,1.04,.63,.48][a.kind];
    a.fall={age:0,duration,side:Math.sin(a.seed)>0?1:-1,startX:a.x,startZ:a.z,
      shift:Math.min(a.v*.14,a.spec.height*.72)};
    a.life='falling';a.flight=a.alert=a.v=a.rest=0;
    return true
  }
  function collect(a,player){
    if(!a||a.life!=='down'||Math.hypot(player.x-a.x,player.z-a.z)>2.8)return false;
    a.life='collected';return true
  }
  function startle(a,x,z,type,strength){
    const alarm=type==='shot'||type==='horn',first=!a.flight;
    if(!first&&!alarm&&a.heard==='shot'&&a.flight>1)return;
    const k=a.kind;
    a.away=Math.atan2(a.z-z,a.x-x);a.heard=type;
    if(first||alarm){
      a.alert=[.36,.1,.49,.8,.16,.51][k]*(alarm?.54:1);
      a.side=rand()>.5?1:-1;a.panic=0
    }
    a.flight=Math.max(a.flight,(alarm?2.45:1.55)+strength*1.12+rand()*.45);
    a.rest=0;a.next=0
  }
  function sound(x,z,type,radius){
    const heard=new Set();
    for(const a of all){
      if(a.life!=='roaming')continue;
      const d=Math.hypot(a.x-x,a.z-z),r=radius*a.spec.ear;
      if(d<r){startle(a,x,z,type,1-d/r);heard.add(a)}
    }
    for(const a of heard)if(a.kind===0||a.kind===2){
      for(const b of all)if(b.life==='roaming'&&a.kind===b.kind&&!heard.has(b)&&Math.hypot(b.x-a.x,b.z-a.z)<10)
        startle(b,x,z,type,.13)
    }
    return heard.size
  }
  const dec=(v,d)=>Math.max(0,v-d);
  function step(dt,observer,obstacles){
    for(const a of all){
      const k=a.kind,s=a.spec;
      if(a.life!=='roaming'){
        if(a.life==='falling'){
          const f=a.fall;
          f.age=Math.min(f.duration,f.age+dt);
          const slip=f.shift*(1-(1-f.age/f.duration)**4);
          const x=f.startX+slip*Math.cos(a.yaw),z=f.startZ+slip*Math.sin(a.yaw);
          if(!obstacles.some(b=>Math.hypot(x-b.x,z-b.z)<b.r+a.spec.height*.38)){a.x=x;a.z=z}
          if(f.age===f.duration)a.life='down'
        }
        continue
      }
      a.next-=dt;a.rest=dec(a.rest,dt);
      const near=Math.hypot(a.x-observer.x,a.z-observer.z);
      if(!a.chasing&&!a.infected&&near<s.space*(observer.speed>3?1.5:1)&&a.flight<.28)startle(a,observer.x,observer.z,'steps',.6);
      let speed=s.pace,goal=a.goal;
      if(a.chasing){
        a.rest=a.alert=a.flight=0;
        goal=Math.atan2(observer.z-a.z,observer.x-a.x);
        speed=Math.min(s.sprint,Math.max(0,(near-1.42)*2.1))
      }else if(a.flight>0){
        if(a.alert>0){
          a.alert=dec(a.alert,dt);speed=0;
          goal=k===2||k===3?a.away+Math.PI:a.yaw
        }else{
          a.flight=dec(a.flight,dt);a.panic+=dt;
          const p=a.panic;
          goal=a.away+[
            .105*Math.sin(p*3),.52*Math.sin(5.5*p+a.seed),a.side*.92*Math.exp(-p*.58),
            a.side*.23,a.side*(p<.52?1:.16)+.34*Math.sin(4*p),a.side*.77*Math.sign(Math.cos(p*7))
          ][k];
          if(k===3&&a.heard!=='steps'){
            const out=Math.atan2(a.z,a.x);goal+=fieldAngle(out-goal)*.29
          }
          speed=s.sprint*(.85+.15*Math.sin(a.seed+p*7));
          if(!a.flight){a.rest=k===4?4.1:1+rand()*1.7;a.next=a.rest+.3}
        }
      }else{
        if(a.next<=0){
          a.goal+=rand()*2.46-1.23;
          a.rest=rand()<(k===2?.13:.57)?rand()*3+1:0;
          a.next=a.rest+1.3+rand()*3.32;
          if(k===4&&rand()<.48){a.next=1.82;a.rest=.33}
          goal=a.goal
        }
        if(a.rest>0)speed=0;
        else if(k===4)speed*=a.next<.62?2.62:.61;
        else if(k===5)speed*=.55+.53*Math.cos(a.phase);
        if(k===0||k===1||k===2){
          const leader=all.find(b=>b.kind===k&&b.life==='roaming'),d=Math.hypot(leader.x-a.x,leader.z-a.z);
          if(d>(k===2?3.9:5.7)&&d<27){
            goal=Math.atan2(leader.z-a.z,leader.x-a.x);
            speed=Math.max(speed,s.pace*1.18)
          }else if(d>0&&d<5&&k===2)goal=leader.yaw+.11*Math.sin(a.phase)
        }
      }
      const radius=Math.hypot(a.x,a.z);
      if(!a.chasing&&radius>72&&Math.cos(goal)*a.x+Math.sin(goal)*a.z>0){
        a.goal=goal=Math.atan2(-a.z,-a.x)+Math.sin(a.seed)*.65;a.away=goal
      }
      let vx=Math.cos(goal),vz=Math.sin(goal);
      for(const b of all)if(a!==b&&b.life==='roaming'){
        const dx=a.x-b.x,dz=a.z-b.z,dd=Math.hypot(dx,dz),r=(s.height+b.spec.height)*.74;
        if(dd<r&&dd>.001){vx+=dx/dd*1.8;vz+=dz/dd*1.8;if(speed===0&&!a.alert)speed=.64}
      }
      for(const b of obstacles){
        const dx=a.x-b.x,dz=a.z-b.z,dd=Math.max(.001,Math.hypot(dx,dz));
        if(dd<b.r+s.height*.54+1.1){vx+=dx/dd*2.7;vz+=dz/dd*2.7;if(!a.alert)speed=Math.max(speed,1.55)}
      }
      const turn=dt*(k===3?2.5:k===5?13:a.flight?6.6:2.4);
      a.yaw+=Math.max(-turn,Math.min(turn,fieldAngle(Math.atan2(vz,vx)-a.yaw)));
      a.v+=(speed-a.v)*Math.min(1,dt*(k===3?2.15:6));
      a.x+=Math.cos(a.yaw)*a.v*dt;a.z+=Math.sin(a.yaw)*a.v*dt;
      for(const b of obstacles){
        const dx=a.x-b.x,dz=a.z-b.z,dd=Math.max(.001,Math.hypot(dx,dz)),margin=b.r+s.height*.43;
        if(dd<margin){a.x=b.x+dx/dd*margin;a.z=b.z+dz/dd*margin}
      }
      a.phase+=dt*(2.83+Math.min(19,5.6*a.v/s.height));
      a.lower+=((a.rest&&!a.flight&&k!==2?.51+.46*Math.cos(a.seed+a.rest*1.3):0)-a.lower)*Math.min(1,dt*3.1)
    }
  }
  return {all,step,sound,down,collect,reset}
}
