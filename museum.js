import * as T from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
const $=s=>document.querySelector(s), scene=new T.Scene();scene.background=new T.Color(0x101b32);scene.fog=new T.FogExp2(0x101b32,.012);
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;document.body.prepend(renderer.domElement);const pmrem=new T.PMREMGenerator(renderer);const studio=new RoomEnvironment();scene.environment=pmrem.fromScene(studio,.05).texture;scene.environmentIntensity=.95;studio.dispose();pmrem.dispose();
const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.05,80), rig=new T.Group();scene.add(rig);rig.add(camera);camera.position.y=1.55;
const M=(c,metal=0,rough=.65)=>new T.MeshStandardMaterial({color:c,metalness:metal,roughness:rough});const gold=M(0xc69a51,.65,.36),wood=M(0x62422d),navy=M(0x243950),cream=M(0xdcd0ad),jade=M(0x5ba99d,.25),black=M(0x111e2e),glow=new T.MeshStandardMaterial({color:0xffdc8a,emissive:0xe6a949,emissiveIntensity:1.4});
const mesh=(geo,mat,x,y,z,p=scene)=>{let o=new T.Mesh(geo,mat);o.position.set(x,y,z);p.add(o);return o};const box=(x,y,z,a,b,c,m,p=scene)=>mesh(new T.BoxGeometry(a,b,c),m,x,y,z,p);const cyl=(x,y,z,r,h,m,p=scene,r2=r,n=32)=>mesh(new T.CylinderGeometry(r,r2,h,n),m,x,y,z,p);const tor=(x,y,z,r,t,m,p=scene)=>mesh(new T.TorusGeometry(r,t,10,64),m,x,y,z,p);const sphere=(x,y,z,r,m,p=scene)=>mesh(new T.SphereGeometry(r,24,16),m,x,y,z,p);
scene.add(new T.HemisphereLight(0xc5d8ff,0x634327,1.1));let light=new T.DirectionalLight(0xffe3b3,2.3);light.position.set(-5,9,4);scene.add(light);
// Built-in procedural timber: no external art assets.
let cv=document.createElement('canvas');cv.width=512;cv.height=512;let cx=cv.getContext('2d');let seed=41;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}cx.fillStyle='#684b36';cx.fillRect(0,0,512,512);for(let i=0;i<1600;i++){cx.strokeStyle='rgba('+(rand()>.5?'220,171,105':'35,23,16')+','+rand()*.12+')';cx.beginPath();let y=rand()*512;cx.moveTo(0,y);cx.bezierCurveTo(170,y+rand()*15,340,y-rand()*15,512,y);cx.stroke()}for(let i=0;i<8;i++){cx.fillStyle='#30271f';cx.fillRect(0,i*64,512,2)}let tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.repeat.set(3,3);let floorMat=M(0xffffff);floorMat.map=tex;
let targets=[],station=0,done=[false,false,false],selected=new Set(),chosen=null,placed=new Set(),yaw=0,pitch=0;const active=()=>targets.filter(t=>t.station===station||t.station===-1);function hit(o,fn,s=station){o.userData.action=fn;targets.push({o,station:s});return o}function label(text,w,h,{bg='#17283e',fg='#fff4d9',size=52}={}){let c=document.createElement('canvas');c.width=1024;c.height=Math.round(1024*h/w);let g=c.getContext('2d');g.fillStyle=bg;g.fillRect(0,0,c.width,c.height);g.strokeStyle='#c4a66e';g.lineWidth=3;g.strokeRect(7,7,c.width-14,c.height-14);g.textAlign='center';g.textBaseline='middle';g.fillStyle=fg;let lines=text.split('\n');let fs=size;while(fs>18){g.font='600 '+fs+'px sans-serif';if(lines.length*fs*1.28<c.height-18&&lines.every(l=>g.measureText(l).width<970))break;fs-=2}lines.forEach((l,i)=>g.fillText(l,512,c.height/2+(i-(lines.length-1)/2)*fs*1.28,970));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:t,side:T.FrontSide}));}function panel(text,x,y,z,w,h,p=scene,opt){let o=label(text,w,h,opt);o.position.set(x,y,z);p.add(o);return o}function change(o,text,opt){let n=label(text,o.geometry.parameters.width,o.geometry.parameters.height,opt);let overlay=o.userData.uiLayer;o.material.map.dispose();o.material.dispose();o.material=n.material;n.geometry.dispose();if(overlay)applyUILayer(o,overlay)}

function applyUILayer(o,order){o.frustumCulled=false;o.material.side=T.FrontSide;o.userData.uiLayer=order;o.material.depthTest=false;o.material.depthWrite=false;o.material.transparent=true;o.material.toneMapped=false;o.renderOrder=order;}
function layerUI(group,base){group.traverse(o=>{if(o.isMesh)applyUILayer(o,base+(o.material.map?2:0)+(o.userData.action?1:0))})}
/* One readable, dismissible information panel in both immersive and flat modes. */
let floating=null;let dialogOpen=false;const dialog=document.getElementById('dialog');
function closeInfo(){dialogOpen=false;dialog.hidden=true;dialog.replaceChildren();document.body.classList.remove('info-open');if(!floating)return;scene.remove(floating);floating.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});floating=null;}
function makeInfo(title,body,opts={}){
 closeInfo();if(renderer.xr.isPresenting){showXRHelp(title,body,opts);return;}dialogOpen=true;document.body.classList.add('info-open');keys.clear();
 if(!renderer.xr.isPresenting){dialog.hidden=false;let article=document.createElement('article');article.className='detail-card';let header=document.createElement('header');let small=document.createElement('small');small.textContent='莒優探索館 · 探索手札';let h=document.createElement('h2');h.textContent=title;header.append(small,h);let close=document.createElement('button');close.className='close-card';close.textContent='×';close.setAttribute('aria-label','收合');close.onclick=closeInfo;article.append(header,close);
 if(opts.icon!==undefined){let art=graphic(opts.icon,1.25,.68,opts.healthy||false);let img=art.material.map.image;img.className='fault-art';article.append(img);art.geometry.dispose();art.material.map.dispose();art.material.dispose()}
 let p=document.createElement('p');p.textContent=body;article.append(p);let actions=document.createElement('footer');for(let c of opts.choices||[]){let btn=document.createElement('button');btn.textContent=c.text;btn.onclick=c.fn;actions.append(btn)}let btn=document.createElement('button');btn.className='continue';btn.textContent=(opts.choices||[]).length?'收合':'繼續探索';btn.onclick=closeInfo;actions.append(btn);article.append(actions);dialog.append(article);return;}
 let group=new T.Group();floating=group;scene.add(group);let cam=renderer.xr.getCamera();scene.updateMatrixWorld(true);let pos=new T.Vector3(),dir=new T.Vector3();cam.getWorldPosition(pos);cam.getWorldDirection(dir);dir.y=Math.max(-.18,Math.min(.18,dir.y));dir.normalize();group.position.copy(pos).addScaledVector(dir,2.25);group.lookAt(pos);
 let back=new T.Mesh(new T.PlaneGeometry(2.12,1.66),new T.MeshBasicMaterial({color:0x101e2c}));back.position.z=-.025;group.add(back);panel(title,0,.56,.015,1.96,.27,group,{size:72,bg:'#294557'});
 if(opts.icon!==undefined){let art=graphic(opts.icon,1.25,.63,opts.healthy||false);art.position.set(0,.08,.015);group.add(art);panel(body,0,-.36,.015,1.94,.28,group,{size:60})}else panel(body,0,.04,.015,1.94,.72,group,{size:65});
 let choices=opts.choices||[];choices.forEach((c,i)=>{let p=panel(c.text,(i-(choices.length-1)/2)*.99,-.53,.03,.92,.25,group,{size:60,bg:'#356d64'});p.userData.action=c.fn;});let p=panel('收合 ×',.72,.72,.03,.55,.20,group,{size:67,bg:'#4e535d'});p.userData.action=closeInfo;
 group.traverse(o=>{if(o.isMesh){o.material.depthTest=false;o.material.depthWrite=false;o.renderOrder=o===back?98:100;}});
}
// Non-modal, room-local XR instructions; never block movement or the interaction ray.
let xrHelp=null;
function clearXRHelp(){if(!xrHelp)return;scene.remove(xrHelp);targets=targets.filter(t=>!xrHelp.children.includes(t.o));xrHelp.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});xrHelp=null;if(ceilingConsoles[station])ceilingConsoles[station].visible=true}
function showXRHelp(title,body,opts={}){
 clearXRHelp();const group=new T.Group();xrHelp=group;scene.add(group);
 // Anchor to the rig's new position, not the previous XR camera world transform.
 let {pos,dir}=viewerAnchor();group.position.copy(pos).addScaledVector(dir,2.0);group.position.y+=2.0*Math.sqrt(3);group.lookAt(pos);group.scale.setScalar(.864);let backing=mesh(new T.PlaneGeometry(2.46,1.78),new T.MeshBasicMaterial({color:0x132436}),0,.08,-.025,group);
 const titleP=panel(title,0,.48,0,2.30,.29,group,{size:76,bg:'#294557'});
 const bodyP=panel(body,0,.06,0,2.30,.56,group,{size:59});
 const choices=opts.choices||[];if(choices.length)choices.forEach((c,i)=>{let p=panel(c.text,(i-(choices.length-1)/2)*1.1,-.37,.02,1.02,.27,group,{size:65,bg:'#356d64'});hit(p,()=>{clearXRHelp();c.fn()},station)});
 let close=panel('關閉 ×',.84,.75,.02,.58,.23,group,{size:73,bg:'#4e535d'});hit(close,clearXRHelp,station);layerUI(group,145);if(ceilingConsoles[station])ceilingConsoles[station].visible=false;
}
// A selected weight is carried visually by the player, without requiring a sustained grip.
let heldPreview=null;function clearHeld(){if(!heldPreview)return;rig.remove(heldPreview);heldPreview.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});heldPreview=null;}
function showHeld(n){clearHeld();/* No near-eye model: selection remains highlighted on the rack and in the balance status. */}
function graphic(kind,w,h,healthy=false){
 const c=document.createElement('canvas');c.width=720;c.height=400;const g=c.getContext('2d');
 g.fillStyle='#132638';g.fillRect(0,0,720,400);g.strokeStyle='#c9ad73';g.lineWidth=4;g.strokeRect(8,8,704,384);
 const amber='#f4cf87',teal='#7ce3c2',red='#ff8f79',dim='#52677a';
 const line=(pts,color=amber,width=15)=>{g.strokeStyle=color;g.lineWidth=width;g.lineCap='round';g.lineJoin='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke()};
 const rect=(x,y,w,h,color)=>{g.fillStyle=color;g.fillRect(x,y,w,h)};
 const circle=(x,y,r,color)=>{g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
 function gear(x,y,r,broken){g.save();g.translate(x,y);g.fillStyle=amber;for(let i=0;i<12;i++){if(broken&&i>=1&&i<=3)continue;g.save();g.rotate(i*Math.PI/6);g.fillRect(-r*.15,-r*1.16,r*.3,r*.34);g.restore()}circle(0,0,r*.89,amber);circle(0,0,r*.43,'#132638');if(broken){g.strokeStyle=red;g.lineWidth=9;g.beginPath();g.arc(0,0,r*1.13,-1.12,.12);g.stroke()}g.restore();}
 if(kind===0){g.strokeStyle=amber;g.lineWidth=13;g.strokeRect(150,103,370,185);rect(527,158,34,76,amber);for(let i=0;i<4;i++)rect(174+i*79,129,62,133,healthy?teal:dim);if(!healthy){line([[295,160],[375,235]],red,16);line([[375,160],[295,235]],red,16)}}
 else if(kind===1){for(let x of [114,606]){circle(x,200,35,amber);circle(x,200,15,dim)}if(healthy)line([[150,200],[270,200],[450,200],[570,200]],teal,23);else{line([[150,200],[270,200],[310,170]],teal,23);line([[410,230],[450,200],[570,200]],teal,23);line([[338,145],[365,182],[343,218],[378,258]],red,12);}}
 else if(kind===2){gear(260,190,112,!healthy);gear(481,218,79,false);if(!healthy){line([[165,335],[345,335]],red,12);line([[255,316],[255,354]],red,12)}}
 else if(kind===3){g.fillStyle=teal;g.beginPath();g.moveTo(360,62);g.lineTo(480,185);g.lineTo(360,333);g.lineTo(240,185);g.closePath();g.fill();line([[360,62],[360,333],[480,185],[240,185],[360,62]],amber,7)}
 else {g.fillStyle=amber;g.beginPath();for(let i=0;i<6;i++){let a=i*Math.PI/3;let x=360+125*Math.cos(a),y=200+125*Math.sin(a);i?g.lineTo(x,y):g.moveTo(x,y)}g.closePath();g.fill();circle(360,200,58,'#132638')}
 let tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));
}

