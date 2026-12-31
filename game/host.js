import {figure} from "./figures.js";
export const schema = { count: "u16", split: "u16" };
export const local = true;
const relief=new Float32Array(359409*16);
let cursor=relief.length*0,section=relief.length*0,restored=relief.length===0;
on("gpu",()=>{cursor=0;section=0;restored=false});
const sink={vertex(x,y,z,nx,ny,nz,r,g,b,ao,part,bone,emit){let i=cursor;cursor+=16;relief[i]=x;relief[i+1]=y;relief[i+2]=z;relief[i+4]=nx;relief[i+5]=ny;relief[i+6]=nz;relief[i+8]=r;relief[i+9]=g;relief[i+10]=b;relief[i+11]=ao;relief[i+12]=part;relief[i+13]=bone;relief[i+14]=emit}};
on("frame",()=>{if(section>=67){if(!restored){gpu.writeBuffer(relief);restored=true}return}const begin=cursor;figure(sink,section++);gpu.writeBuffer(relief,begin,cursor-begin)});
// Only the miner exceeds one segment. Its 29,592 vertices divide into
// three whole-triangle segments, all sharing the same pose and animation.
export const vertexCount = 9864;
export const instances = "host_count";
export const bounds = 24;
export const buffers = { dolls: new Float32Array(272 * 16), foundryData: relief };
export const shader = `
struct Carved { at:vec3f, facet:vec3f, enamel:vec4f, mark:vec3f }
var<storage,read> foundryData:array<Carved>;
struct Doll { pose:vec4f, info:vec4f, anim:vec4f, aim:vec4f }
var<storage,read> dolls:array<Doll>;
struct VertexOutput { at:vec3f, pigment:vec3f, mask:vec3f }
fn vertex(raw:VertexInput,thing:Thing,slot:u32)->VertexOutput {
 let rowBase=min(slot,u32(host_split(thing)));
 let minerSlot=slot-rowBase;
 let i=rowBase+minerSlot/3u;
 let segmentOffset=(minerSlot%3u)*${vertexCount}u;
 let unit=u32(dolls[i].info.x);
 let family=u32(dolls[i].aim.y);
 let wolf=family==1u&&unit<6u;let stone=family==2u&&unit<6u;
 let evolved=dolls[i].info.y>0.;
 var index=select(unit,unit+37u,unit<6u&&evolved);
 if(wolf||stone){index=select(43u,55u,stone)+unit+select(0u,6u,evolved);}
 let startIndex=array<u32,68>(0u,6138u,12510u,18507u,23679u,29757u,37455u,41031u,44571u,48063u,51783u,54843u,58803u,62163u,66795u,68769u,73227u,74913u,76599u,81231u,84687u,89709u,93165u,97125u,101157u,104592u,109650u,115254u,117156u,120432u,122478u,126006u,130842u,134058u,137814u,142380u,171972u,174126u,181470u,189336u,196989u,204111u,210855u,219759u,223575u,228081u,232929u,238782u,244026u,250068u,254946u,259614u,264714u,270675u,276483u,282633u,287799u,294237u,300891u,305721u,311514u,318732u,325530u,332832u,339918u,345006u,351135u,359409u);
 let j=startIndex[index]+segmentOffset+raw.vertexIndex;if(j>=startIndex[index+1u]){return VertexOutput(dolls[i].pose.xyz,vec3f(0.),vec3f(0.));}
 let v=foundryData[j];
 let d=dolls[i];let k=i32(d.info.x);let layer=i32(v.mark.x);let b=v.mark.y;
 let mine=k==35;let dog=k==27||k==29;let vamp=k<6;let man=!mine&&!dog&&!vamp;
 let ranged=(stone&&k==1)||k==9||k==17||k==18||k==30;
 let crown=k==4||k==5||k==25||d.info.y>0.;
 
 var p=v.at;let t=camera.time;let h=d.pose.w;let origin=d.pose.xyz;
 let yaw=d.info.z;let cs=cos(yaw);let sn=sin(yaw);
 let rot=mat3x3f(vec3f(cs,0.,-sn),vec3f(0.,1.,0.),vec3f(sn,0.,cs));
 let stride=sin(14.*t+f32(i)*1.51)*d.anim.x;
 let swing=sin(d.anim.y*3.14159);
 if(b==4.&&d.aim.w<=0.){return VertexOutput(origin+p*h,vec3f(.009,.008,.023),vec3f(p.xz,1.));}
 if(b==8.&&(k==5||k==36)&&d.anim.w>0.&&d.aim.w<=0.){return VertexOutput(origin+p*1.46,vec3f(1.,.037,.08),vec3f(p.xz,2.));}
 if((b==5.||b==6.)&&d.info.w>=0.&&d.aim.w<=0.){
 let width=select(1.,d.info.w,b==6.);let offset=(p.x+.5)*width-.5;
 let pt=origin+vec3f(offset*.78,select(1.63,1.82,vamp)+p.y*.082,select(.0,.018,b==6.))*h;
 return VertexOutput(pt,select(vec3f(.016),select(vec3f(1.,.67,.12),vec3f(.96,.04,.19),vamp),b==6.),vec3f(0.));
 }
 if(b==7.&&d.anim.y>0.&&((k==3&&!wolf)||ranged)){
 let start=origin+vec3f(0.,.66*h,0.);let end=vec3f(d.aim.x,.49,d.aim.z);
 let u=select(clamp(1.-d.anim.y+p.x*.18,0.,1.),p.x+.5,k==3);
 return VertexOutput(mix(start,end,u)+vec3f(0.,p.y*.087,0.),select(select(vec3f(1.,.8,.33),vec3f(1.,.025,.13),vamp),vec3f(.09,.88,1.),stone),vec3f(0.));
 }
 if(d.anim.w>0.){
 if(k!=36){return VertexOutput(origin,vec3f(0.),vec3f(0.));}
 let phase=t*6.+d.aim.w;
 return VertexOutput(origin+p*.18+vec3f(sin(phase)*.8,.69+.41*sin(phase*2.5),cos(phase)*.71),v.enamel.rgb,vec3f(0.));
 }
 if(b>=4.&&b<=8.){return VertexOutput(origin,vec3f(0.),vec3f(0.));}
 if(abs(b)==1.){p.z+=stride*b*.145;p.y+=max(0.,stride*b)*.1;}
 if(abs(b)==2.){p.z-=stride*b*.044+swing*.17;p.y+=swing*.11;p.x-=swing*b*.066;}
 let cycle=t*(3.+f32(k%5)*.37)+f32(i)*1.65;
 let rush=swing*select(select(.15,.3,k==2||dog||wolf),0.,stone&&k==3);
 if(wolf&&k==1){p.z-=swing*.15;p.y+=.06*abs(stride);}
 if(stone&&k==1){p.y+=.08+.064*sin(cycle);}
 if(stone&&k==3&&b==12.){p.y+=.04+.07*sin(cycle)+.14*swing;}
 if(stone&&k==5){p.y-=.1*swing*max(0.,p.y);}
 if(b==11.&&d.info.y<.5){return VertexOutput(origin,vec3f(0.),vec3f(0.));}
 if(b==12.){p.y+=.049*abs(stride);p.x-=.031*sin(cycle);}
 if(b==10.&&mine){p.y+=.038*abs(stride);p.x+=.026*sin(cycle);}
 if(b==9.||b==11.){p.x+=sin(cycle+p.y*2.)*.086;p.z+=.069*abs(stride);}
 if(b==10.){p.x+=sin(cycle*.55)*.021;p.y+=sin(cycle)*.015;}
 if(b==2.&&mine){p.y+=.043*sin(cycle*2.);p.z+=.046*cos(cycle*2.);p.x+=.09*(p.y-.3)*sin(cycle*2.);}
 if(k==30||k==31||k==18){p.y+=.109+.076*sin(cycle);}
 if(k==16||k==17){p.z+=rush*.74;p.y+=abs(stride)*.019;}
 else{p.z-=rush*max(0.,p.y);p.y*=1.-.089*d.anim.z;}
 if(b==10.&&!dog&&k!=14){let y=p.y-.85;let z=p.z+.09;p.y=.85+y*.89-z*.45;p.z=-.09+z*.89+y*.45;}if(b==3.){p.y+=sin(cycle*1.6)*abs(p.x)*select(.21,.088,vamp);p.z+=cos(cycle*1.6)*abs(p.x)*select(.25,.126,vamp);}
 p.y+=abs(stride)*.055+sin(t*3.+f32(i))*.017;
 if(!stone||k!=3){p.z-=swing*p.y*.12;}

 let n=rot*v.facet;let viewDir=normalize(camera.at-origin);
 let fres=pow(clamp(1.-abs(dot(n,viewDir)),0.,1.),2.2);
 let rim=select(vec3f(.68,.39,.095),vec3f(1.,.015,.078),vamp);
 let diffuse=.42+.48*step(-.08,n.y)+.44*step(.6,dot(n,normalize(vec3f(-.6,.8,.2))));
 var col=v.enamel.rgb*v.enamel.rgb*diffuse*v.enamel.a+rim*fres*.23+v.enamel.rgb*v.mark.z;
 if(mine){
 var N=v.facet;
 if(b==10.){N=vec3f(N.x,N.y*.89-N.z*.45,N.z*.89+N.y*.45);}
 let normal=rot*N;
 var base=v.enamel.rgb;
 let patina=.96+.04*sin(dot(v.at,vec3f(195.,303.,114.)));
 base*=patina*sqrt(v.enamel.a);
 if(b==10.){base*=.74+.26*smoothstep(.52,.71,v.at.y);
 let socket=length((vec2f(abs(v.at.x),v.at.y)-vec2f(.11,.749))*vec2f(1.,1.42));
 if(base.g>base.r && v.at.z<-.24){base*=.62+.38*smoothstep(.05,.105,socket);base*=1.-.34*smoothstep(.773,.844,v.at.y);}
 }else if(b==0.){base*=1.-.51*smoothstep(.405,.57,v.at.y);}
 return VertexOutput(origin+rot*p*h,base*base+v.mark.z*base,normal+vec3f(0.,0.,5.));
 }
 if(vamp){
 let paint=v.enamel.rgb;
 var N=v.facet;
 if(b==10.){N=vec3f(N.x,N.y*.89-N.z*.45,N.z*.89+N.y*.45);}
 N=rot*N;
 let litN=faceForward(N,-viewDir,N);
 let key=normalize(vec3f(-.65,.94,.47));
 let light=dot(litN,key);
 let gleam=pow(max(0.,dot(litN,normalize(viewDir+key))),18.);
 let metal=select(.04,.55,(paint.r>.59&&paint.g>.46&&paint.b<.4)||abs(paint.r-.65)<.01);
 let edge=pow(clamp(1.-abs(dot(N,viewDir)),0.,1.),3.);
 let shade=mix(vec3f(.23,.18,.32),vec3f(1.22,1.04,.99),smoothstep(-.34,.93,light));
 col=paint*paint*shade*v.enamel.a+paint*v.mark.z*.77+vec3f(1.,.83,.71)*gleam*metal+vec3f(.28,.17,.38)*edge;
 col+=vec3f(.17,.076,.049)*smoothstep(.54,1.,dot(litN,normalize(vec3f(.93,.31,-.13))));
 }
 col=mix(col,vec3f(.009,.004,.021),smoothstep(.5,.94,fres)*.85);col+=d.anim.z*vec3f(.48,.17,.14);
 if(wolf||stone){
   let facing=faceForward(n,-viewDir,n);
   let cool=pow(max(0.,dot(facing,normalize(vec3f(.78,.46,-.5)))),3.);
   let sheen=select(vec3f(.14,.21,.37),vec3f(.12,.38,.54),stone);
   col+=sheen*cool+v.mark.z*.24*v.enamel.rgb;
   if(d.aim.w<0.){col+=select(vec3f(1.,.16,.015),vec3f(.056,.5,.82),stone)*(.06+.52*fres+.18*v.mark.z)*(.88+.12*sin(9.*t));}
 }else if(vamp && d.aim.y>0.){
   let palette=array<vec3f,8>(vec3f(1.),vec3f(1.,.53,.16),vec3f(.4,.69,1.),vec3f(.73,.31,1.),
     vec3f(.36,.88,.31),vec3f(1.,.47,.53),vec3f(.67,.96,1.),vec3f(.14,.85,.74));
   let tint=palette[min(7u,u32(d.aim.y))];
   col=mix(col,tint*(.055+dot(col,vec3f(.38,.5,.24))),.62);
 }
 return VertexOutput(origin+rot*p*h,col,vec3f(0.));
}
fn fragment(c:VertexOutput)->vec4f{
 if(c.mask.z>3.){
 let view=normalize(-camera.forward);
 let norm=normalize(c.mask-vec3f(0.,0.,5.)+vec3f(.00001));
 let N=faceForward(norm,-view,norm);
 let light=normalize(vec3f(-.13,.95,.43));
 let diffuse=smoothstep(-.3,.98,dot(N,light));
 let rim=pow(1.-abs(dot(N,view)),3.);
 let shine=pow(max(0.,dot(N,normalize(light+view))),33.);
 let base=c.pigment;
 let bronze=step(.36,base.r)*step(base.b,.14);
 let glint=mix(.065,.36,bronze);
 let fill=mix(vec3f(.145,.12,.17),vec3f(1.33,1.22,1.),diffuse);
 let edge=pow(max(0.,dot(N,normalize(vec3f(.78,.51,-.28)))),5.);
 let grain=fract(sin(dot(floor(c.at*457.),vec3f(24.4,53.6,18.99)))*631.22);
 return vec4f(base*fill*(.91+.18*grain)+vec3f(1.,.84,.55)*(glint*shine+.34*edge+.008*rim),1.);
 }
 if(c.mask.z==1.){
 let r=length(c.mask.xy*vec2f(1.,1.36));let stipple=fract(dot(floor(c.pixel.xy),vec2f(.7549,.5698)));
 if(stipple>.77*(1.-smoothstep(.13,.5,r))){discard;}
 }
 if(c.mask.z==2.&&abs(length(c.mask.xy)-.92)>.034){discard;}
 return vec4f(c.pigment,1.);
}
`;