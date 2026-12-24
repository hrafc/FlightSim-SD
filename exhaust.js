// The local Z axis runs from the nozzle to the end of the plume. Integrate
// through the jet in its own space so the view still works looking straight aft.
export function plumeLayers(T,plume,radius,flat){
 for(const core of [0,1]){
  const geo=new T.BoxGeometry(3.12,3.12,1);geo.translate(0,0,.5);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.FrontSide,
    blending:core?T.AdditiveBlending:T.NormalBlending,
    uniforms:{time:{value:0},power:{value:0},core:{value:core},burn:{value:0}},
    vertexShader:`
    #include <common>
    #include <logdepthbuf_pars_vertex>
    varying vec3 eyeLocal,entry;
    void main(){
     entry=position;
     mat3 b=mat3(modelViewMatrix);
     vec3 len2=vec3(dot(b[0],b[0]),dot(b[1],b[1]),dot(b[2],b[2]));
     eyeLocal=(-modelViewMatrix[3].xyz*b)/len2;
     vec4 mvPosition=modelViewMatrix*vec4(position,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <logdepthbuf_vertex>
    }`,
    fragmentShader:`
    #include <common>
    #include <logdepthbuf_pars_fragment>
    varying vec3 eyeLocal,entry;
    uniform float time,power,core,burn;
    float hash3(vec3 p){
     p=fract(p*vec3(.1031,.11369,.13787));
     p+=dot(p,p.yzx+19.19);
     return fract((p.x+p.y)*p.z);
    }
    float eddy(vec3 p){
     vec3 f=fract(p),k=floor(p);f=f*f*(3.-2.*f);
     vec2 b=vec2(0.,1.);
     vec4 h=vec4(hash3(k),hash3(k+b.yxx),hash3(k+b.xyx),hash3(k+b.yyx));
     vec4 g=vec4(hash3(k+b.xxy),hash3(k+b.yxy),hash3(k+b.xyy),hash3(k+1.));
     vec4 t=mix(h,g,f.z);vec2 xy=mix(t.xz,t.yw,f.x);
     return mix(xy.x,xy.y,f.y);
    }
    void main(){
     #include <logdepthbuf_fragment>
     vec3 ray=normalize(entry-eyeLocal);
     vec3 endBox=mix(vec3(-1.56,-1.56,0.),vec3(1.56,1.56,1.),step(vec3(0.),ray));
     vec3 toEnd=(endBox-entry)/(ray+vec3(.0000001));
     float span=max(.0,min(min(toEnd.x,toEnd.y),toEnd.z));
     vec3 whitehot=vec3(1.0,.858,.574);
     vec3 glow=vec3(0.);float density=0.;
     float speed=time*(4.4+3.1*burn);
     float phase=sin(time*29.)*.026+sin(time*17.4)*.03;
     // Stagger the samples to avoid terraces when viewing a nozzle on-axis.
     float jitter=.35+.26*fract(dot(gl_FragCoord.xy,vec2(.371,.632)));
     for(int i=0;i<16;i++){
      vec3 p=entry+ray*span*((float(i)+jitter)/16.);
      float z=clamp(p.z,0.,1.);
      float u=z*8.6-z*z*1.72;
      vec2 xy=p.xy+vec2(sin(z*18.-time*9.),cos(z*24.-time*14.))*z*z*.155;
      float r=length(xy);
      float noise=eddy(vec3(xy*2.15,u*1.57-speed));
      float fine=eddy(vec3(xy*5.7,u*3.9-speed*2.25+noise));
      float rough=(noise-.5)*.81+(fine-.5)*.36;
      float throat=1.-smoothstep(.0,.13,z);
      float cell=cos(6.283*(u+.04+phase+rough*.13));
      float radius=(.87+.09*cell+.055*sin(z*82.-time*23.))*(1.-.73*z*z)
        +rough*(.065+.56*z);
      float thickness=1.-smoothstep(.27,1.,z+rough*.23);
      float shock=1.-smoothstep(.025,.25,abs(r-.55*abs(sin(3.14159*(u+phase)))));
      float diamond=pow(max(0.,cell),3.)*exp(-7.3*r*r)+shock*.28;
      float inside=1.-smoothstep(radius*.71,radius+.12,r);
      float hot=max(0.,1.-r*1.15-z*.68);
      float weight=inside*thickness;
      vec3 c;
      if(core>.5){
       weight*=.09+hot*.85+diamond*1.3;
       c=mix(vec3(1.,.303,.066),whitehot,clamp(.65*throat+.92*diamond+hot*.5,0.,1.));
      }else{
       c=mix(vec3(.57,.027,.008),vec3(1.,.32,.044),clamp(.68+rough*.42-z*.39,0.,1.));
       c=mix(c,vec3(.43,.39,.83),.54*throat*smoothstep(.55,.95,r));
       weight=weight*(.27+.66*noise)+.092*exp(-2.*r*r)*thickness;
      }
      // At dry thrust a short heated core and a faint turbulent veil.
      if(burn<.5){
       float rim=exp(-19.*abs(r-.78));
       float ember=(.12+power*.77)*(1.-smoothstep(0.,.26,z));
       weight=ember*(1.-smoothstep(.72,.93,r))*(.48+.85*rim+.38*fine)+
               inside*thickness*(.055+.132*rough);
       c=core>.5?vec3(1.,.41,.138):vec3(.85,.157,.045);
      }
      glow+=weight*c;density+=weight;
     }
     float optical=span*length(vec3(ray.xy,ray.z*3.4))/16.;
     float alpha=1.-exp(-density*optical*power*(core>.5?1.72:1.55));
     if(alpha<.003)discard;
     gl_FragColor=vec4(glow/max(.0001,density),alpha);
     #include <colorspace_fragment>
    }`});
  const m=new T.Mesh(geo,mat);
  m.name=core?'Exhaust shock cells':'Exhaust shear layer';
  m.scale.set(radius*(flat?1.2:1),radius*(flat?.415:1),1);
  m.renderOrder=core?3:2;plume.add(m);
 }
}
export function heat(plume,s,boost,throttle,time,index){
 const t=time+index*.417;
 const length=boost?5.3+throttle*4.4:.4+throttle*1.18;
 plume.scale.set(1,1,length*(1+.022*Math.sin(t*43)+.019*Math.sin(t*26)));
 for(const m of plume.children){
  const u=m.material.uniforms;
  u.time.value=t;u.power.value=boost?.92+.18*throttle:Math.pow(throttle,1.6)*.86;
  u.burn.value=boost?1:0;
 }
}