const rooms=[new T.Group(),new T.Group(),new T.Group(),new T.Group()];rooms.forEach((r,i)=>{r.position.x=i*24;scene.add(r)});
// V5 art direction: three distinct rooms; low-cost baked lighting textures and batched detail.
const bronze=M(0x987043,.78,.29),darkWood=M(0x36291f,.05,.38),marble=M(0xc6b99f,.06,.32);wood.map=tex;wood.color.set(0xc3a98e);wood.roughness=.48;
const rounded=(x,y,z,w,h,d,m,p,r=.06)=>mesh(new RoundedBoxGeometry(w,h,d,2,r),m,x,y,z,p);
const capsule=(x,y,z,rad,len,m,p)=>mesh(new T.CapsuleGeometry(rad,len,5,12),m,x,y,z,p);
function texture(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;}
const shadowTex=texture(128,128,(g,w,h)=>{let q=g.createRadialGradient(64,64,2,64,64,64);q.addColorStop(0,'rgba(0,0,0,.65)');q.addColorStop(.55,'rgba(0,0,0,.26)');q.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=q;g.fillRect(0,0,w,h)});
function contact(r,x,z,w,d){let q=mesh(new T.PlaneGeometry(w,d),new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2}),x,.028,z,r);q.rotation.x=-Math.PI/2;return q;}
const skyTex=texture(1024,512,(g,w,h)=>{let q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'#070d23');q.addColorStop(.55,'#20364d');q.addColorStop(1,'#65534e');g.fillStyle=q;g.fillRect(0,0,w,h);for(let j=0;j<26;j++){let x=rand()*w,y=rand()*h*.76,R=30+rand()*130;let n=g.createRadialGradient(x,y,0,x,y,R);n.addColorStop(0,'rgba(105,152,180,.13)');n.addColorStop(1,'rgba(105,152,180,0)');g.fillStyle=n;g.fillRect(x-R,y-R,2*R,2*R)}for(let j=0;j<1050;j++){let x=rand()*w,y=rand()*h,z=.25+rand()*1.3;g.fillStyle='rgba(255,236,191,'+(.15+rand()*.78)+')';g.beginPath();g.arc(x,y,z,0,Math.PI*2);g.fill()}});
const night=new T.MeshBasicMaterial({map:skyTex,side:T.DoubleSide});
const roomColors=[['#172b42','#34465b','#a77a47'],['#27443f','#416059','#d0af75'],['#263746','#444e51','#bc7b45'],['#34334b','#56536c','#c3a36d']];
const wallMats=roomColors.map(([base,mid,accent],idx)=>{let t=texture(1024,1024,(g,w,h)=>{let q=g.createLinearGradient(0,0,w,h);q.addColorStop(0,mid);q.addColorStop(.55,base);q.addColorStop(1,'#17212d');g.fillStyle=q;g.fillRect(0,0,w,h);for(let j=0;j<14000;j++){g.fillStyle=rand()>.5?'rgba(255,255,255,.023)':'rgba(0,0,0,.035)';g.fillRect(rand()*w,rand()*h,2,2)}g.strokeStyle=accent;g.globalAlpha=.27;g.lineWidth=3;for(let i=0;i<4;i++){g.strokeRect(i*256+14,50,228,920);g.strokeRect(i*256+25,64,206,892)}g.globalAlpha=1;for(let x of [0,256,512,768]){let v=g.createLinearGradient(x,0,x+70,0);v.addColorStop(0,'rgba(0,0,0,.22)');v.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=v;g.fillRect(x,0,70,h)}});t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,1);let m=M(0xffffff,0,.72);m.map=t;return m});
const floorMats=[0,1,2,3].map(i=>{let t=texture(1024,1024,(g,w,h)=>{g.fillStyle=i===2?'#554942':'#836a50';g.fillRect(0,0,w,h);for(let y=0;y<h;y+=128){for(let x=-128;x<w;x+=256){let xx=x+(y/128%2)*128;let v=rand();g.fillStyle=i===2?'rgb('+[65+v*28,65+v*23,61+v*19].map(Math.round).join(',')+')':'rgb('+[100+v*50,67+v*40,46+v*29].map(Math.round).join(',')+')';g.fillRect(xx+2,y+2,252,124);g.fillStyle='rgba(0,0,0,.24)';g.fillRect(xx,y,256,2);g.fillRect(xx,y,2,128);for(let k=0;k<17;k++){g.strokeStyle='rgba(25,15,8,.09)';g.beginPath();let yy=y+rand()*128;g.moveTo(xx+4,yy);g.bezierCurveTo(xx+85,yy+rand()*8,xx+170,yy-rand()*8,xx+250,yy);g.stroke()}}}});t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2,2);let m=M(0xffffff,0,.51);m.map=t;return m});
const carpetMats=[0,1,2,3].map(i=>{let t=texture(512,512,(g,w,h)=>{g.fillStyle=['#224b58','#34594e','#495252','#504663'][i];g.fillRect(0,0,w,h);for(let j=0;j<18000;j++){g.fillStyle=rand()>.5?'rgba(245,215,160,.04)':'rgba(0,0,0,.04)';g.fillRect(rand()*w,rand()*h,2,2)}g.translate(256,256);g.strokeStyle='#bb985b';g.lineWidth=3;for(let k of [107,115,224,238]){g.beginPath();g.arc(0,0,k,0,Math.PI*2);g.stroke()}for(let j=0;j<16;j++){g.save();g.rotate(j*Math.PI/8);g.beginPath();g.moveTo(0,-222);g.lineTo(9,-207);g.lineTo(0,-192);g.lineTo(-9,-207);g.closePath();g.stroke();g.restore()}for(let j=0;j<8;j++){g.save();g.rotate(j*Math.PI/4);g.beginPath();g.moveTo(0,-90);g.quadraticCurveTo(20,-20,0,0);g.quadraticCurveTo(-20,-20,0,-90);g.stroke();g.restore()}});let m=M(0xffffff,0,.97);m.map=t;return m});
function archShape(w,h){let q=new T.Shape(),rad=w/2,shoulder=h-rad;q.moveTo(-rad,0);q.lineTo(rad,0);q.lineTo(rad,shoulder);q.absarc(0,shoulder,rad,0,Math.PI,false);q.lineTo(-rad,0);return q}
function archedWindow(wall,x){const g=new T.Group();g.position.set(x,1.04,-6.34);wall.add(g);let q=archShape(2.02,3.58),rim=mesh(new T.ExtrudeGeometry(q,{depth:.065,bevelEnabled:true,bevelThickness:.035,bevelSize:.035,bevelSegments:2,steps:1}),bronze,0,0,0,g);let inner=mesh(new T.ShapeGeometry(archShape(1.82,3.38)),night,0,.10,.105,g);box(0,1.65,.15,.045,3.0,.05,bronze,g);for(let y of [.94,1.86])box(0,y,.15,1.82,.045,.05,bronze,g);box(0,.03,.16,2.18,.10,.24,marble,g);for(let x2 of [-.97,.97])box(x2,1.2,.17,.11,2.4,.12,bronze,g)}
function room(r,i){
 box(0,-.12,0,14,.24,14,floorMats[i],r);for(let k=0;k<4;k++){let wall=new T.Group();wall.rotation.y=k*Math.PI/2;r.add(wall);box(0,3.1,-6.80,14,6.2,.30,wallMats[i],wall);
 box(0,.32,-6.48,13.4,.38,.21,darkWood,wall);box(0,.54,-6.33,13.4,.075,.12,bronze,wall);box(0,5.55,-6.46,13.4,.36,.17,darkWood,wall);box(0,5.35,-6.33,13.4,.07,.12,bronze,wall);
 for(let x of [-6.1,-3.1,3.1,6.1]){cyl(x,2.95,-6.28,.14,4.64,marble,wall,.18,16);box(x,.52,-6.28,.46,.21,.45,bronze,wall);box(x,5.33,-6.28,.46,.21,.45,bronze,wall);for(let j=0;j<5;j++){let a=j*Math.PI/4;cyl(x+Math.cos(a)*.155,2.95,-6.28+Math.sin(a)*.155,.022,4.45,marble,wall,.022,6)}}
 for(let x of [-4.6,4.6])archedWindow(wall,x);for(let x of [-1.65,1.65]){let lamp=new T.Group();lamp.position.set(x,3.0,-6.2);wall.add(lamp);cyl(0,0,0,.11,.30,bronze,lamp,.12,12);sphere(0,.17,.04,.13,glow,lamp);cyl(0,.33,.04,.20,.09,bronze,lamp,.10,16);let halo=mesh(new T.PlaneGeometry(1.5,1.5),new T.MeshBasicMaterial({map:haloTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending}),0,.17,-.12,lamp);}}
 let dome=mesh(new T.SphereGeometry(9.2,40,24,0,Math.PI*2,0,Math.PI/2),new T.MeshBasicMaterial({map:skyTex,side:T.BackSide}),0,3.8,0,r);
 for(let k=0;k<8;k++){let rib=mesh(new T.TorusGeometry(9.1,.045,8,40,Math.PI),bronze,0,3.8,0,r);rib.rotation.y=k*Math.PI/8;}
 let carpet=mesh(new T.CircleGeometry(4.55,72),carpetMats[i],0,.019,0,r);carpet.rotation.x=-Math.PI/2;let trim=tor(0,.033,0,4.54,.021,bronze,r);trim.rotation.x=-Math.PI/2;
 if(i===0){for(let [x,z] of [[-5.7,-4.3],[5.7,-4.3],[-5.7,4.3],[5.7,4.3]]){let p=new T.Group();p.position.set(x,0,z);r.add(p);cyl(0,.38,0,.31,.75,bronze,p,.39,24);for(let k=0;k<10;k++){let a=k*2.4;let leaf=sphere(Math.cos(a)*.30,.8+rand()*.6,Math.sin(a)*.30,.19,M(0x4e805e),p);leaf.scale.set(.55,1.7,.75);leaf.rotation.z=Math.cos(a)*.75}contact(r,x,z,1.2,1.2)}}
 if(i===1){for(let x of [-5.5,5.5]){let shelf=new T.Group();shelf.position.set(x,0,4.4);r.add(shelf);rounded(0,.72,0,1.12,1.44,.46,darkWood,shelf,.04);for(let y of [.30,.78,1.24]){box(0,y,.04,1.04,.05,.42,bronze,shelf);for(let j=0;j<7;j++){let ht=.16+rand()*.16;box(-.43+j*.14,y+.025+ht/2,.12,.10,ht,.23,[jade,navy,cream,bronze][j%4],shelf)}}contact(r,x,4.4,1.5,.9)}}
 if(i===2){for(let x of [-5.7,5.7]){let pipe=new T.Group();pipe.position.set(x,0,-5.4);r.add(pipe);for(let j=0;j<3;j++){let xx=-.3+j*.30;cyl(xx,2.15,0,.06,3.7,bronze,pipe,.06,12);for(let y of [.7,2.7,3.8])cyl(xx,y,0,.085,.11,darkWood,pipe,.085,12)}let gauge=cyl(0,1.38,.13,.22,.09,bronze,pipe,.22,24);gauge.rotation.x=Math.PI/2;let face=mesh(new T.CircleGeometry(.18,24),new T.MeshBasicMaterial({color:0xe6d6b4}),0,1.38,.19,pipe);let needle=box(.025,1.4,.20,.025,.14,.012,black,pipe);needle.rotation.z=-.5;}}
}
const haloTex=texture(128,128,(g,w,h)=>{let q=g.createRadialGradient(64,64,1,64,64,64);q.addColorStop(0,'rgba(255,187,87,.5)');q.addColorStop(.3,'rgba(255,167,63,.13)');q.addColorStop(1,'rgba(255,158,57,0)');g.fillStyle=q;g.fillRect(0,0,w,h)});
rooms.forEach(room);
function pedestal(r,x,z){contact(r,x,z,2.6,2.6);cyl(x,.09,z,.8,.18,black,r,.88,48);cyl(x,.22,z,.76,.09,gold,r,.8,48);cyl(x,.58,z,.64,.68,wood,r,.71,48);for(let k=0;k<12;k++){let a=k*Math.PI/6;cyl(x+Math.cos(a)*.65,.59,z+Math.sin(a)*.65,.025,.63,gold,r,.025,8)}cyl(x,.93,z,.73,.08,gold,r,.66,48);cyl(x,1.015,z,.8,.11,wood,r,.76,48);cyl(x,1.085,z,.76,.035,cream,r,.76,48);}
// V13: three equally visible, individually themed entrances.
let main=rooms[0];panel('莒優探索館',0,4.75,-6.38,4.5,.55,main,{size:85});
const entrances=[];
for(let i=1;i<=3;i++){let x=(i-2)*3.05,z=-2.0;pedestal(main,x,z);let g=new T.Group();g.position.set(x,1.77,z);main.add(g);
if(i===1){let q=new T.Shape();for(let k=0;k<10;k++){let a=Math.PI/2+k*Math.PI/5,rad=k%2?.25:.54;k?q.lineTo(Math.cos(a)*rad,Math.sin(a)*rad):q.moveTo(Math.cos(a)*rad,Math.sin(a)*rad)}q.closePath();mesh(new T.ExtrudeGeometry(q,{depth:.13,bevelEnabled:true,bevelSize:.04,bevelThickness:.03,bevelSegments:2}),gold,0,0,-.06,g)}
else if(i===2){cyl(0,-.14,0,.055,.70,bronze,g);rounded(0,.18,0,1.07,.07,.09,gold,g,.025);for(let d of [-1,1]){let pan=cyl(d*.46,-.15,0,.21,.055,gold,g);for(let k of [-1,1])g.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(d*.46+k*.18,-.12,0),new T.Vector3(d*.46,.18,0)]),new T.LineBasicMaterial({color:0xf4cf87})))}}else{for(let [a,b,c] of [[-1,0,jade],[0,0,jade],[-1,1,jade],[1,0,gold],[1,1,gold],[0,1,gold]])rounded(a*.28,b*.28-.12,0,.27,.27,.27,c,g,.025)}
let name=panel(['星光記憶','天秤推理','立體拼圖'][i-1],x,1.10,z+.82,1.95,.35,main,{size:83});hit(g,()=>go(i),0);hit(name,()=>go(i),0);let area=mesh(new T.BoxGeometry(1.7,1.65,1.25),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),x,1.55,z,main);hit(area,()=>go(i),0);entrances.push(g)}
// V23: student work gallery, behind the lobby's entry position.
const studentWorks=[{"title":"模擬校園 1","url":"https://edu.delightex.com/WDU-EEQ"},{"title":"模擬校園 2","url":"https://edu.delightex.com/WFC-BEM"},{"title":"模擬校園 3","url":"https://edu.delightex.com/RZV-PPC"},{"title":"資優 Q&A","url":"https://edu.delightex.com/ZVZ-KKR"}];
const gallery=new T.Group();gallery.position.set(0,0,6.05);gallery.rotation.y=Math.PI;main.add(gallery);
rounded(0,2.25,-.20,10.2,4.25,.22,navy,gallery,.12);
rounded(0,2.25,-.31,10.42,4.45,.12,bronze,gallery,.12);
panel('學生作品展區',0,3.78,.01,4.9,.50,gallery,{size:92,bg:'#294557'});
panel('點選作品，開啟互動網頁',0,3.21,.02,5.15,.32,gallery,{size:83,bg:'#243b50'});
function workArt(kind,parent){const g=new T.Group();parent.add(g);if(kind<3){rounded(0,-.30,0,1.45,.10,.83,jade,g,.04);for(let k=0;k<3;k++){let x=(k-1)*.43,h=.35+((kind+k)%3)*.16;rounded(x,h/2-.25,-.02,.36,h,.42,k===1?gold:darkWood,g,.025);for(let y=0;y<2;y++)if(y*.13<h-.1)rounded(x,y*.13-.10,.20,.22,.07,.025,jade,g,.01)}}else{rounded(-.28,.06,0,.72,.56,.12,jade,g,.07);rounded(.25,-.19,.12,.72,.56,.12,gold,g,.07);panel('Q',-.28,.06,.07,.43,.34,g,{size:130,bg:'#356d64'});panel('A',.25,-.19,.19,.43,.34,g,{size:130,bg:'#5c4b39'})}return g}
for(let i=0;i<4;i++){let x=(i-1.5)*2.36;let card=new T.Group();card.position.set(x,1.77,.13);gallery.add(card);rounded(0,.12,-.07,2.10,2.25,.15,black,card,.09);let art=workArt(i,card);art.position.y=.57;panel(studentWorks[i].title,0,-.25,.08,1.86,.39,card,{size:95,bg:'#294557'});let button=panel('開啟作品',0,-.83,.10,1.58,.34,card,{size:84,bg:'#356d64'});hit(button,()=>chooseStudentWork(i),0);hit(art,()=>chooseStudentWork(i),0);}
let pendingWork=null;
function chooseStudentWork(i){const work=studentWorks[i];if(!work)return;if(renderer.xr.isPresenting){makeInfo(work.title,'此作品為外部網頁。開啟前需先離開目前的 VR 探索館。',{choices:[{text:'開啟作品',fn:()=>openStudentWork(i)}]})}else showWorkLink(i)}
function showWorkLink(i){const work=studentWorks[i];if(!work)return;makeInfo(work.title,'開啟 Delightex 互動作品。作品會在另一個分頁開啟。',{choices:[{text:'前往作品',fn:()=>{const a=document.createElement('a');a.href=work.url;a.target='_blank';a.rel='noopener noreferrer';document.body.append(a);a.click();a.remove();closeInfo()}}]})}
async function openStudentWork(i){const session=renderer.xr.getSession();if(!session){showWorkLink(i);return}pendingWork=i;try{await session.end()}catch{pendingWork=null;$('#note').textContent='請先使用系統選單離開 VR，再開啟作品。'}}
function back(r,i){} // All navigation is now in the overhead console.
// V6: a quiet constellation stage, with no overlapping question boards.
let r=rooms[1];let help1=null;
const memoryHelp=()=>makeInfo('星光記憶挑戰','轉頭觀察左右星空，記住星星亮起的順序。閃爍結束後依序點選，同一顆星可能連續亮起。',{choices:[{text:'開始挑戰',fn:()=>{closeInfo();if(!done[0])startMemory()}}]});
const stage=new T.Group();stage.position.set(0,1.55,1.75);r.add(stage);
// Concave curved sky, centered on the observation position. Five stars remain within a 80-degree horizontal field, with randomized elevations and interior azimuths.
const skyRadius=4.15, starRadius=3.85, skyAngle=80*Math.PI/180;
const skyGeo=new T.CylinderGeometry(skyRadius,skyRadius,3.45,80,1,true,Math.PI-skyAngle/2,skyAngle);
const skyMat=new T.MeshBasicMaterial({color:0x101e30,side:T.BackSide,toneMapped:false});
mesh(skyGeo,skyMat,0,.52,0,stage);
for(let y of [-1.205,2.245]){let rim=mesh(new T.TorusGeometry(skyRadius,.027,8,80,skyAngle),bronze,0,y,0,stage);rim.rotation.set(Math.PI/2,0,-Math.PI/2-skyAngle/2);}

