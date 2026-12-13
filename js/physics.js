'use strict';
// A net is the set of equipotential terminals joined by ideal wires.
function nets(model,contract=false){
  const roots=new Map();
  function find(x){
    if(!roots.has(x))roots.set(x,x);
    const y=roots.get(x);
    if(y===x)return x;
    const k=find(y); roots.set(x,k);return k
  }
  function join(a,b){roots.set(find(b),find(a))}
  for(const w of model.wires)join(w.a,w.b);
  for(const c of model.parts)if(c.type==='node'||(contract&&zero(c)))join(c.id+':0',c.id+':1');
  return model.parts.filter(c=>c.type!=='node').map(c=>({...c,a:find(c.id+':0'),b:find(c.id+':1')}));
}
// Inspect connections independently of the operating current. Zero current
// alone is not a wiring error (e.g. a balanced bridge or an open key).
function connectionIssues(model){
  const raw=nets(model),joined=nets(model,true),degree=new Map();
  for(const e of raw)for(const n of [e.a,e.b])degree.set(n,(degree.get(n)||0)+1);
  const items=[];
  for(const [i,e] of raw.entries()){
    const id=e.id;
    if(e.a===e.b){
      items.push({id,kind:'short',message:'Оба вывода соединены с одним узлом. '+(e.type==='source'&&!e.r?'Короткое замыкание источника.':'Напряжение равно 0 В.')})
    }else if(joined[i].a===joined[i].b&&(passive(e)||e.type==='source'||e.type==='volt')){
      items.push({id,kind:'bypass',message:'Есть обход через замкнутый ключ или амперметр. Напряжение равно 0 В.'})
    }else if(degree.get(e.a)===1||degree.get(e.b)===1){
      const pins=[e.a,e.b].flatMap((n,i)=>degree.get(n)===1?[i]:[]);
      items.push({id,kind:'open',pins,message:pins.length===2?'Оба вывода свободны.':'Цепь обрывается у вывода '+(pins[0]+1)+'.'})
    }
  }
  return items.sort((a,b)=>Number(a.kind==='open')-Number(b.kind==='open'))
}
const zero=c=>(c.type==='diode'&&c.conducting)||c.type==='amp'||(c.type==='key'&&c.closed);
const blocked=c=>(c.type==='diode'&&!c.conducting)||c.type==='volt'||c.type==='cap'||(c.type==='key'&&!c.closed);
const passive=c=>['res','rheo','bulb'].includes(c.type);
const nodesOf=edges=>Array.from(new Set(edges.flatMap(e=>[e.a,e.b])));
const other=(e,v)=>e.a===v?e.b:e.a;
const same=(e,f)=>e.a===f.a&&e.b===f.b||e.a===f.b&&e.b===f.a;
// Reduced row echelon form allows redundant ideal constraints. A free current
// (e.g. two parallel ideal ammeters) has no unique reading.
function linear(rows){
  const n=rows.length,pivots=new Map();let k=0;
  for(let j=0;j<n;j++){
    let p=k;
    for(let i=k+1;i<n;i++)if(Math.abs(rows[i][j])>Math.abs(rows[p][j]))p=i;
    if(Math.abs(rows[p][j])<1e-12)continue;
    [rows[p],rows[k]]=[rows[k],rows[p]];
    let q=rows[k][j];
    for(let i=j;i<=n;i++)rows[k][i]/=q;
    for(let i=0;i<n;i++)if(i!==k){
      const f=rows[i][j];if(f)for(let l=j;l<=n;l++)rows[i][l]-=f*rows[k][l];
    }
    pivots.set(j,k++);
  }
  if(rows.slice(k).some(row=>Math.abs(row[n])>1e-7))return null;
  let free=Array.from({length:n},(_,i)=>i).filter(i=>!pivots.has(i));
  return rows.map((_,j)=>!pivots.has(j)||free.some(t=>Math.abs(rows[pivots.get(j)][t])>1e-9)?NaN:rows[pivots.get(j)][n]);
}
function solveLinear(model){
  const edges=nets(model),sources=edges.filter(c=>c.type==='source'),nodes=nodesOf(edges);
  const groups=new Map(nodes.map(n=>[n,n]));
  for(let e of edges)if(!blocked(e)){
    let a=groups.get(e.a),b=groups.get(e.b);
    if(a!==b)for(let [n,g] of groups)if(g===b)groups.set(n,a);
  }
  const vars=nodes.filter(n=>groups.get(n)!==n),nv=vars.length;
  const branch=edges.filter(c=>zero(c)||c.type==='source'),N=nv+branch.length;
  const m=Array.from({length:N},()=>new Float64Array(N+1));
  function stamp(i,j,a){if(i>=0&&j>=0)m[i][j]+=a}
  for(let e of edges){
    const i=vars.indexOf(e.a),j=vars.indexOf(e.b);
    if(e.type==='fixedI'){
      stamp(i,N,-e.value);stamp(j,N,e.value);
    }else if(passive(e)){
      const g=1/e.value;
      stamp(i,i,g);stamp(j,j,g);stamp(i,j,-g);stamp(j,i,-g);
    }else if(!blocked(e)){
      const l=nv+branch.indexOf(e);
      stamp(i,l,1);stamp(j,l,-1);stamp(l,i,1);stamp(l,j,-1);
      if(e.type==='source'){m[l][l]=-e.r;m[l][N]=e.value}
    }
  }
  const sol=linear(m);
  if(!sol)return {error:'Короткое замыкание или несовместимые ЭДС идеальных источников. Проверьте соединения и внутренние сопротивления.',data:{}};
  const v=n=>vars.includes(n)?sol[vars.indexOf(n)]:0;
  let data={},power=0,ambiguous=false,current=0;
  for(const e of edges){
    let u=groups.get(e.a)===groups.get(e.b)?v(e.a)-v(e.b):NaN;
    let i=e.type==='fixedI'?e.value:blocked(e)?0:passive(e)?u/e.value:sol[nv+branch.indexOf(e)];
    if(Math.abs(i)<1e-10)i=0;
    if(Math.abs(u)<1e-10)u=0;
    if(!Number.isFinite(i))ambiguous=true;
    let p=blocked(e)||zero(e)?0:u*i;
    data[e.id]={u,i,p};
    if(passive(e))power+=p;
    if(e.type==='source')current-=i;
  }
  let one=sources.length===1?data[sources[0].id]:null;
  return {data,power,groups,v,current:one?Math.abs(one.i):NaN,u:one?Math.abs(one.u):NaN,
    resistance:one&&one.i!==0?Math.abs(one.u/one.i):one?Infinity:NaN,
    note:!sources.length?'Добавьте источник питания.':ambiguous?'Ток в параллельных идеальных проводниках не определён однозначно.':one&&one.i===0?'Цепь разомкнута. Установившийся ток равен нулю.':one&&one.u===0?'Короткое замыкание. Ток ограничен внутренним сопротивлением.':sources.length>1?'Несколько источников. Показания по каждой ветви доступны в таблице.':''};
}
// Eliminate internal nodes, preserving the terminals of every source.
// The star-mesh term is R_ij = R_i R_j sum(1/R_k).
function simplify(model){
  const coils=model.parts.filter(c=>c.type==='coil');
  if(coils.length){
    const lc=oscillator(model);
    if(lc?.stateAt)return reduceLC(model,lc);
    const reduced=simplify(coilDC(model));
    const text=coils.map(c=>tag(c.id)+(c.r?' заменяем сопротивлением обмотки '+fmt(c.r)+' Ом.':' заменяем идеальным проводом.')).join(' ');
    reduced.steps.unshift({title:'Установившийся ток',text:(lc?.reason?lc.reason+' ':'')+text,edges:nets(model)});
    return reduced
  }
  const ds=model.parts.filter(c=>c.type==='diode');
  const op=ds.length?solve(model):null;
  if(op?.error){
    const edges=nets(model);
    return {steps:[{title:'Проверьте цепь',text:op.error,edges}],edges,req:NaN}
  }
  const net=nets(ds.length?diodeState(model,op.live):model,true),sources=net.filter(c=>c.type==='source');
  let load=net.filter(passive);
  const ends=new Set(nodesOf(sources.length?sources:load.length?[load[0]]:[]));
  const steps=[],intro=[],unit=r=>fmt(r,5)+' Ом';
  let seq=0;
  const fresh=(a,b,value)=>({type:'res',a,b,value,id:'S'+(++seq)});
  const snapshot=()=>[...sources,...load];
  const step=(title,text)=>steps.push({title,text,edges:snapshot()});
  if(ds.length){
    const states=ds.map(d=>tag(d.id)+(!op.live.has(d.id)?' не проводит ток. Убираем ветвь.':
      !Number.isFinite(op.data[d.id].i)?' заменяем проводом. Ток в этой ветви не определён однозначно.':
      op.data[d.id].i>0?' проводит ток. Заменяем проводом.':' имеет нулевое напряжение. Заменяем проводом.'));
    step('Идеальные диоды',states.join(' ')+' Решение относится к заданной полярности источников.')
  }
  if(net.some(c=>c.type!=='diode'&&zero(c)))intro.push('Замкнутые ключи и идеальные амперметры заменены проводами.');
  if(net.some(c=>c.type!=='diode'&&blocked(c)))intro.push('Ветви с вольтметрами, конденсаторами и открытыми ключами не проводят постоянный ток.');
  if(!sources.length&&load.length)intro.push('Без источника расчёт ведётся между выводами '+tag(load[0].id)+'.');
  if(intro.length)step('Подготовка цепи',intro.join(' '));
  for(;;){
    let loop=load.find(e=>e.a===e.b);
    if(loop){
      load=load.filter(e=>e!==loop);step('Шунтирование','Оба вывода '+tag(loop.id)+' соединены с одним узлом. U = 0 В, ток через эту ветвь не идёт.');continue;
    }
    let pair=load.find(e=>load.some(x=>x!==e&&same(e,x)));
    if(pair){
      let set=load.filter(e=>same(e,pair)),eq=fresh(pair.a,pair.b,1/set.reduce((s,e)=>s+1/e.value,0));
      load=load.filter(e=>!set.includes(e)).concat(eq);
      step('Параллельное соединение',tag(eq.id)+' = ('+set.map(e=>'1/'+tag(e.id)).join(' + ')+')⁻¹ = ('+set.map(e=>'1/'+fmt(e.value)).join(' + ')+')⁻¹ ≈ '+unit(eq.value));continue;
    }
    const candidates=nodesOf(load).filter(n=>!ends.has(n)).map(n=>({n,legs:load.filter(e=>e.a===n||e.b===n)})).sort((a,b)=>a.legs.length-b.legs.length);
    if(!candidates.length)break;
    let {n,legs}=candidates[0];
    load=load.filter(e=>!legs.includes(e));
    if(legs.length===1)step('Ветвь без тока','У '+tag(legs[0].id)+' один свободный вывод. Убираем ветвь.');
    else if(legs.length===2){
      let [a,b]=legs,eq=fresh(other(a,n),other(b,n),a.value+b.value);load.push(eq);
      step('Последовательное соединение',tag(eq.id)+' = '+tag(a.id)+' + '+tag(b.id)+' = '+fmt(a.value)+' + '+fmt(b.value)+' ≈ '+unit(eq.value));
    }else{
      const g=legs.reduce((s,e)=>s+1/e.value,0),lines=[];
      for(let [i,a] of legs.entries())for(let b of legs.slice(i+1)){
        let eq=fresh(other(a,n),other(b,n),a.value*b.value*g);
        load.push(eq);lines.push(tag(eq.id)+' = '+tag(a.id)+' · '+tag(b.id)+' · G ≈ '+unit(eq.value));
      }
      step(legs.length===3?'Звезда → треугольник':'Исключение узла','G = '+legs.map(e=>'1/'+tag(e.id)).join(' + ')+' ≈ '+fmt(g)+' См. '+lines.join('. '));
    }
  }
  const multi=sources.length>1;
  let req=multi||!ends.size?NaN:ends.size===1?0:load.length?load[0].value:Infinity;
  let text=multi?'Сохранены клеммы всех источников. Единого сопротивления для всей многополюсной цепи нет.':!ends.size?'Добавьте источник или резистор.':req===Infinity?'Между выводами нет проводящего пути.':req===0?'Выводы соединены напрямую.':'Rэкв ≈ '+unit(req)+'.';
  if(sources.length===1&&Number.isFinite(req)&&req+sources[0].r>0){
    const s=sources[0];text+=' I = ℰ / (Rэкв + r) = '+fmt(s.value)+' / ('+fmt(req)+' + '+fmt(s.r)+') ≈ '+fmt(s.value/(req+s.r),5)+' А.';
  }
  step('Эквивалентная цепь',text);
  return {steps,req,edges:snapshot()};
}

