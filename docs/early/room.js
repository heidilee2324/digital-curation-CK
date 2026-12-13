'use strict';
const canvas=document.querySelector('canvas'), stick=document.querySelector('#stick');
const pose={x:0,y:1.62,z:0,yaw:0,pitch:0,locked:true};
let turning=null, dirty=true, projectionChanged=()=>{}, drawScene=null;
const limit=(x,a,b)=>Math.max(a,Math.min(b,x));
function angles(point){
  const dx=point[0]-pose.x, dz=point[2]-pose.z;
  return [Math.atan2(dx,-dz),Math.atan2(point[1]-pose.y,Math.hypot(dx,dz))];
}
function startPose(){
  [pose.x,,pose.z]=anchors.R1_teacher_floor;
  pose.yaw=Math.PI;pose.pitch=0;
  turning=null; pose.locked=true; dirty=true; stick.hidden=true;
}
function unlock(){pose.locked=false;stick.hidden=!matchMedia('(pointer:coarse)').matches && innerWidth>650;}
function face(point){turning=point;dirty=true;}
function basis(){
  const s=Math.sin(pose.yaw),c=Math.cos(pose.yaw),p=Math.sin(pose.pitch),q=Math.cos(pose.pitch);
  return [[c,0,s],[-s*p,q,c*p],[s*q,p,-c*q]];
}
const focal=1.23;
// A level camera at the floor marker needs an off-axis frame to center the board.
function frameOrigin(){
  if(!pose.locked)return [innerWidth/2,innerHeight/2];
  const [x,y]=anchors.R1_board,scale=innerHeight*focal/(2*(-.39-pose.z));
  return [innerWidth/2+(x-pose.x)*scale,innerHeight/2+(y-pose.y)*scale];
}
function project(point){
  const v=[point[0]-pose.x,point[1]-pose.y,point[2]-pose.z];
  const [x,y,z]=basis().map(a=>a.reduce((sum,n,i)=>sum+n*v[i],0));
  const [ox,oy]=frameOrigin();
  return {x:ox+x/z*focal*innerHeight/2,y:oy-y/z*focal*innerHeight/2,visible:z>.08};
}
function makeRenderer(){
  const gl=canvas.getContext('webgl',{antialias:true,alpha:false});
  if(!gl)throw Error('瀏覽器未能啟動 3D 顯示。請用開啟硬體加速的 Edge 或 Chrome 重試。');
  function shader(kind,source){
    const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  const program=gl.createProgram();
  gl.attachShader(program,shader(gl.VERTEX_SHADER,`attribute vec3 pos,normal; uniform vec3 eye,r,u,f; uniform vec2 shift; uniform float aspect,zoom; varying float light;
  void main(){vec3 v=pos-eye;float d=dot(v,f);gl_Position=vec4(dot(v,r)*zoom/aspect,dot(v,u)*zoom,d*1.001-.061,d);
  gl_Position.xy+=shift*d; light=.57+.43*max(0.,dot(normalize(normal),normalize(vec3(-.5,1.,.4))));}`));
  gl.attachShader(program,shader(gl.FRAGMENT_SHADER,`precision mediump float;uniform vec3 paint;varying float light;
  void main(){gl_FragColor=vec4(pow(paint*light,vec3(.455)),1.);}`));
  gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const bytes=Uint8Array.from(atob(classroomGLB),c=>c.charCodeAt(0)), data=new DataView(bytes.buffer);
  const length=data.getUint32(12,true), model=JSON.parse(new TextDecoder().decode(bytes.subarray(20,20+length)));
  const binary=bytes.subarray(28+length);
  const buffers=model.bufferViews.map(v=>{
    const b=gl.createBuffer(),target=v.target||gl.ARRAY_BUFFER;
    gl.bindBuffer(target,b);gl.bufferData(target,binary.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength),gl.STATIC_DRAW);return b;
  });
  const loc=Object.fromEntries(['eye','r','u','f','paint','zoom','aspect','shift'].map(k=>[k,gl.getUniformLocation(program,k)]));
  const attributes=['pos','normal'].map(name=>gl.getAttribLocation(program,name));attributes.forEach(i=>gl.enableVertexAttribArray(i));
  gl.enable(gl.DEPTH_TEST);gl.clearColor(.82,.89,.88,1);gl.uniform1f(loc.zoom,focal);
  return ()=>{
    const scale=Math.min(devicePixelRatio||1,1.6), w=Math.round(innerWidth*scale),h=Math.round(innerHeight*scale);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.viewport(0,0,w,h);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    const [ox,oy]=frameOrigin();gl.uniform2f(loc.shift,2*ox/innerWidth-1,1-2*oy/innerHeight);
    gl.uniform1f(loc.aspect,w/h);gl.uniform3f(loc.eye,pose.x,pose.y,pose.z);
    basis().forEach((axis,i)=>gl.uniform3fv([loc.r,loc.u,loc.f][i],axis));
    for(const part of model.meshes[0].primitives){
      [part.attributes.POSITION,part.attributes.NORMAL].forEach((idx,i)=>{
        const a=model.accessors[idx];gl.bindBuffer(gl.ARRAY_BUFFER,buffers[a.bufferView]);
        gl.vertexAttribPointer(attributes[i],3,a.componentType,false,model.bufferViews[a.bufferView].byteStride||0,a.byteOffset||0);
      });
      const a=model.accessors[part.indices],color=model.materials[part.material].pbrMetallicRoughness?.baseColorFactor||[1,1,1];
      gl.uniform3fv(loc.paint,color.slice(0,3));gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffers[a.bufferView]);gl.drawElements(gl.TRIANGLES,a.count,a.componentType,a.byteOffset||0);
    }
  };
}
const keys=new Set();let joystick=[0,0],lookId=null,joyId=null,lastX,lastY;
function stopInput(){keys.clear();joystick=[0,0];stick.firstElementChild.style.transform='';joyId=lookId=null;}
window.addEventListener('blur',stopInput);
window.addEventListener('keydown',e=>{
  if(document.querySelector('#course-info')?.open)return;
  if(pose.locked||/INPUT|TEXTAREA|SELECT/.test(e.target.tagName))return;
  if(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.code)){keys.add(e.code);e.preventDefault();}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
canvas.onpointerdown=e=>{if(pose.locked||lookId!==null)return;canvas.focus();lookId=e.pointerId;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(lookId);};
canvas.onpointermove=e=>{if(e.pointerId!==lookId)return;turning=null;pose.yaw+=(e.clientX-lastX)*.005;pose.pitch=limit(pose.pitch-(e.clientY-lastY)*.005,-1.15,1.15);lastX=e.clientX;lastY=e.clientY;dirty=true;};
canvas.onlostpointercapture=()=>lookId=null;
function joy(e){const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/28,y=(e.clientY-b.top-b.height/2)/28;
  const mag=Math.max(1,Math.hypot(x,y));joystick=[x/mag,-y/mag];stick.firstElementChild.style.transform='translate('+joystick[0]*19+'px,'+(-joystick[1]*19)+'px)';}
stick.onpointerdown=e=>{if(joyId!==null)return;joyId=e.pointerId;stick.setPointerCapture(joyId);joy(e);};
stick.onpointermove=e=>{if(e.pointerId===joyId)joy(e);};
stick.onlostpointercapture=()=>{joyId=null;joystick=[0,0];stick.firstElementChild.style.transform='';};
function free(x,z){return Math.abs(x)<4.13 && z<-.55 && z>-10.35 && !anchors.desks.some(([dx,,dz])=>Math.abs(dx-x)<.72 && z>dz-1.04 && z<dz+.55);}
let last=0;
function tick(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!pose.locked){
    const a=joystick[0]+Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const b=joystick[1]+Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const rot=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
    if(rot){turning=null;pose.yaw+=rot*dt*1.7;dirty=true;}
    if(a||b){const s=Math.sin(pose.yaw),c=Math.cos(pose.yaw),speed=2.1*dt/Math.max(1,Math.hypot(a,b));
      const x=pose.x+speed*(c*a+s*b),z=pose.z+speed*(s*a-c*b);
      if(free(x,pose.z))pose.x=x;if(free(pose.x,z))pose.z=z;dirty=true;}
    if(turning){const [yaw,pitch]=angles(turning),dy=Math.atan2(Math.sin(yaw-pose.yaw),Math.cos(yaw-pose.yaw)),dp=pitch-pose.pitch;
      const k=1-Math.exp(-7*dt);pose.yaw+=dy*k;pose.pitch+=dp*k;dirty=true;if(Math.abs(dy)+Math.abs(dp)<.003)turning=null;}
  }
  if(dirty&&drawScene){drawScene();projectionChanged();dirty=false;}
  requestAnimationFrame(tick);
}
window.addEventListener('resize',()=>{dirty=true;if(!pose.locked)unlock();});
startPose();
try{drawScene=makeRenderer();requestAnimationFrame(tick);}catch(e){document.querySelector('#panel').textContent=e.message;}