const starGeo=(()=>{let shape=new T.Shape();for(let i=0;i<10;i++){let a=Math.PI/2+i*Math.PI/5,rad=i%2?.15:.32;let x=Math.cos(a)*rad,y=Math.sin(a)*rad;i?shape.lineTo(x,y):shape.moveTo(x,y)}shape.closePath();return new T.ExtrudeGeometry(shape,{depth:.065,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:2,steps:1})})();
const starColors=[0xf3bd66,0x80cbbf,0x92a9ec,0xe0a2b7,0xe7d5a4];let stars=[],starsMat=[],starHalos=[],starRings=[],round=0,sequence=[],cursor=0,phase='idle',deadline=0,flashIndex=0,lit=-1,firstMemory=true;const lengths=[5,7];
const memoryStatus=panel('準備好了？',0,-.60,-3.62,2.0,.30,stage,{size:78,bg:'#243b50'});const startBtn=panel('▶ 開始',0,-.99,-3.58,1.3,.33,stage,{size:76,bg:'#356d64'});hit(startBtn,()=>{if(!done[0]&&['idle','retry','next'].includes(phase))startMemory()},1);
const starMounts=[];
for(let i=0;i<5;i++){let mount=new T.Group();stage.add(mount);starMounts.push(mount);
let m=new T.MeshBasicMaterial({color:new T.Color(starColors[i]).multiplyScalar(.32),toneMapped:false});starsMat.push(m);let star=mesh(starGeo,m,0,0,.06,mount);stars.push(star);tor(0,0,.025,.39,.014,bronze,mount);let halo=mesh(new T.CircleGeometry(.48,40),new T.MeshBasicMaterial({color:0xffcd57,transparent:true,opacity:.6,depthWrite:false,toneMapped:false}),0,0,-.005,mount);halo.visible=false;starHalos.push(halo);let flashRing=tor(0,0,.025,.46,.028,new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),mount);flashRing.visible=false;starRings.push(flashRing);let touch=mesh(new T.CircleGeometry(.48,24),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),0,0,.16,mount);hit(touch,()=>pressStar(i),1);hit(star,()=>pressStar(i),1)}
// Keep the two outer stars 120 degrees apart, jitter the three inner positions,
// and assign five separated elevations in a shuffled order. Stable during each round.
function arrangeStars(){
 const angles=[-32,-16+(Math.random()-.5)*5,(Math.random()-.5)*5,16+(Math.random()-.5)*5,32];
 const heights=[-.40,.04,.48,.92,1.36].map(y=>y+(Math.random()-.5)*.12);
 for(let i=heights.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[heights[i],heights[j]]=[heights[j],heights[i]]}
 // Keep the middle star clear of the start/status controls below.
 if(heights[2]<.04){let j=heights.findIndex((h,k)=>k!==2&&h>.48);[heights[2],heights[j]]=[heights[j],heights[2]]}
 starMounts.forEach((m,i)=>{let a=angles[i]*Math.PI/180;m.position.set(Math.sin(a)*starRadius,heights[i],-Math.cos(a)*starRadius);m.rotation.y=-a});
}
arrangeStars();
function setStar(i,on){starsMat[i].color.copy(on?new T.Color(0xfff7bc):new T.Color(starColors[i]).multiplyScalar(.32));stars[i].scale.setScalar(on?1.23:1);starHalos[i].visible=on;starRings[i].visible=on}
function resetStars(){stars.forEach((_,i)=>setStar(i,false));lit=-1}
function memoryText(t){change(memoryStatus,t,{size:75,bg:'#243b50'});$('#note').textContent=t}
function startMemory(){if(done[0]||station!==1)return;resetStars();cursor=0;flashIndex=0;sequence=Array.from({length:lengths[round]},()=>Math.floor(Math.random()*stars.length));phase='wait';deadline=performance.now()+850;startBtn.visible=false;memoryText('第 '+(round+1)+' / 2 題 · 看星星')}
function tickMemory(t){if(station!==1||dialogOpen||done[0]||t<deadline)return;if(phase==='wait'){lit=sequence[flashIndex];setStar(lit,true);phase='flash';deadline=t+1200}else if(phase==='flash'){resetStars();flashIndex++;phase='gap';deadline=t+500}else if(phase==='gap'){if(flashIndex<sequence.length){lit=sequence[flashIndex];setStar(lit,true);phase='flash';deadline=t+1200}else{phase='input';memoryText('換你了！ 0 / '+sequence.length)}}else if(phase==='tap'){resetStars();phase='input'}else if(phase==='advance'){resetStars();round++;arrangeStars();phase='next';startBtn.visible=true;change(startBtn,'▶ 下一題',{size:76,bg:'#356d64'});memoryText('準備第 '+(round+1)+' / 2 題')}else if(phase==='failed'){resetStars();phase='retry';arrangeStars();startBtn.visible=true;change(startBtn,'↻ 再試一次',{size:70,bg:'#356d64'});memoryText('再試一次，沒關係！')}}
function pressStar(i){if(phase!=='input'||done[0])return;setStar(i,true);if(sequence[cursor]!==i){phase='failed';deadline=performance.now()+450;memoryText('順序不一樣');return}cursor++;memoryText('答對 '+cursor+' / '+sequence.length);if(cursor===sequence.length){if(round===lengths.length-1){done[0]=true;phase='done';stars.forEach((_,j)=>setStar(j,true));memoryText('★ 挑戰完成！');update()}else{phase='advance';deadline=performance.now()+900;memoryText('★ 第 '+(round+1)+' 題成功！')}}else{phase='tap';deadline=performance.now()+150}}
back(r,1);
// V10: compare four mystery solids on an equal-arm balance and order them.
r=rooms[2];
const balanceBank=[[3,1,4,2],[2,4,1,3],[4,2,3,1],[1,3,2,4],[3,4,2,1]];
const shapeNames=['方塊','球體','圓柱','三角柱'];
let question=balanceBank[Math.floor(Math.random()*balanceBank.length)],firstBalance=true,chosenWeight=null,targetAngle=0;
let panIds=[null,null],panModels=[null,null],sortIds=[null,null,null,null],sortModels=[null,null,null,null],comparisons=new Set();
const workshopHelp=()=>makeInfo('天秤推理挑戰','從左邊選積木，放到天秤的任一端，比較誰比較重。\n可以一直換積木比較。最後到右邊，從輕到重排列四塊積木，再確認答案。');
let help2=null;
rounded(0,1.85,-3.4,6.75,3.45,.18,black,r,.14);
let balanceStatus=panel('選兩塊積木比較重量',0,3.13,-3.25,3.6,.36,r,{size:75,bg:'#243b50'});
const balance=new T.Group();balance.position.set(0,1.80,-2.8);r.add(balance);contact(r,0,-2.8,6.8,2.3);
rounded(0,-1.53,0,2.3,.22,.9,darkWood,balance,.06);cyl(0,-.82,0,.13,1.36,bronze,balance,.25,24);cyl(0,-1.38,0,.39,.10,gold,balance,.48,32);sphere(0,0,0,.19,gold,balance);
let beam=new T.Group();balance.add(beam);rounded(0,0,0,4.55,.14,.19,bronze,beam,.05);let pans=[];
function makePan(side){let mount=new T.Group();mount.position.set(side*2.03,0,0);beam.add(mount);let hanger=new T.Group();mount.add(hanger);let pan=new T.Group();pan.position.y=-.89;hanger.add(pan);cyl(0,0,0,.77,.10,bronze,pan,.64,40);cyl(0,.06,0,.70,.05,gold,pan,.70,40);for(let d of [-1,1])hanger.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(d*.59,-.83,0),new T.Vector3(0,-.07,0)]),new T.LineBasicMaterial({color:0xe7c58b})));pans.push({mount,hanger,pan});return pan}
const leftPan=makePan(-1),rightPan=makePan(1),panGroups=[leftPan,rightPan],panLabels=[];
const shapeColors=[0x69a4bd,0xdca56c,0x78b7a2,0xb694cd];
function weightBlock(n,p,x,y,z){let g=new T.Group();g.position.set(x,y,z);p.add(g);let mat=M(shapeColors[n],.13,.42);if(n===0)rounded(0,0,0,.52,.52,.52,mat,g,.045);else if(n===1)sphere(0,0,0,.29,mat,g);else if(n===2)cyl(0,0,0,.25,.55,mat,g,.25,32);else{let q=new T.Shape();q.moveTo(-.29,-.25);q.lineTo(.29,-.25);q.lineTo(0,.28);q.closePath();mesh(new T.ExtrudeGeometry(q,{depth:.40,bevelEnabled:true,bevelThickness:.025,bevelSize:.025,bevelSegments:2,steps:1}),mat,0,0,-.20,g)}return g}
function disposeWeight(g){if(!g)return;g.removeFromParent();g.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}})}
for(let i=0;i<2;i++){let p=panGroups[i];let slot=panel('＋ 放積木',0,.13,.65,.94,.30,p,{size:74,bg:'#356d64'});panLabels.push(slot);let area=mesh(new T.BoxGeometry(1.42,.9,.80),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),0,.46,0,p);hit(area,()=>placePan(i),2);hit(slot,()=>placePan(i),2)}
let choiceRack=new T.Group();choiceRack.position.set(-4.35,.94,.15);choiceRack.rotation.y=Math.PI/2;r.add(choiceRack);
rounded(0,0,0,4.15,.16,.87,darkWood,choiceRack,.06);contact(r,-4.35,.15,1.2,4.4);panel('待測積木',0,.98,.12,1.55,.32,choiceRack,{size:85});
let choiceBlocks=[],choiceBases=[];for(let n=0;n<4;n++){let x=(n-1.5)*.93;let base=rounded(x,.12,0,.79,.09,.69,navy,choiceRack,.04);let block=weightBlock(n,choiceRack,x,.44,0);choiceBlocks.push(block);choiceBases.push(base);hit(block,()=>selectWeight(n),2);hit(base,()=>selectWeight(n),2)}
// Sorting is a separate workstation, no overlap with the scale or object shelf.
let sortRack=new T.Group();sortRack.position.set(4.35,.98,.15);sortRack.rotation.y=-Math.PI/2;r.add(sortRack);
rounded(0,0,0,4.25,.16,.91,darkWood,sortRack,.06);contact(r,4.35,.15,1.2,4.5);
panel('由輕到重  →',0,1.02,.12,2.8,.33,sortRack,{size:85});let sortBases=[],sortLabels=[];
for(let j=0;j<4;j++){let x=(j-1.5)*.96;let base=rounded(x,.13,0,.82,.10,.76,navy,sortRack,.05);sortBases.push(base);let area=mesh(new T.BoxGeometry(.82,.75,.78),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}),x,.43,0,sortRack);hit(area,()=>placeSort(j),2);hit(base,()=>placeSort(j),2);let label=panel(j===0?'最輕':j===3?'最重':String(j+1),x,.16,.47,.74,.25,sortRack,{size:76});sortLabels.push(label);hit(label,()=>placeSort(j),2)}
let submit=panel('確認順序',0,1.43,.12,1.43,.33,sortRack,{size:80,bg:'#356d64'});hit(submit,checkSort,2);
let sortStatus=panel('先比較，再排列',0,1.82,.12,2.8,.26,sortRack,{size:77,bg:'#243b50'});
function balanceText(t){change(balanceStatus,t,{size:75,bg:'#243b50'});$('#note').textContent=t}
function sortText(t,ok=false){change(sortStatus,t,{size:75,bg:ok?'#356d64':'#243b50'});$('#note').textContent=t}
function refreshSelection(){choiceBlocks.forEach((p,j)=>p.scale.setScalar(j===chosenWeight?1.16:1));choiceBases.forEach((p,j)=>p.material=j===chosenWeight?jade:navy)}
function selectWeight(n){if(done[1])return;clearXRHelp();chosenWeight=n;showHeld(n);refreshSelection();balanceText('已選 '+shapeNames[n]+'，請放到天秤或排序台')}
function releaseSelection(){chosenWeight=null;clearHeld();refreshSelection()}
function renderPan(i){disposeWeight(panModels[i]);panModels[i]=panIds[i]===null?null:weightBlock(panIds[i],panGroups[i],0,.36,0);change(panLabels[i],panIds[i]===null?'＋ 放積木':'點選更換',{size:74,bg:'#356d64'})}
function placePan(i){if(done[1])return;if(chosenWeight===null){panIds[i]=null;renderPan(i);comparePans();return}if(panIds[1-i]===chosenWeight){panIds[1-i]=null;renderPan(1-i)}panIds[i]=chosenWeight;renderPan(i);releaseSelection();comparePans()}
function comparePans(){let [a,b]=panIds;let l=a===null?0:question[a],rr=b===null?0:question[b];targetAngle=Math.max(-.27,Math.min(.27,(l-rr)*.085));if(a!==null&&b!==null){comparisons.add([a,b].sort().join(':'));balanceText('觀察天秤哪一邊較低')}else balanceText('再放一塊積木比較')}
function renderSort(j){disposeWeight(sortModels[j]);sortModels[j]=sortIds[j]===null?null:weightBlock(sortIds[j],sortRack,(j-1.5)*.96,.45,0);sortBases[j].material=sortIds[j]===null?navy:jade}
function placeSort(j){if(done[1])return;if(chosenWeight===null){sortIds[j]=null;renderSort(j);sortText('已排列 '+sortIds.filter(n=>n!==null).length+' / 4');return}let old=sortIds.indexOf(chosenWeight);if(old!==-1&&old!==j){sortIds[old]=null;renderSort(old)}sortIds[j]=chosenWeight;renderSort(j);releaseSelection();sortText('已排列 '+sortIds.filter(n=>n!==null).length+' / 4')}
function checkSort(){if(done[1])return;if(sortIds.includes(null)){sortText('請放滿四個位置');return}if(comparisons.size===0){sortText('先用天秤比較重量');return}if(sortIds.every((n,i)=>i===0||question[sortIds[i-1]]<question[n])){done[1]=true;sortText('★ 排序成功！',true);balanceText('★ 挑戰完成！');update()}else sortText('順序還不正確，再比較看看')}
function resetBalance(){let others=balanceBank.filter(q=>q!==question);question=others[Math.floor(Math.random()*others.length)];panIds=[null,null];sortIds=[null,null,null,null];comparisons.clear();releaseSelection();for(let i=0;i<2;i++)renderPan(i);for(let j=0;j<4;j++)renderSort(j);targetAngle=0;beam.rotation.z=0;tickBalance();balanceText('選兩塊積木比較重量');sortText('先比較，再排列')}
function tickBalance(){beam.rotation.z+=(targetAngle-beam.rotation.z)*.10;pans.forEach(p=>p.hanger.rotation.z=-beam.rotation.z)}
back(r,2);
// V12: spatial rotation puzzle. Three solid tiles, each rotated in 90-degree steps.
// Every target is built from the same polycube geometry as its corresponding piece.
r=rooms[3];const puzzleRoom=r;let firstPuzzle=true,puzzleSelected=null,puzzlePlaced=[false,false,false],puzzleRot=[0,0,0],puzzleFlip=[false,false,false],puzzleGoal=[0,0,0],puzzleGoalFlip=[false,false,false],puzzleModels=[],puzzleTargets=[],puzzleButtons=[];
const puzzleShapes=[[[0,0],[1,0],[0,1]],[[0,0],[1,0],[2,0],[1,1]],[[0,0],[1,0],[1,1],[2,1]]];
const puzzleColors=[0x72b5a4,0xe2b46f,0xa698db],puzzleNames=['L 形','T 形','階梯形'];
const puzzleHelp=()=>makeInfo('立體拼圖','選擇下方的立體積木，按旋轉或翻面按鈕改變方向，再點上方相同形狀的輪廓放入。\n完成三塊拼圖即可過關。');
const puzzleBoard=new T.Group();puzzleBoard.position.set(0,2.05,-2.65);r.add(puzzleBoard);
rounded(0,-.13,-.25,6.35,3.68,.30,black,puzzleBoard,.14);rounded(0,-.13,-.43,6.55,3.87,.18,bronze,puzzleBoard,.16);
const puzzleStatus=panel('選一塊積木',0,1.34,.01,3.8,.30,puzzleBoard,{size:83,bg:'#243b50'});
function shapeCells(i){let cells=puzzleShapes[i];let mx=(Math.min(...cells.map(c=>c[0]))+Math.max(...cells.map(c=>c[0])))/2,my=(Math.min(...cells.map(c=>c[1]))+Math.max(...cells.map(c=>c[1])))/2;return cells.map(([x,y])=>[x-mx,y-my])}
function puzzleShape(i,parent,x,y,z,ghost=false){let g=new T.Group();g.position.set(x,y,z);parent.add(g);let mat=ghost?new T.MeshBasicMaterial({color:0x394f63}):M(puzzleColors[i],.12,.36);for(let [a,b] of shapeCells(i)){let q=rounded(a*.39,b*.39,0,.38,.38,ghost?.035:.30,mat,g,.027);if(ghost){let edges=new T.LineSegments(new T.EdgesGeometry(q.geometry),new T.LineBasicMaterial({color:0xd2bb86}));q.add(edges)}}return g}
const puzzleX=[-2.02,0,2.02];
for(let i=0;i<3;i++){let x=puzzleX[i];rounded(x,.53,-.07,1.83,1.45,.09,navy,puzzleBoard,.07);let target=puzzleShape(i,puzzleBoard,x,.53,.035,true);puzzleTargets.push(target);let area=mesh(new T.PlaneGeometry(1.75,1.38),new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}),x,.53,.32,puzzleBoard);hit(area,()=>placePuzzle(i),3);
let model=puzzleShape(i,puzzleBoard,x,-.66,.12);puzzleModels.push(model);hit(model,()=>choosePuzzle(i),3);let pick=panel(puzzleNames[i],x,-1.26,.05,1.48,.26,puzzleBoard,{size:77});puzzleButtons.push(pick);hit(pick,()=>choosePuzzle(i),3)}
const rotateBtn=panel('↻ 旋轉 90°',-1.05,-1.77,.04,1.78,.36,puzzleBoard,{size:78,bg:'#356d64'});hit(rotateBtn,()=>rotatePuzzle(1),3);
const reverseBtn=panel('⇄ 翻面',1.05,-1.77,.04,1.78,.36,puzzleBoard,{size:76,bg:'#356d64'});hit(reverseBtn,flipPuzzle,3);
function puzzleText(t){change(puzzleStatus,t,{size:80,bg:'#243b50'});$('#note').textContent=t}
function puzzleSelection(){puzzleModels.forEach((o,i)=>{o.visible=!puzzlePlaced[i];o.scale.setScalar(i===puzzleSelected?1.13:1);o.rotation.z=puzzleRot[i]*Math.PI/2;o.scale.x*=puzzleFlip[i]?-1:1;change(puzzleButtons[i],puzzlePlaced[i]?'✓ 完成':puzzleNames[i],{size:77,bg:puzzlePlaced[i]||i===puzzleSelected?'#356d64':'#17283e'})})}
function choosePuzzle(i){if(done[2]||puzzlePlaced[i])return;puzzleSelected=i;puzzleSelection();puzzleText('已選 '+puzzleNames[i]+'，旋轉或翻面後放入輪廓')}
function rotatePuzzle(d){if(done[2]||puzzleSelected===null){if(!done[2])puzzleText('請先選一塊積木');return}let i=puzzleSelected;puzzleRot[i]=(puzzleRot[i]+d+4)%4;puzzleSelection()}
function flipPuzzle(){if(done[2]||puzzleSelected===null){if(!done[2])puzzleText('請先選一塊積木');return}let i=puzzleSelected;puzzleFlip[i]=!puzzleFlip[i];puzzleSelection()}
function puzzleSignature(i,rot,flip){let cells=shapeCells(i).map(([x,y])=>{if(flip)x=-x;for(let k=0;k<rot;k++)[x,y]=[-y,x];return [x,y]});return cells.map(c=>c.join(',')).sort().join(';')}
function placePuzzle(i){if(done[2]||puzzlePlaced[i])return;if(puzzleSelected!==i){puzzleText('請選擇對應形狀');return}if(puzzleSignature(i,puzzleRot[i],puzzleFlip[i])!==puzzleSignature(i,puzzleGoal[i],puzzleGoalFlip[i])){puzzleText('方向還不一樣，再旋轉看看');return}puzzlePlaced[i]=true;puzzleSelected=null;puzzleTargets[i].visible=false;let fit=puzzleShape(i,puzzleBoard,puzzleX[i],.53,.14);fit.rotation.z=puzzleGoal[i]*Math.PI/2;fit.scale.x=puzzleGoalFlip[i]?-1:1;puzzleTargets[i].userData.fit=fit;puzzleSelection();if(puzzlePlaced.every(Boolean)){done[2]=true;puzzleText('★ 拼圖完成！');update()}else puzzleText('完成 '+puzzlePlaced.filter(Boolean).length+' / 3')}
function resetPuzzle(){puzzleSelected=null;puzzlePlaced=[false,false,false];puzzleRot=[0,0,0];puzzleFlip=[false,false,false];puzzleGoalFlip=[false,false,true];puzzleGoal=Array.from({length:3},(_,i)=>i===2?1:1+Math.floor(Math.random()*3));puzzleTargets.forEach((o,i)=>{if(o.userData.fit){let f=o.userData.fit;f.removeFromParent();f.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});delete o.userData.fit}o.visible=true;o.rotation.z=puzzleGoal[i]*Math.PI/2;o.scale.x=puzzleGoalFlip[i]?-1:1});puzzleSelection();puzzleText('選一塊積木')}
resetPuzzle();
function update(){if(station>0&&done[station-1])beginSuccess(station)}
function go(i){consoleNeedsAnchor=true;clearSuccess();closeInfo();clearXRHelp();clearHeld();setMenu(false);station=i;rooms.forEach((room,n)=>room.visible=n===i);if(ceilingConsoles[i])ceilingConsoles[i].visible=true;rig.position.set(i*24,0,i===1?1.75:i===2?2.35:i===3?2.2:4.4);yaw=0;pitch=0;rig.rotation.y=0;if(!renderer.xr.isPresenting)camera.rotation.set(0,0,0);keys.clear();$('#note').textContent=['點選展台開始探索，轉身可看學生作品。','觀察星星，記住順序。','選積木比較重量，再由輕到重排序。','旋轉積木，放入相符輪廓。'][i];if(i===1&&!done[0]){if(firstMemory){firstMemory=false;if(!renderer.xr.isPresenting)memoryHelp();else memoryText('看星星亮起的順序，按開始')}else if(!['idle','retry','next'].includes(phase)){resetStars();phase='idle';startBtn.visible=true;change(startBtn,'▶ 開始',{size:76,bg:'#356d64'});memoryText('準備好了？')}}if(i===2&&!done[1]&&firstBalance){firstBalance=false;if(!renderer.xr.isPresenting)workshopHelp()}if(i===2&&chosenWeight!==null&&!done[1])showHeld(chosenWeight);if(i===3&&firstPuzzle){firstPuzzle=false;if(!renderer.xr.isPresenting)puzzleHelp()}}

