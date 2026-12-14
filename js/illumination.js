'use strict';
// A short ray integral through each lamp's frustum, in its own local space.
// The two spots illuminate nearby objects. The ground receives a separate decal.
function fogBeam(parent,nature,side){
  const pivot=group(parent,side*.73,.94,2.25);
  pivot.rotation.x=.066;
  const energy={value:0},origin={value:vec()},mist=nature.atmosphere;
  const mat=new T.ShaderMaterial({
    uniforms:{energy,origin,mist},transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`varying vec3 local;void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 local;uniform vec3 origin;uniform float energy,mist;
    void main(){
      vec3 delta=local-origin;float len=length(delta);vec3 dir=normalize(delta);
      float total=0.;float ray=min(15.,len);
      for(int i=0;i<14;i++){
        vec3 p=local-dir*ray*(float(i)+.5)/14.;
        if(p.z<=0.||p.z>=12.||p.y<-.93+.066*p.z)continue;
        float radius=.115+.22*p.z;
        float a=length(p.xy)/radius;
        total+=(1.-smoothstep(.06,1.,a))*pow(1.-p.z/12.,1.4)/(1.+p.z*p.z*.16);
      }
      gl_FragColor=vec4(1.,.86,.57,min(.55,total*ray*energy*(.008+.033*mist)));
    }`
  });
  const volume=mesh(pivot,new T.BoxGeometry(5.65,5.65,12),mat,0,0,0);
  volume.geometry.translate(0,0,6);volume.castShadow=volume.receiveShadow=false;
  const spot=new T.SpotLight(0xffe6bc,0,164,.31,.64,1.7);
  spot.target=group(pivot,0,0,11);pivot.add(spot);
  return (cam,power)=>{
    energy.value=power;
    volume.visible=power>.003&&fieldPrefs.quality>0;
    spot.intensity=power*1400;
    if(volume.visible)pivot.worldToLocal(cam.getWorldPosition(origin.value))
  }
}
function nightLantern(root,nature){
  const lamp=group(root,-2.55,2.27,1.3);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,
    uniforms:{power:{value:0},mist:nature.atmosphere},
    vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader:`varying vec3 p;uniform float power,mist;
     void main(){float a=pow(clamp((p.y+2.25)/2.25,0.,1.),1.8);
     gl_FragColor=vec4(1.,.77,.42,power*a*(.19+mist*.38));}`});
  const cone=new T.ConeGeometry(1.48,2.25,40,1,true);cone.translate(0,-1.125,0);
  const shaft=mesh(lamp,cone,mat,0,0,0);shaft.castShadow=shaft.receiveShadow=false;
  return power=>{shaft.visible=fieldPrefs.quality>0&&power>0;mat.uniforms.power.value=power}
}
