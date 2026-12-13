'use strict';
const esc=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
// Keep detached parts on the sheet without changing the layout of other circuits.
function diagramGroups(edges){
  const at=new Map(),seen=new Set(),groups=[];
  for(const e of edges)for(const n of [e.a,e.b]){
    if(!at.has(n))at.set(n,[]);
    at.get(n).push(e)
  }
  for(const first of edges)if(!seen.has(first)){
    const group=[],queue=[first.a];
    for(const n of queue){
      for(const e of at.get(n)||[])if(!seen.has(e)){
        seen.add(e);group.push(e);queue.push(other(e,n))
      }
      at.delete(n)
    }
    groups.push(group)
  }
  return groups.sort((a,b)=>Number(b.some(e=>e.type==='source'))-Number(a.some(e=>e.type==='source'))||b.length-a.length)
}
// A drawing block has two terminals on a horizontal axis and independent
// clearances above and below it. These are geometry operations only.
function diagramBlocks(edges){
  const leaf=e=>({a:e.a,b:e.b,e,w:164,u:59,d:59});
  const chain=(a,b,kids)=>({a,b,kids,w:kids.reduce((s,k)=>s+k.w,0),
    u:Math.max(...kids.map(k=>k.u)),d:Math.max(...kids.map(k=>k.d))});
  const parallel=kids=>{
    const h=kids.reduce((s,k)=>s+k.u+k.d,0);
    return {a:kids[0].a,b:kids[0].b,kids,parallel:true,w:Math.max(...kids.map(k=>k.w))+60,u:h/2,d:h/2}
  };
  const top=edges.find(e=>e.type==='source'&&e.a!==e.b)||
    edges.find(e=>e.type==='cap'&&e.a!==e.b)||edges.find(e=>e.a!==e.b);
  if(!top){
    const kids=edges.map(leaf);
    return {layout:'loop',head:kids.length===1?kids[0]:parallel(kids)}
  }
  let head=leaf(top),items=edges.filter(e=>e!==top).map(leaf);
  const replace=(old,t)=>{
    if(old===head)head=t;else items[items.indexOf(old)]=t
  };
  function appendBranch(branch,n,closed){
    items.splice(items.indexOf(branch),1);
    const host=[head,...items].find(k=>k.a===n||k.b===n);
    const tap={a:n,b:n,branch,closed,onLeft:host.a===n,w:branch.w+40,
      u:branch.u+(closed?26:branch.d+24),d:closed?branch.d:18};
    replace(host,chain(host.a,host.b,tap.onLeft?[tap,host]:[host,tap]))
  }
  while(items.length){
    const pairs=new Map(),incident=new Map();
    for(const k of items){
      const key=JSON.stringify([k.a,k.b].sort());
      if(!pairs.has(key))pairs.set(key,[]);
      pairs.get(key).push(k);
      for(const n of [k.a,k.b]){
        if(!incident.has(n))incident.set(n,[]);
        incident.get(n).push(k)
      }
    }
    const group=[...pairs.values()].find(g=>g.length>1);
    if(group){
      items=items.filter(k=>!group.includes(k));items.push(parallel(group));continue
    }
    // A branch returning to its own node is drawn beside its actual bypass.
    const loop=items.find(k=>k.a===k.b);
    if(loop){appendBranch(loop,loop.a,true);continue}
    const internal=[...incident].filter(([n])=>n!==head.a&&n!==head.b);
    const joint=internal.find(([,ls])=>ls.length===2);
    if(joint){
      const [n,kids]=joint;
      items=items.filter(k=>!kids.includes(k));
      items.push(chain(other(kids[0],n),other(kids[1],n),kids));continue
    }
    // Extend an open chain rather than adding a spurious return path.
    const end=[head.a,head.b].find(n=>incident.get(n)?.length===1&&!incident.has(other(head,n)));
    if(end!==undefined){
      const k=incident.get(end)[0];items.splice(items.indexOf(k),1);
      head=end===head.a?chain(k.a===end?k.b:k.a,head.b,[k,head]):chain(head.a,other(k,end),[head,k]);continue
    }
    const loose=internal.find(([,ls])=>ls.length===1);
    if(loose){
      const [n,[k]]=loose;
      appendBranch(k,other(k,n),false);continue
    }
    break
  }
  if(!items.length)return {layout:'open',head};
  if(items.length===1&&same(head,items[0]))return {layout:'circuit',head,load:items[0]};
  if(items.length===5&&items.every(k=>k.e)&&nodesOf(items).length===4){
    const bridge=items.find(k=>[k.a,k.b].every(n=>n!==head.a&&n!==head.b));
    const arm=(n,a)=>items.find(k=>same(k,{a:n,b:a}))?.e;
    if(bridge&&[head.a,head.b].every(n=>arm(n,bridge.a)&&arm(n,bridge.b)))
      return {layout:'bridge',head,bridge:bridge.e,arm}
  }
  return {layout:'network',head,items}
}
function diagram(edges,title,compact=false){
  let body='',W=0,H=0;
  const path=d=>body+='<path d="'+d+'"/>',line=(x,y,X,Y)=>path('M'+x+' '+y+' L'+X+' '+Y);
  const label=(x,y,t,clr='#1b2c47',size=17,anchor='middle')=>body+='<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+clr+'" text-anchor="'+anchor+'" stroke="none">'+esc(t)+'</text>';
  const dot=(x,y,r=4)=>body+='<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="#243751"/>';
  function symbol(e,x,y,reverse=false,vertical=false){
    const short=e.a===e.b;
    body+='<g data-part="'+esc(e.id)+'"'+(short?' data-shunted="true" stroke="#ad570c"':'')+' transform="translate('+x+' '+y+')'+(vertical?' rotate(90)':'')+'">';
    const r=reverse?-1:1;
    const lead=d=>path('M-54 0H-'+d+' M'+d+' 0H54');
    if(e.type==='source'){
      lead(7);line(-r*7,-22,-r*7,22);body+='<path d="M'+r*7+' -11v22" stroke-width="6"/>';
      label(-r*24,-10,'+','#df3741');label(r*24,-10,'−')
    }else if(e.type==='diode'){
      lead(17);
      body+='<g data-diode="'+esc(e.id)+'" transform="scale('+r+' 1)"><path d="M-17 -18L17 0L-17 18Z" fill="#243751"/><path d="M17 -19V19" stroke-width="3.5"/></g>';
    }else if(e.type==='key'){
      lead(28);dot(-28,0);dot(28,0);line(-28,0,28,e.closed?0:-26)
    }else if(e.type==='coil'){
      lead(36);path('M-36 0a9 12 0 0 1 18 0a9 12 0 0 1 18 0a9 12 0 0 1 18 0a9 12 0 0 1 18 0')
    }else if(e.type==='cap'){lead(7);path('M-7 -22v44M7 -22v44')}
    else if(['bulb','volt','amp'].includes(e.type)){
      lead(23);body+='<circle r="23"/>';
      if(e.type==='bulb')path('M-16 -16L16 16M-16 16L16 -16');else label(0,7,e.type==='amp'?'A':'V','#1e57d7',21)
    }else{
      lead(32);body+='<rect x="-32" y="-13" width="64" height="26" rx="1"/>';
      if(e.type==='rheo')path('M-26 24L26 -24l-4 12M26 -24l-13 2')
    }
    body+='</g>';
    const value=val(e)+(e.r?' · r = '+fmt(e.r)+' Ом':'');
    const textSize=Math.min(16,246/Math.max(1,value.length));
    if(vertical){label(x+25,y-4,tag(e.id),'#175fe4',17,'start');label(x+25,y+18,value,'#35486a',15,'start')}
    else {label(x,y-33,tag(e.id),short?'#ad570c':'#185cdc',18);label(x,y+44,value,'#35486a',textSize)}
  }
  const open=(x,y)=>body+='<circle data-open="true" cx="'+x+'" cy="'+y+'" r="5" fill="#fff"/>';
  function drawTree(t,x,y,a,w=t.w,back=false){
    const rev=t.a!==a;
    if(t.e){line(x,y,x+w/2-54,y);symbol(t.e,x+w/2,y,rev);line(x+w/2+54,y,x+w,y)}
    else if(t.branch){
      const l=x+20,r=x+w-20,k=t.branch;
      if(t.closed){
        const top=y-k.u-9;
        path('M'+x+' '+y+'H'+l+'V'+top+'H'+r+'V'+y+'H'+(x+w));
        drawTree(k,l,y,a,r-l);dot(l,y);dot(r,y)
      }else{
        const left=t.onLeft!==back,at=left?r:l,yy=y-k.d-16;
        line(x,y,x+w,y);line(at,y,at,yy);dot(at,y);
        drawTree(k,l,yy,left?other(k,a):a,r-l);open(left?l:r,yy)
      }
    }else if(t.parallel){
      const l=x+23,r=x+w-23;line(x,y,l,y);line(r,y,x+w,y);
      let top=y-t.u,ys=[];
      for(let k of t.kids){ys.push(top+k.u);drawTree(k,l,ys.at(-1),a,w-46);top+=k.u+k.d}
      const joins=[...ys,y].sort((a,b)=>a-b);
      for(let i of [l,r]){
        line(i,joins[0],i,joins.at(-1));
        for(let b of new Set(joins.slice(1,-1)))dot(i,b)
      }
    }else{
      let i=x,n=a;
      for(let k of rev?[...t.kids].reverse():t.kids){let dx=k.w*w/t.w;drawTree(k,i,y,n,dx,rev);i+=dx;n=other(k,n)}
    }
  }
  // Irreducible network. Place symbols in free gaps between node columns.
  // Non-overlapping spans can share a row. Only the occupied rail is drawn.
  function network(head,items){
    const ns=[head.a];
    for(const n of ns)for(const e of items){
      if(n!==e.a&&n!==e.b)continue;
      const m=other(e,n);if(m!==head.b&&!ns.includes(m))ns.push(m)
    }
    for(const n of nodesOf(items))if(!ns.includes(n)&&n!==head.b)ns.push(n);
    ns.push(head.b);
    const spans=[head,...items].map(e=>{
      const [l,r]=[ns.indexOf(e.a),ns.indexOf(e.b)].sort((a,b)=>a-b);
      return {e,l,r}
    });
    const widths=ns.slice(1).map(()=>42),rows=[];
    for(const s of spans.sort((a,b)=>(a.r-a.l)-(b.r-b.l))){
      let slot=s.l;
      for(let i=s.l;i<s.r;i++)if(widths[i]>widths[slot])slot=i;
      s.slot=slot;widths[slot]=Math.max(s.e.w,widths[slot])
    }
    for(const s of spans.sort((a,b)=>a.e===head?-1:b.e===head?1:a.l-b.l||b.r-a.r)){
      let row=rows.find(r=>r.every(k=>k.r<=s.l||s.r<=k.l));
      if(!row){row=[];rows.push(row)}
      row.push(s)
    }
    const xs=[24],ys=ns.map(()=>[]);
    for(const w of widths)xs.push(xs.at(-1)+w);
    let h=14;
    for(const row of rows){
      h+=Math.max(...row.map(s=>s.e.u));
      for(const s of row){s.y=h;ys[s.l].push(h);ys[s.r].push(h)}
      h+=Math.max(...row.map(s=>s.e.d))
    }
    // Leave actual breaks in the SVG at crossings, including in an export
    // with its background removed. Junctions keep continuous rails.
    for(const [i,taps] of ys.entries()){
      const cuts=spans.filter(s=>s.l<i&&i<s.r&&s.y>taps[0]&&s.y<taps.at(-1)).map(s=>s.y).sort((a,b)=>a-b);
      let start=taps[0];
      for(const y of cuts){line(xs[i],start,xs[i],y-6);start=y+6}
      line(xs[i],start,xs[i],taps.at(-1))
    }
    for(const {e,l,r,slot,y} of spans){
      line(xs[l],y,xs[slot],y);line(xs[slot+1],y,xs[r],y);
      drawTree(e,xs[slot],y,ns[l],widths[slot]);
    }
    for(const [i,taps] of ys.entries()){
      if(taps.length===1)open(xs[i],taps[0]);
      else if(taps.length>2)for(const y of new Set(taps))dot(xs[i],y)
    }
    return [xs.at(-1)+24,h+14]
  }
  // Fold a wide series path on a portrait screen. Keep every parallel
  // group intact and reverse the middle row, including polarised symbols.
  function folded(head,load){
    const row=[];
    function flatten(t,a){
      if(!t.kids||t.parallel||t.kids.some(k=>k.branch)){row.push({t,a});return}
      for(const k of t.a===a?t.kids:[...t.kids].reverse()){
        flatten(k,a);a=other(k,a)
      }
    }
    flatten(load,head.a);
    if(row.length<3)return;
    const rows=[[],[],[]];
    let remaining=load.w,r=0,total=0;
    for(const [i,it] of row.entries()){
      if(r<2&&total&&(row.length-i===2-r||total+it.t.w/2>remaining/(3-r))){
        remaining-=total;total=0;r++
      }
      rows[r].push(it);total+=it.t.w
    }
    if(!rows[2].length)return;
    const sizes=rows.map(ls=>ls.reduce((s,k)=>s+k.t.w,0));
    const w=Math.max(head.w,300,Math.max(...sizes)+52);
    if(w>load.w*.88)return;
    const x=22,end=x+w,top=14+head.u;
    drawTree(head,x,top,head.a,w);
    let lastY=top,bottom=top+head.d;
    for(const [i,ls] of rows.entries()){
      const y=bottom+16+Math.max(...ls.map(it=>it.t.u));
      const l=i?x+26:x,right=i===2?end:end-26;
      const start=i===1?right:l;
      line(start,lastY,start,y);
      let pos=l;
      for(const {t,a} of i===1?[...ls].reverse():ls){
        const dx=(right-l)*t.w/sizes[i];
        drawTree(t,pos,y,i===1?other(t,a):a,dx);pos+=dx
      }
      lastY=y;bottom=y+Math.max(...ls.map(it=>it.t.d))
    }
    line(end,top,end,lastY);
    return [w+44,bottom+14]
  }
  function paint({layout,head,load,bridge,arm,items}){
    if(compact&&load?.w>470){
      const size=folded(head,load);if(size)return size
    }
    if(layout==='network')return network(head,items);
    const w=Math.max(300,head.w,load?.w||0,bridge?464:0),x=28,r=x+w;
    const top=layout==='loop'?head.u+43:head.u+14;
    drawTree(head,x,top,head.a,w);
    if(layout==='loop'){
      path('M'+x+' '+top+'V22H'+r+'V'+top);
      return [w+56,top+head.d+14]
    }
    if(layout==='open'){
      open(x,top);open(r,top);return [w+56,top+head.d+14]
    }
    if(load){
      const y=top+head.d+18+load.u;
      line(x,top,x,y);line(r,top,r,y);
      drawTree(load,x,y,head.a,w);
      return [w+56,y+load.d+14]
    }
    const mid=x+w/2,y=top+head.d+195;
    line(x,top,x,y+116);line(r,top,r,y+116);
    for(let [n,Y] of [[bridge.a,y-116],[bridge.b,y+116]]){
      const e=arm(n,head.a),f=arm(n,head.b);
      drawTree({e,a:e.a},x,Y,head.a,w/2);drawTree({e:f,a:f.a},mid,Y,n,w/2);dot(mid,Y)
    }
    dot(x,y-116);dot(r,y-116);line(mid,y-116,mid,y-54);line(mid,y+54,mid,y+116);
    symbol(bridge,mid,y,false,true);
    return [w+56,y+189]
  }
  const panels=diagramGroups(edges).map(group=>{
    body='';
    const block=diagramBlocks(group),[w,h]=paint(block);
    W=Math.max(W,w);return {w,h,layout:block.layout,drawing:body}
  });
  body='';
  for(const p of panels){
    if(H){body+='<path d="M18 '+H+'H'+(W-18)+'" stroke="#d7e1ef" stroke-width="1.5" stroke-dasharray="5 6"/>';H+=5}
    body+='<g data-layout="'+p.layout+'" transform="translate('+((W-p.w)/2)+' '+H+')">'+p.drawing+'</g>';H+=p.h
  }
  if(!edges.length){W=410;H=160;label(W/2,86,'Нет элементов для отображения','#62738c',16)}
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" width="'+W+'" height="'+H+'" role="img" aria-label="'+esc(title)+'"><title>'+esc(title)+'</title><rect width="100%" height="100%" fill="white" rx="14"/><g stroke="#243751" fill="none" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round" font-family="Arial,sans-serif" font-weight="600">'+body+'</g></svg>'
}