const keys=new Set();addEventListener('keydown',e=>{if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)){e.preventDefault();keys.add(e.code)}});addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>keys.clear());addEventListener('keydown',e=>{if(e.code==='Escape')closeInfo()});
let movePad=document.createElement('div');movePad.style.cssText='position:fixed;left:12px;bottom:110px;display:grid;grid-template-columns:repeat(3,42px);gap:5px;touch-action:none;z-index:2';for(let [txt,key] of [['',''],['↑','KeyW'],['',''],['←','KeyA'],['↓','KeyS'],['→','KeyD']]){let el=document.createElement(key?'button':'span');el.textContent=txt;if(key){el.style.padding='10px';el.setAttribute('aria-label',key);el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);keys.add(key)};el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>keys.delete(key)}movePad.append(el)}document.body.append(movePad);
const obstacles=[[[-3.05,-2,.95],[0,-2,.95],[3.05,-2,.95]], [[0,-2.5,0,2.5,.42]], [[0,-2.8,0,2.7,.5],[-4.35,.15,0,.58,2.2],[4.35,.15,0,.58,2.25]],[[0,-2.65,0,3.3,.55]]];function valid(x,z){if(Math.abs(x)>6.05||Math.abs(z)>6.05)return false;return !obstacles[station].some(([a,b,c,w,h])=>w?Math.abs(x-a)<w&&Math.abs(z-b)<h:Math.hypot(x-a,z-b)<c)}
let smoothMove=false;let last=0;function locomotion(t){let dt=Math.min(.05,(t-last)/1000||0);last=t;if(dialogOpen||menuOpen||successGroup)return;let f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),v=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);if(renderer.xr.isPresenting){if(!smoothMove)return;let src=Array.from(renderer.xr.getSession()?.inputSources||[]).find(x=>x.handedness==='left'&&x.gamepad);let ax=src?.gamepad?.axes;if(ax){let a=ax.length>=4?ax.slice(2,4):ax;if(Math.abs(a[0])>.25)v=a[0];if(Math.abs(a[1])>.25)f=-a[1]}}if(!f&&!v)return;let cam=renderer.xr.isPresenting?renderer.xr.getCamera():camera,dir=new T.Vector3();cam.getWorldDirection(dir);dir.y=0;if(dir.lengthSq()<.001)return;dir.normalize();let side=new T.Vector3(-dir.z,0,dir.x),step=dir.multiplyScalar(f).addScaledVector(side,v);if(step.length()>1)step.normalize();step.multiplyScalar(dt*(renderer.xr.isPresenting?.85:1.7));let x=rig.position.x-station*24,z=rig.position.z;if(valid(x+step.x,z))rig.position.x+=step.x;if(valid(rig.position.x-station*24,z+step.z))rig.position.z+=step.z}
for(let i=0;i<4;i++){let room=rooms[i];for(let [x,z] of (i===1?[[0,1.75]]:i===2?[[-3.0,.15],[3.0,.15],[0,4.8],[0,2.35]]:[[-3.2,3.4],[3.2,3.4],[-3.2,-.1],[3.2,-.1],[0,4.8]])){if(!(()=>{let old=station;station=i;let ok=valid(x,z);station=old;return ok})())continue;let ring=tor(x,.045,z,.42,.035,jade,room);ring.rotation.x=-Math.PI/2;let disk=cyl(x,.026,z,.38,.018,new T.MeshBasicMaterial({color:0x73b8a5,transparent:true,opacity:.22}),room);let jump=()=>{rig.position.x=i*24+x;rig.position.z=z;consoleNeedsAnchor=true};hit(ring,jump,i);hit(disk,jump,i)}}
// VR controls are world-space, interactive from either controller and present in every room.
let xrMenu=null,menuToggle=null,menuConfirm=null,menuOpen=false;
const menuButtons=[],ceilingConsoles=[];let consoleNeedsAnchor=true;
function refreshMoveLabel(){if(menuToggle)change(menuToggle,smoothMove?'搖桿移動：開啟':'搖桿移動：關閉',{size:75,bg:smoothMove?'#356d64':'#243b50'})}
function toggleMovement(){smoothMove=!smoothMove;keys.clear();refreshMoveLabel()}
function setMenu(open){menuOpen=open;if(xrMenu)xrMenu.visible=renderer.xr.isPresenting&&open;if(menuConfirm)menuConfirm.visible=false;if(ceilingConsoles[station])ceilingConsoles[station].visible=!open&&!xrHelp}
function requestReset(){if(menuConfirm){menuConfirm.visible=true}}
function resetGameInVR(){clearSuccess();smoothMove=false;keys.clear();closeInfo();clearXRHelp();clearHeld();setMenu(false);done[0]=false;done[1]=false;done[2]=false;round=0;sequence=[];cursor=0;phase='idle';deadline=0;flashIndex=0;resetStars();arrangeStars();startBtn.visible=true;change(startBtn,'▶ 開始',{size:76,bg:'#356d64'});memoryText('準備好了？');firstMemory=true;firstBalance=true;firstPuzzle=true;resetBalance();resetPuzzle();update();refreshMoveLabel();go(0)}
async function exitVR(){let session=renderer.xr.getSession();if(session)try{await session.end()}catch(e){$('#note').textContent='請使用頭戴裝置的系統選單離開 VR。'}}
function addMenuButton(text,x,y,w,callback,bg='#243b50',parent=xrMenu){let p=panel(text,x,y,.015,w,.33,parent,{size:79,bg});hit(p,callback,-1);return p}
function buildVRMenu(){xrMenu=new T.Group();scene.add(xrMenu);let base=mesh(new T.PlaneGeometry(2.05,1.93),new T.MeshBasicMaterial({color:0x101e2c}),0,-.12,-.025,xrMenu);panel('探索館選單',0,.67,.015,1.88,.28,xrMenu,{size:80});addMenuButton('返回主展館',0,.29,1.82,()=>{setMenu(false);go(0)});menuToggle=addMenuButton('搖桿移動：關閉',0,-.10,1.82,toggleMovement);addMenuButton('重新開始',-.47,-.50,.88,requestReset,'#5c4b39');addMenuButton('退出 VR',.47,-.50,.88,()=>{setMenu(false);exitVR()},'#5c4b39');addMenuButton('關閉選單',0,-.87,1.82,()=>setMenu(false),'#356d64');menuConfirm=new T.Group();menuConfirm.position.set(0,0,.075);xrMenu.add(menuConfirm);mesh(new T.PlaneGeometry(1.96,1.17),new T.MeshBasicMaterial({color:0x172c39}),0,-.05,0,menuConfirm);panel('清除進度，重新開始？',0,.27,.015,1.82,.29,menuConfirm,{size:70});addMenuButton('確定',-.46,-.17,.83,resetGameInVR,'#795143',menuConfirm);addMenuButton('取消',.46,-.17,.83,()=>menuConfirm.visible=false,'#356d64',menuConfirm);menuConfirm.visible=false;xrMenu.visible=false;
 // A single suspended, downward-facing console per room.
 for(let i=0;i<4;i++){let group=new T.Group();group.position.set(0,3.65,-3.5);group.rotation.x=Math.PI/7;group.scale.setScalar(.608);rooms[i].add(group);ceilingConsoles.push(group);let backdrop=mesh(new T.PlaneGeometry(3.75,2.15),new T.MeshBasicMaterial({color:0x132436}),0,0,-.02,group);
 panel('探索館控制台',0,.83,.02,3.5,.30,group,{size:83,bg:'#294557'});
 let btn=(text,x,y,w,fn)=>{let p=panel(text,x,y,.03,w,.34,group,{size:82,bg:'#294557'});hit(p,fn,i);return p};
 btn('遊戲選單',-.92,.35,1.66,()=>{if(renderer.xr.isPresenting)openXRMenu();else makeInfo('遊戲選單','使用下方選單切換關卡，或重新開始。')});
 btn(i===0?'返回起點':'返回主展館',.92,.35,1.66,()=>go(0));
 btn(i===2?'前往天秤中央':'回到遊戲中央',-.92,-.10,1.66,()=>{if(i===2)middleJump();else{rig.position.set(i*24,0,i===1?1.75:i===3?2.2:4.4);consoleNeedsAnchor=true;keys.clear()}});
 btn('玩法說明',.92,-.10,1.66,()=>{if(i===1)memoryHelp();else if(i===2)workshopHelp();else if(i===3)puzzleHelp();else makeInfo('莒優探索館','點選展台進入挑戰。')});
 panel(i===1?'觀察星星，再依順序點選':i===2?'比較積木重量，再由輕到重排序':i===3?'選擇積木、旋轉或翻面、放入輪廓':'點選展台開始探索',0,-.63,.03,3.5,.34,group,{size:82,bg:'#243b50'});layerUI(group,130);
 }layerUI(xrMenu,150);layerUI(menuConfirm,160);
}
function anchorConsole(){let g=ceilingConsoles[station];if(!g)return;let pos=new T.Vector3(rig.position.x,1.55,rig.position.z);if(renderer.xr.isPresenting){let pose=null;try{pose=xrFrame?.getViewerPose(renderer.xr.getReferenceSpace())}catch{}if(!pose)return;rig.updateWorldMatrix(true,false);let m=new T.Matrix4().fromArray(pose.transform.matrix).premultiply(rig.matrixWorld);let eye=new T.Vector3().setFromMatrixPosition(m);if(Number.isFinite(eye.y)&&eye.y>.4&&eye.y<2.5)pos.y=eye.y;pos.x=eye.x;pos.z=eye.z}else{camera.getWorldPosition(pos)}// Anchor toward the room's front, independent of the direction of the head during entry.
let p=pos.clone().add(new T.Vector3(0,2.0*Math.sqrt(3),-2.0));g.position.set(p.x-station*24,p.y,p.z);g.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(pos,p,new T.Vector3(0,1,0)));g.visible=!menuOpen&&!xrHelp;g.traverse(o=>{if(o.isMesh){o.frustumCulled=false;o.material.side=T.FrontSide}});consoleNeedsAnchor=false}
function openXRMenu(){if(!renderer.xr.isPresenting)return;clearXRHelp();rig.updateWorldMatrix(true,true);let cam=renderer.xr.getCamera(),pos=new T.Vector3(),dir=new T.Vector3();let pose=null;try{pose=xrFrame?.getViewerPose(renderer.xr.getReferenceSpace())}catch{}if(pose){let m=new T.Matrix4().fromArray(pose.transform.matrix).premultiply(rig.matrixWorld);pos.setFromMatrixPosition(m);dir.set(0,0,-1).transformDirection(m)}else{cam.getWorldPosition(pos);cam.getWorldDirection(dir)}dir.y=0;if(dir.lengthSq()<.01)dir.set(0,0,-1);dir.normalize();xrMenu.position.copy(pos).addScaledVector(dir,2.0);xrMenu.position.y+=2.0*Math.sqrt(3);xrMenu.scale.setScalar(.704);xrMenu.lookAt(pos);setMenu(true);refreshMoveLabel()}
// Secondary face button (B/Y) provides a recovery route if the player is facing away from the console.
let menuButtonWasDown=false;
function pollMenuShortcut(){if(!renderer.xr.isPresenting){menuButtonWasDown=false;return}let pressed=Array.from(renderer.xr.getSession()?.inputSources||[]).some(src=>src.gamepad?.buttons?.[5]?.pressed);if(pressed&&!menuButtonWasDown&&!successGroup){if(menuOpen)setMenu(false);else if(xrHelp)clearXRHelp();else openXRMenu()}menuButtonWasDown=pressed}
function setXRUI(on){menuButtons.forEach(b=>b.visible=on);if(!on)setMenu(false)}
buildVRMenu();
// Direct teleport button and floor marker in front of the balance; never land on the model.
const middleJump=()=>{rig.position.set(48,0,1.70);consoleNeedsAnchor=true;keys.clear();setMenu(false)};
let middleMark=tor(0,.048,1.70,.62,.045,jade,rooms[2]);middleMark.rotation.x=-Math.PI/2;let middleDisk=cyl(0,.024,1.70,.55,.018,new T.MeshBasicMaterial({color:0x73b8a5,transparent:true,opacity:.25}),rooms[2]);hit(middleMark,middleJump,2);hit(middleDisk,middleJump,2);

