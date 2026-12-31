import { courtyard, bake, foundry } from './carving.js';
import { dress } from './domains.js';
export const schema = { chosen:'u8', realm:'u8' };
export const local = true;
// Append the nine trims to a shared keep. Draw only the equipped set.
function assemble(){
const masonry=bake(courtyard), base=masonry.length/16;
const starts=[base];let maxTrim=0;
for(let j=0;j<9;j++){
  const a=bake(m=>dress(foundry(m),j));
  maxTrim=Math.max(maxTrim,a.length/16);
  for(let i=0;i<a.length;i++) masonry.push(a[i]);
  starts.push(masonry.length/16);
}
return {masonry,base,maxTrim,starts};
}
const masonry=assemble().masonry;
export const vertexCount=69336;
export const buffers={stoneData:new Float32Array(masonry)};
export const textures={inlaid:{source:'cdn/value.08455941cc97c1de47a33dfb3bef87e5f42e63a1b03e808d99f7669b20c8eea9.webp'}};
export const bounds=30;
export const shader=`
struct VertexOutput { at:vec3f, pigment:vec3f, engraving:vec3f, lamp:vec3f }
struct Masonry { at:vec3f, facet:vec3f, enamel:vec4f, mark:vec3f }
var<storage,read> stoneData:array<Masonry>;
fn vertex(raw:VertexInput,k:Thing)->VertexOutput {
 let id=min(8u,u32(yard_realm(k)));
 let byHouse=array<u32,10>(48792u,52176u,59868u,80412u,88524u,104604u,117516u,124068u,134004u,137568u);
 var ii=raw.vertexIndex;
 if(ii>=48792u){ii=ii-48792u+byHouse[id];if(ii>=byHouse[id+1u]){return VertexOutput(vec3f(0.),vec3f(0.),vec3f(0.),vec3f(0.));}}
 let v=stoneData[ii];
 if(v.mark.y==31. && id!=0u && id!=3u && id!=6u){return VertexOutput(vec3f(0.),vec3f(0.),vec3f(0.),vec3f(0.));}
 var p=v.at;let n=v.facet;
 let accents=array<vec3f,9>(vec3f(1.,.045,.087),vec3f(.09,.85,1.),vec3f(1.,.42,.047),vec3f(.78,.098,1.),vec3f(.46,1.,.069),vec3f(1.,.158,.049),vec3f(.21,.46,1.),vec3f(.034,1.,.63),vec3f(1.,.74,.25));
 let dusk=array<vec3f,9>(vec3f(.51,.16,.39),vec3f(.13,.46,.81),vec3f(.56,.26,.18),vec3f(.4,.12,.72),vec3f(.12,.48,.32),vec3f(.59,.25,.31),vec3f(.22,.39,.84),vec3f(.08,.48,.53),vec3f(.37,.26,.61));
 let hue=accents[id];let shade=dusk[id];
 let torch=vec2f(abs(p.x)-3.39,p.z-3.*round(p.z/3.));
 let flick=.88+.11*sin(camera.time*9.+p.z)+.075*sin(camera.time*14.+p.x);
 let light=flick/(.56+dot(torch,torch)*1.46);
 let moon=.57+.62*max(dot(n,normalize(vec3f(-.45,.85,-.24))),0.);
 let ruby=1./(.19+dot(p.xz-vec2f(0.,5.84),p.xz-vec2f(0.,5.84))*1.7);
 var pigment=v.enamel.rgb;
 if(pigment.r>.66 && pigment.g<.18 && pigment.b<.4){pigment=sqrt(hue)*.81;}
 if(pigment.r>.86 && pigment.g>.61 && pigment.b<.36 && (id==1u||id==3u||id==6u||id==7u)){pigment=sqrt(.36+hue*.61);}
 var col=pigment*pigment*v.enamel.a*(moon*(.55+shade*1.2)+hue*light*1.03);
 col+=hue*(.066*ruby+.034*light);
 if(v.mark.z>0.){col=mix(col,hue*(.64+.36*flick)*v.mark.z+vec3f(.33)*max(n.y,0.),.85);}
 if(v.mark.z==1.){p.y+=.082*sin(11.*camera.time+p.z*4.);}
 let fog=smoothstep(4.45,11.,max(abs(p.x),-p.z*.75));
 let choice=v.mark.x>0. && v.mark.x==yard_chosen(k);
 let uv=(vec2f(f32(id%3u),f32(id/3u))+clamp(p.xz/vec2f(6.,10.)+.5,vec2f(.001),vec2f(.999)))/3.;
 let tile=v.mark.x>0. && n.y>.92;
 var engraving=vec3f(uv,select(0.,1.,tile));
 if(choice){col+=vec3f(.8,.45,.09);engraving.z+=2.;}
 return VertexOutput(p,mix(col,.078*shade,fog*.86),engraving,hue*(.024*light+.02*ruby));
}
fn fragment(c:VertexOutput)->vec4f{
 var col=c.pigment;
 if(c.engraving.z>.5){
  let ink=inlaid(c.engraving.xy).rgb;
  let edge=abs(fract(c.at.xz / 1.2 + vec2f(2.5, 4.0))-.5);let r=max(edge.x,edge.y);
  col=ink*(1.08-.42*smoothstep(.4,.485,r))+c.lamp;
  if(c.engraving.z>1.5){col=col*1.26+vec3f(1.,.57,.11)*(.24+.68*smoothstep(.35,.45,r));}
 }
 return vec4f(col,1.);
}
fn sky(direction:vec3f)->vec3f{return vec3f(.012,.016,.038);}
`;
