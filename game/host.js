import { regiment, bake } from "./carving.js";
export const schema = { count: "u16" };
export const local = true;
const relief = bake(regiment);
export const vertexCount = relief.length / 16;
export const instances = "host_count";
export const bounds = 24;
export const buffers = { dolls: new Float32Array(272 * 16), foundryData: new Float32Array(relief) };
export const shader = `
struct Carved { at:vec3f, facet:vec3f, enamel:vec4f, mark:vec3f }
var<storage,read> foundryData:array<Carved>;
struct Doll { pose:vec4f, info:vec4f, anim:vec4f, aim:vec4f }
var<storage,read> dolls:array<Doll>;
struct VertexOutput { at:vec3f, pigment:vec3f, mask:vec3f }
fn vertex(raw:VertexInput,thing:Thing,i:u32)->VertexOutput {
 let v=foundryData[raw.vertexIndex];
 let d=dolls[i];let k=i32(d.info.x);let layer=i32(v.mark.x);let b=v.mark.y;
 let mine=k==35;let dog=k==27||k==29;let vamp=k<6;let man=!mine&&!dog&&!vamp;
 let ranged=k==9||k==17||k==18||k==30;
 let crown=k==4||k==5||k==25||d.info.y>0.;
 let visible=(layer==20+k&&vamp)||(layer==27&&d.info.y>0.)||(layer==0&&!dog&&!mine)||(layer==1&&vamp)||(layer==2&&man)||(layer>=3&&layer<=8&&layer==k+3)||(layer==9&&k==10)||(layer==10&&dog)||(layer==11&&mine)||(layer==12&&crown)||(layer==14&&ranged)||(layer==15&&k==6)||(layer==16&&k==7)||(layer==17&&man&&!ranged&&k>7)||(layer==18&&(k==3||k==4||k==13||k==20));
 var p=v.at;let t=camera.time;let h=d.pose.w;let origin=d.pose.xyz;
 let yaw=d.info.z;let cs=cos(yaw);let sn=sin(yaw);
 let rot=mat3x3f(vec3f(cs,0.,-sn),vec3f(0.,1.,0.),vec3f(sn,0.,cs));
 let stride=sin(14.*t+f32(i)*1.51)*d.anim.x;
 let swing=sin(d.anim.y*3.14159);
 if(b==4.&&d.aim.w==0.){return VertexOutput(origin+p*h,vec3f(.009,.008,.023),vec3f(p.xz,1.));}
 if(b==8.&&k==5&&d.anim.w>0.&&d.aim.w==0.){return VertexOutput(origin+p*1.46,vec3f(1.,.037,.08),vec3f(p.xz,2.));}
 if((b==5.||b==6.)&&d.info.w>=0.&&d.aim.w==0.){
 let width=select(1.,d.info.w,b==6.);let offset=(p.x+.5)*width-.5;
 let pt=origin+vec3f(offset*.78,1.25+p.y*.082,select(.0,.018,b==6.))*h;
 return VertexOutput(pt,select(vec3f(.016),select(vec3f(1.,.67,.12),vec3f(.96,.04,.19),vamp),b==6.),vec3f(0.));
 }
 if(b==7.&&d.anim.y>0.&&(k==3||ranged)){
 let start=origin+vec3f(0.,.66*h,0.);let end=d.aim.xyz+vec3f(0.,.49,0.);
 let u=select(clamp(1.-d.anim.y+p.x*.18,0.,1.),p.x+.5,k==3);
 return VertexOutput(mix(start,end,u)+vec3f(0.,p.y*.087,0.),select(vec3f(1.,.8,.33),vec3f(1.,.025,.13),vamp),vec3f(0.));
 }
 if(d.anim.w>0.){
 if(layer!=26){return VertexOutput(origin,vec3f(0.),vec3f(0.));}
 let phase=t*6.+d.aim.w;
 return VertexOutput(origin+p+vec3f(sin(phase)*.8,.69+.41*sin(phase*2.5),cos(phase)*.71),v.enamel.rgb,vec3f(0.));
 }
 if(!visible||b>=4.){return VertexOutput(origin,vec3f(0.),vec3f(0.));}
 if(abs(b)==1.){p.z+=stride*b*.145;p.y+=max(0.,stride*b)*.1;}
 if(abs(b)==2.){p.z-=stride*b*.044+swing*.32;p.y+=swing*.13;}
 if(b==3.){p.y+=sin(t*6.)*abs(p.x)*.18;}
 p.y+=abs(stride)*.055+sin(t*3.+f32(i))*.017;
 p.z-=swing*p.y*.12;

 let n=rot*v.facet;let viewDir=normalize(camera.at-origin);
 let fres=pow(1.-abs(dot(n,viewDir)),2.2);
 let rim=select(vec3f(.68,.39,.095),vec3f(1.,.015,.078),vamp);
 let diffuse=.53+.85*max(0.,dot(n,normalize(vec3f(-.4,.82,.48))));
 var col=v.enamel.rgb*v.enamel.rgb*diffuse*v.enamel.a+rim*fres*.71+v.enamel.rgb*v.mark.z;
 col+=d.anim.z*vec3f(1.,.6,.58);
 return VertexOutput(origin+rot*p*h,col,vec3f(0.));
}
fn fragment(c:VertexOutput)->vec4f{
 if(c.mask.z==1.){
 let r=length(c.mask.xy*vec2f(1.,1.36));let stipple=fract(dot(floor(c.pixel.xy),vec2f(.7549,.5698)));
 if(stipple>.77*(1.-smoothstep(.13,.5,r))){discard;}
 }
 if(c.mask.z==2.&&abs(length(c.mask.xy)-.92)>.034){discard;}
 return vec4f(c.pigment,1.);
}
`;