// V14: brief celebration and a world-anchored result menu at a comfortable distance.
let successGroup=null,successActions=[],successParticles=[],successReady=false,successStart=0,successRoom=0,successPending=0;
const successNames=['星光記憶','天秤推理','立體拼圖'];
function clearSuccess(){successPending=0;successReady=false;successActions=[];successParticles=[];if(successGroup){scene.remove(successGroup);successGroup.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose()}});successGroup=null}}
function replayChallenge(i){clearSuccess();done[i-1]=false;if(i===1){round=0;sequence=[];cursor=0;phase='idle';deadline=0;flashIndex=0;resetStars();arrangeStars();startBtn.visible=true;change(startBtn,'▶ 開始',{size:76,bg:'#356d64'});memoryText('準備好了？');firstMemory=false}else if(i===2){resetBalance();firstBalance=false}else if(i===3){resetPuzzle();firstPuzzle=false}go(i)}
function beginSuccess(i){clearSuccess();clearXRHelp();setMenu(false);keys.clear();successPending=i;}
function viewerAnchor(){rig.updateWorldMatrix(true,true);let pos=new T.Vector3(),dir=new T.Vector3(0,0,-1),pose=null;if(renderer.xr.isPresenting){try{pose=xrFrame?.getViewerPose(renderer.xr.getReferenceSpace())}catch{}if(pose){let m=new T.Matrix4().fromArray(pose.transform.matrix).premultiply(rig.matrixWorld);pos.setFromMatrixPosition(m);dir.transformDirection(m)}else{let cam=renderer.xr.getCamera();cam.getWorldPosition(pos);cam.getWorldDirection(dir)}}else{camera.getWorldPosition(pos);camera.getWorldDirection(dir)}dir.y=0;if(dir.lengthSq()<.01)dir.set(0,0,-1);dir.normalize();return {pos,dir}}
function createSuccess(i,t){successRoom=i;successGroup=new T.Group();scene.add(successGroup);let {pos,dir}=viewerAnchor();successGroup.position.copy(pos).addScaledVector(dir,3.35);successGroup.position.y=pos.y+.04;successGroup.lookAt(pos);let g=successGroup;
let back=mesh(new T.PlaneGeometry(2.95,1.88),new T.MeshBasicMaterial({color:0x142738}),0,0,-.03,g);let title=panel('恭喜過關！',0,.58,.01,2.66,.46,g,{size:115,bg:'#356d64',fg:'#fff3c8'});panel(successNames[i-1]+'　挑戰成功',0,.08,.01,2.56,.34,g,{size:91,bg:'#243b50'});
const actions=[['再玩一次',()=>replayChallenge(i)],['回到大廳',()=>go(0)],[renderer.xr.isPresenting?'退出 VR':'關閉',()=>{clearSuccess();if(renderer.xr.isPresenting)exitVR();else go(0)}]];
for(let j=0;j<actions.length;j++){let [name,fn]=actions[j];let p=panel(name,(j-1)*.88,-.57,.02,.82,.38,g,{size:77,bg:j===0?'#356d64':'#294557'});p.userData.action=fn;p.visible=false;successActions.push(p)}
for(let j=0;j<36;j++){let a=j*2.399963;let mat=new T.MeshBasicMaterial({color:[0xf4cf87,0x73b8a5,0xfff8eb,0xb6a3df][j%4],transparent:true,opacity:1,toneMapped:false});let m=mesh(new T.BoxGeometry(.055,.055,.055),mat,0,0,.04,g);successParticles.push({m,a,r:.7+(j%7)*.15})}
g.traverse(o=>{if(o.isMesh){o.material.depthTest=false;o.material.depthWrite=false;o.material.transparent=true;o.renderOrder=o===back?190:191}});successStart=t;successReady=false;}
function tickSuccess(t){if(successPending){let i=successPending;successPending=0;if(station===i)createSuccess(i,t)}if(!successGroup)return;let elapsed=t-successStart,k=Math.min(1,elapsed/1050);for(let {m,a,r} of successParticles){m.position.set(Math.cos(a)*r*k,Math.sin(a)*r*k+.15,.07);m.rotation.set(k*3,a,k*4);m.material.opacity=1-k;m.visible=k<1}if(elapsed>=1100&&!successReady){successReady=true;successActions.forEach(o=>o.visible=true)}}
let ray=new T.Raycaster();
function visibleTarget(o){for(let p=o;p;p=p.parent)if(!p.visible)return false;return true}
function actionAncestor(o){for(let p=o;p;p=p.parent)if(p.userData.action)return p;return null}
function targetHit(list,origin,dir,recursive=true){
 ray.set(origin,dir);let best=null;
 const accept=(o,d,point)=>{let action=actionAncestor(o);if(!action||!visibleTarget(o)||d<.015||d>18)return;if(!best||d<best.distance)best={object:action,distance:d,point};};
 for(let o of list){if(!visibleTarget(o))continue;
 // Plane buttons are selected by their actual local rectangle, with a 7% tolerance.
 if(o.geometry?.type==='PlaneGeometry'&&o.userData.action){let inv=new T.Matrix4().copy(o.matrixWorld).invert();let lo=origin.clone().applyMatrix4(inv),ld=dir.clone().transformDirection(inv);if(Math.abs(ld.z)>1e-6){let k=-lo.z/ld.z;if(k>=0){let p=lo.clone().addScaledVector(ld,k),w=o.geometry.parameters.width,h=o.geometry.parameters.height;if(Math.abs(p.x)<=w*.535&&Math.abs(p.y)<=h*.535){p.applyMatrix4(o.matrixWorld);accept(o,p.distanceTo(origin),p)}}}continue;}
 for(let h of ray.intersectObject(o,recursive)){if(visibleTarget(h.object))accept(h.object,h.distance,h.point);}
 }return best;
}
function resolveHit(origin,dir){
 if(successGroup)return successReady?targetHit(successActions,origin,dir,false):null;
 if(menuOpen&&xrMenu?.visible)return targetHit((menuConfirm.visible?menuConfirm:xrMenu).children.filter(o=>o.userData.action),origin,dir,false);
 if(dialogOpen&&!floating)return null;
 if(floating)return targetHit([floating],origin,dir,true);
 if(xrHelp)return targetHit(xrHelp.children.filter(o=>o.userData.action),origin,dir,false);
 let consoleGroup=ceilingConsoles[station];if(consoleGroup?.visible){let h=targetHit(consoleGroup.children.filter(o=>o.userData.action),origin,dir,false);if(h)return h}
 return targetHit(active().map(t=>t.o),origin,dir,true);
}
function cast(origin,dir){scene.updateMatrixWorld(true);let h=resolveHit(origin,dir);if(h)h.object.userData.action();return h}
let mouse=new T.Vector2(),start=null;renderer.domElement.addEventListener('pointerdown',e=>{start={x:e.clientX,y:e.clientY,lastX:e.clientX,lastY:e.clientY,drag:false};renderer.domElement.setPointerCapture(e.pointerId)});renderer.domElement.addEventListener('pointermove',e=>{if(!start||renderer.xr.isPresenting||dialogOpen)return;if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>6)start.drag=true;if(start.drag){yaw-=(e.clientX-start.lastX)*.004;pitch=Math.max(-1.1,Math.min(1.1,pitch-(e.clientY-start.lastY)*.004));camera.rotation.set(pitch,yaw,0,'YXZ')}start.lastX=e.clientX;start.lastY=e.clientY});renderer.domElement.addEventListener('pointerup',e=>{if(start&&!start.drag){mouse.set(e.clientX/innerWidth*2-1,-e.clientY/innerHeight*2+1);ray.setFromCamera(mouse,camera);cast(ray.ray.origin.clone(),ray.ray.direction.clone())}start=null});renderer.domElement.addEventListener('pointercancel',()=>start=null);
const xrControllers=[];let xrFrame=null,lastXRAction=-Infinity;
const aimMat=new T.LineBasicMaterial({color:0x8fffe5,depthTest:false,depthWrite:false,transparent:true});
const aimHitMat=new T.LineBasicMaterial({color:0xffd788,depthTest:false,depthWrite:false,transparent:true});
function controllerRay(c,frame,src){
 let origin=new T.Vector3(),dir=new T.Vector3(0,0,-1),pose=null;
 try{if(frame&&src?.targetRaySpace)pose=frame.getPose(src.targetRaySpace,renderer.xr.getReferenceSpace())}catch{}
 if(pose){rig.updateWorldMatrix(true,false);let m=new T.Matrix4().fromArray(pose.transform.matrix).premultiply(rig.matrixWorld);origin.setFromMatrixPosition(m);dir.transformDirection(m)}
 else{c.updateWorldMatrix(true,false);origin.setFromMatrixPosition(c.matrixWorld);dir.transformDirection(c.matrixWorld)}
 return {origin,dir};
}
function xrAction(c,e){
 if(!renderer.xr.isPresenting||!c.userData.inputSource)return;let now=performance.now();if(now-lastXRAction<90)return;lastXRAction=now;
 const src=c.userData.inputSource,frame=e?.frame||xrFrame||renderer.xr.getFrame?.();
 const {origin,dir}=controllerRay(c,frame,src);cast(origin,dir);
}
function buildGrip(grip){
 const bodyMat=new T.MeshStandardMaterial({color:0xe4e6df,roughness:.48}),darkMat=new T.MeshStandardMaterial({color:0x27343e,roughness:.65});
 let g=new T.Group();grip.add(g);
 // Lightweight local controller model; no external assets or device-specific download.
 let handle=new T.Mesh(new T.CapsuleGeometry(.026,.075,5,12),bodyMat);handle.rotation.x=.27;handle.position.set(0,-.035,.018);g.add(handle);
 let face=new T.Mesh(new T.CylinderGeometry(.043,.034,.018,24),darkMat);face.rotation.x=-Math.PI/2;face.position.set(0,.018,-.022);g.add(face);
 let ring=new T.Mesh(new T.TorusGeometry(.052,.005,8,32),bodyMat);ring.rotation.x=-Math.PI/5;ring.position.set(0,.037,-.064);g.add(ring);
 for(let [x,y] of [[-.014,.013],[.014,.013]]){let p=new T.Mesh(new T.SphereGeometry(.008,12,8),bodyMat);p.position.set(x,y,-.035);g.add(p)}
 let hint=panel('B / Y  選單・退出 VR',0,.075,.025,.19,.038,g,{size:95,bg:'#294557'});hint.material.depthTest=false;hint.material.depthWrite=false;hint.material.transparent=true;hint.material.side=T.DoubleSide;hint.renderOrder=220;
 return {g,hint};
}
for(let i=0;i<2;i++){
 let c=renderer.xr.getController(i),grip=renderer.xr.getControllerGrip(i);rig.add(c,grip);
 let model=buildGrip(grip);model.g.visible=false;
 let line=new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(),new T.Vector3(0,0,-1)]),aimMat);line.frustumCulled=false;line.renderOrder=230;line.visible=false;scene.add(line);
 let dot=new T.Mesh(new T.SphereGeometry(.022,12,8),new T.MeshBasicMaterial({color:0xffd788,depthTest:false,depthWrite:false,transparent:true}));dot.renderOrder=231;dot.visible=false;scene.add(dot);
 let record={c,grip,model,line,dot};xrControllers.push(record);
 c.addEventListener('connected',e=>{c.userData.inputSource=e.data;model.g.visible=e.data.targetRayMode==='tracked-pointer'});
 c.addEventListener('disconnected',()=>{c.userData.inputSource=null;model.g.visible=false;line.visible=false;dot.visible=false});
 c.addEventListener('selectstart',e=>xrAction(c,e));c.addEventListener('squeezestart',e=>xrAction(c,e));
}
function updateControllerAim(frame){
 scene.updateMatrixWorld(true);
 for(let {c,line,dot,model} of xrControllers){
 let src=c.userData.inputSource;if(!renderer.xr.isPresenting||!src||!c.visible){line.visible=false;dot.visible=false;continue}
 let {origin,dir}=controllerRay(c,frame,src),h=resolveHit(origin,dir);let len=h?h.distance:8;
 line.position.copy(origin);line.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),dir);line.scale.set(1,1,len);line.material=h?aimHitMat:aimMat;line.visible=true;
 dot.visible=!!h;if(h)dot.position.copy(h.point);
 // Make the hint face the viewer without changing the controller's tracked pose.
 let eye=viewerAnchor().pos;model.hint.lookAt(eye);
 }
}
$('#help').onclick=()=>{if(dialogOpen){closeInfo();return}if(station===0)makeInfo('莒優探索館','點選展台，開始任務。\n方向鍵移動，拖曳環顧四周。');else if(station===1)memoryHelp();else if(station===2)workshopHelp();else puzzleHelp()};
$('#vr').onclick=async()=>{try{if(!navigator.xr||!await navigator.xr.isSessionSupported('immersive-vr'))throw Error('此瀏覽器不支援沉浸式 VR，請使用 Quest Browser。');let s=await navigator.xr.requestSession('immersive-vr',{optionalFeatures:['local-floor','bounded-floor']});closeInfo();clearXRHelp();await renderer.xr.setSession(s);consoleNeedsAnchor=true;smoothMove=false;setXRUI(true);camera.position.set(0,0,0);s.addEventListener('end',()=>{clearSuccess();smoothMove=false;setXRUI(false);clearXRHelp();clearHeld();camera.position.set(0,1.55,0);go(station);if(pendingWork!==null){let i=pendingWork;pendingWork=null;showWorkLink(i)}})}catch(e){$('#note').textContent=e.message}};document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go));$('#reset').onclick=()=>{if(window.confirm('清除進度，重新開始？'))resetGameInVR()};addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});go(0);$('#loading').remove();renderer.setAnimationLoop((t,frame)=>{xrFrame=frame||null;if(consoleNeedsAnchor)anchorConsole();pollMenuShortcut();tickSuccess(t);locomotion(t);tickMemory(t);if(station===2)tickBalance();updateControllerAim(xrFrame);renderer.render(scene,camera)});