// For a given operating point a forward ideal diode is a zero-voltage
// branch (I >= 0), while an inactive diode requires V_anode <= V_cathode.
function diodeState(model,live){
  return {...model,parts:model.parts.map(c=>c.type==='diode'?{...c,conducting:live.has(c.id)}:c)}
}
function forwardCycle(diodes,live,res){
  // Disconnected islands have arbitrary potential offsets. The inequalities
  // on the offsets must also hold for a string of several inactive diodes.
  const offsets=new Map([...res.groups.values()].map(g=>[g,0])),pred=new Map();
  let changed=null;
  for(let k=0;k<offsets.size;k++){
    changed=null;
    for(const d of diodes){
      if(live.has(d.id))continue;
      const a=res.groups.get(d.a),b=res.groups.get(d.b);
      const next=offsets.get(a)+res.v(d.a)-res.v(d.b);
      if(next>offsets.get(b)+1e-9){
        offsets.set(b,next);pred.set(b,{a,id:d.id});changed=b
      }
    }
    if(changed===null)return []
  }
  if(changed===null)return [];
  for(let k=0;k<offsets.size;k++)changed=pred.get(changed).a;
  let p=changed,cycle=[];
  do{const arc=pred.get(p);cycle.push(arc.id);p=arc.a}while(p!==changed);
  return cycle
}
function coilDC(model){
  return {...model,parts:model.parts.map(c=>c.type!=='coil'?c:
    {...c,type:c.r?'res':'amp',value:c.r,r:0})}
}
function solve(model){
  if(model.parts.some(c=>c.type==='coil'))model=coilDC(model);
  const diodes=nets(model).filter(c=>c.type==='diode'),seen=new Set();
  let live=new Set(),lastError;
  function attempt(){
    const key=[...live].sort().join('|');if(seen.has(key))return null;
    seen.add(key);
    const res=solveLinear(diodes.length?diodeState(model,live):model);
    if(res.error){lastError=res;return diodes.length?null:res}
    const reverse=diodes.filter(d=>live.has(d.id)&&res.data[d.id].i<0);
    if(reverse.length){
      for(const d of reverse)live.delete(d.id);
      return false
    }
    const cycle=forwardCycle(diodes,live,res);
    if(cycle.length){
      for(const id of cycle){
        const edge=diodes.find(d=>d.id===id);
        // Parallel diodes with identical orientation share zero forward
        // voltage. Do not assign their combined current to an arbitrary one.
        for(const d of diodes)if(d.a===edge.a&&d.b===edge.b)live.add(d.id)
      }
      return false
    }
    const {v,groups,...out}=res;
    out.live=live;
    out.wireI=wireCurrents(model,out.data);
    if(out.current===0&&diodes.length&&diodes.some(d=>res.data[d.id].u<0))out.note='Ток равен нулю. Проверьте полярность диода и замыкание цепи.';
    return out
  }
  for(let k=0;k<4*diodes.length+4;k++){
    const answer=attempt();if(answer)return answer;if(answer===null)break
  }
  // Alternate configurations for small degenerate networks.
  if(diodes.length<=9){
    for(let bits=0;bits<2**diodes.length;bits++){
      live=new Set(diodes.filter((d,i)=>bits&(1<<i)).map(d=>d.id));
      const answer=attempt();if(answer)return answer
    }
  }
  return lastError||{data:{},error:'Не удалось однозначно определить состояние диодов. Проверьте полярность и идеальные соединения.'}
}
// KCL on each net before the wires were contracted. A bridge has a unique
// signed flow. Currents around a loop of ideal wires are indeterminate.
function wireCurrents(model,data){
  const graph=new Map(),injection=new Map(),out={},order=new Map(),low=new Map();
  function add(a,b,w){
    if(!graph.has(a))graph.set(a,[]);
    graph.get(a).push({b,w})
  }
  for(const w of model.wires){add(w.a,w.b,w);add(w.b,w.a,w);out[w.id]=NaN}
  for(const c of model.parts){
    if(c.type==='node')continue;
    const i=data[c.id]?.i;
    injection.set(c.id+':0',-i);injection.set(c.id+':1',i)
  }
  function visit(a,parent){
    order.set(a,order.size);low.set(a,order.get(a));
    let total=injection.get(a)??0;
    for(const {b,w} of graph.get(a)){
      if(w===parent)continue;
      if(order.has(b)){low.set(a,Math.min(low.get(a),order.get(b)));continue}
      const sum=visit(b,w);total+=sum;
      low.set(a,Math.min(low.get(a),low.get(b)));
      if(low.get(b)>order.get(a))out[w.id]=Math.abs(sum)<1e-10?0:w.a===b?sum:-sum
    }
    return total
  }
  for(const n of [...graph.keys()].sort((a,b)=>Number.isNaN(injection.get(b))-Number.isNaN(injection.get(a))))if(!order.has(n))visit(n,null);
  return out
}

// For one L and one C the independent state variables are Uc and Il.
// Three DC solves give the affine map from the state to every branch.
// The 2x2 matrix exponential is exact, with no numerical damping per step.
function oscillator(model){
  const coils=model.parts.filter(p=>p.type==='coil'),caps=model.parts.filter(p=>p.type==='cap');
  if(!coils.length||!caps.length)return null;
  if(coils.length!==1||caps.length!==1||model.parts.some(c=>c.type==='diode')){
    return {reason:'Для графика нужен линейный контур с одной катушкой и одним конденсатором без диодов.'}
  }
  const coil=coils[0],cap=caps[0],L=coil.value/1000,C=cap.value/1e6;
  function basis(u,i,feed){
    const net={...model,parts:model.parts.map(p=>{
      if(p===cap)return {...p,type:'source',value:u,r:0};
      if(p===coil)return {...p,type:'fixedI',value:i};
      if(p.type==='source')return {...p,value:p.value*feed};
      return p
    })};
    const s=solveLinear(net);
    if(s.error||!Number.isFinite(s.data[cap.id].i)||!Number.isFinite(s.data[coil.id].u))return null;
    return s.data
  }
  const idle=basis(0,0,1),fromU=basis(1,0,0),fromI=basis(0,1,0);
  if(!idle||!fromU||!fromI)return {reason:'Проверьте замыкание контура. Напряжение конденсатора и ток катушки должны быть независимы.'};
  const a=fromU[cap.id].i/C,b=fromI[cap.id].i/C,c=fromU[coil.id].u/L,d=(fromI[coil.id].u-coil.r)/L;
  const e=idle[cap.id].i/C,g=idle[coil.id].u/L,det=a*d-b*c;
  if(!(det>0)||!(b*c<0))return {reason:'Катушка и конденсатор не образуют замкнутого колебательного контура.'};
  const uEq=(b*g-d*e)/det,iEq=(c*e-a*g)/det;
  const u0=cap.u0??0,i0=0,du=u0-uEq,di=i0-iEq;
  const alpha=Math.max(0,-(a+d)/2),disc=alpha*alpha-det;
  const critical=Math.abs(disc)<=1e-10*det,oscillates=!critical&&disc<0;
  const omega=Math.sqrt(Math.abs(disc)),frequency=oscillates?omega/(2*Math.PI):0;
  const period=frequency?1/frequency:null,t0=2*Math.PI*Math.sqrt(L*C);
  const aperiodicTime=det/(alpha+omega);
  const span=oscillates?4*period:6/aperiodicTime;
  const type=critical?'Критическое затухание':!oscillates?'Апериодический режим':alpha===0?'Незатухающие колебания':'Затухающие колебания';
  const vu=(a+alpha)*du+b*di,vi=c*du+(d+alpha)*di;
  function stateAt(time){
    let h,k;
    if(critical){
      h=Math.exp(-alpha*time);k=time*h
    }else if(oscillates){
      const f=Math.exp(-alpha*time);
      h=f*Math.cos(omega*time);k=f*Math.sin(omega*time)/omega
    }else{
      // Avoid overflowing cosh and subtracting nearly equal eigenvalues.
      const slow=Math.exp(-aperiodicTime*time),fast=Math.exp(-(alpha+omega)*time);
      h=(slow+fast)/2;k=(slow-fast)/(2*omega)
    }
    const u=uEq+h*du+k*vu,i=iEq+h*di+k*vi;
    return {t:time,u,i,wc:.5*C*u*u,wl:.5*L*i*i}
  }
  const keys=Object.keys(idle);
  function sample(t){
    const s=stateAt(t),data={};let power=0;
    for(const id of keys){
      const v=idle[id],p=fromU[id],q=fromI[id];
      let u=v.u+p.u*s.u+q.u*s.i,i=v.i+p.i*s.u+q.i*s.i;
      if(Math.abs(u)<1e-11)u=0;if(Math.abs(i)<1e-11)i=0;
      data[id]={u,i,p:i===0?0:u*i}
    }
    for(const p of model.parts){
      if(passive(p))power+=data[p.id].p;
      else if(p.type==='coil'||p.type==='source')power+=p.r*data[p.id].i**2
    }
    return {dynamic:true,state:s,data,power,wireI:wireCurrents(model,data)}
  }
  const excited=!!(du||di);
  return {coil,cap,L,C,u0,alpha,period,frequency,t0,span,type,stateAt,sample,excited,
    series:Math.abs(a)<1e-8&&Math.abs(Math.abs(b)*C-1)<1e-7&&Math.abs(Math.abs(c)*L-1)<1e-7,
    equivalentR:-d*L}
}
function reduceLC(model,lc){
  const steps=[],between=nets(model,true).filter(c=>!zero(c)&&c.type!=='volt'&&!(c.type==='key'&&!c.closed));
  const sources=between.filter(c=>c.type==='source');
  const simple=lc.series&&sources.length<=1;
  let edges=between;
  function step(title,text){steps.push({title,text,edges})}
  step('Элементы контура','L = '+fmt(lc.L,6)+' Гн, C = '+fmt(lc.cap.value)+' мкФ. Начальные условия U₀ = '+fmt(lc.u0)+' В и I₀ = 0 А.');
  if(simple){
    // Trace the single loop before removing resistors to preserve both
    // the source polarity and the reference direction of each state.
    const anchor=sources[0]||between.find(x=>x.type==='cap');
    const order=[{part:anchor,forward:true}];
    let remaining=between.filter(x=>x!==anchor),node=anchor.b;
    while(remaining.length){
      const candidates=remaining.filter(x=>x.a===node||x.b===node);
      if(candidates.length!==1)break;
      const part=candidates[0];
      order.push({part,forward:part.a===node});
      remaining=remaining.filter(x=>x!==part);node=other(part,node);
    }
    if(!remaining.length&&node===anchor.a){
      const loop=order.filter(x=>!passive(x.part));
      if(lc.equivalentR>1e-10)loop.push({part:{type:'res',id:'RΣ',value:lc.equivalentR},forward:true});
      edges=loop.map(({part,forward},j)=>{
        const a='n'+j,b='n'+((j+1)%loop.length);
        return {...part,r:0,a:forward?a:b,b:forward?b:a}
      })
    }
    step('Сопротивление контура','RΣ = '+fmt(lc.equivalentR,6)+' Ом. Сопротивление обмотки '+fmt(lc.coil.r)+' Ом'+(sources.length?', внутреннее сопротивление источника '+fmt(sources[0].r)+' Ом':'')+'. Критическое сопротивление 2√(L/C) = '+fmt(2*Math.sqrt(lc.L/lc.C),5)+' Ом.')
  }
  step('Формула Томсона','Для идеального LC-контура T₀ = 2π√(LC) = '+fmt(lc.t0*1000,5)+' мс. Собственная частота f₀ = '+fmt(1/lc.t0,5)+' Гц.');
  step(lc.type,'Коэффициент затухания α = '+(simple?'RΣ / (2L) = ':'')+fmt(lc.alpha,5)+' с⁻¹. '+(lc.period?
    (simple?'T = 2π / √(1/(LC) − α²). ':'')+'T = '+fmt(lc.period*1000,5)+' мс, f = '+fmt(lc.frequency,5)+' Гц.':'Периодических колебаний нет.')+(!lc.excited?' Задайте начальное напряжение конденсатора.':''));
  return {steps,edges,req:NaN}
}
