import { courtyard, bake } from "./carving.js";
export const schema = { chosen: "u8" };
export const local = true;
const masonry = bake(courtyard);
export const vertexCount = masonry.length / 16;
export const buffers = { stoneData: new Float32Array(masonry) };
export const bounds = 26;

export const shader = `
struct VertexOutput { at:vec3f, pigment:vec3f }
struct Masonry { at:vec3f, facet:vec3f, enamel:vec4f, mark:vec3f }
var<storage,read> stoneData:array<Masonry>;
fn vertex(raw:VertexInput,k:Thing)->VertexOutput {
 let v=stoneData[raw.vertexIndex];
 var p=v.at;
 let n=v.facet;
 let torch=vec2f(abs(p.x)-3.39,p.z-3.*round(p.z/3.));
 let flick=.88+.11*sin(camera.time*9.+p.z)+.075*sin(camera.time*14.+p.x);
 let light=flick/(.56+dot(torch,torch)*1.46);
 let moon=.54+.63*max(dot(n,normalize(vec3f(-.45,.85,-.24))),0.);
 let ruby=1./(.15+dot(p.xz-vec2f(0.,5.84),p.xz-vec2f(0.,5.84))*1.7);
 var col=v.enamel.rgb*v.enamel.rgb*v.enamel.a*(moon*vec3f(.78,.92,1.22)+vec3f(1.7,.62,.19)*light);
 col+=vec3f(.078,.002,.009)*ruby+vec3f(.075,.021,.003)*light;
 col+=v.enamel.rgb*v.mark.z*flick*1.7;
 if(v.mark.z==1.){p.y+=.082*sin(11.*camera.time+p.z*4.);}
 if(v.mark.x>0. && v.mark.x==yard_chosen(k)){col=col*1.25+vec3f(.49,.22,.045);}
 let fog=smoothstep(3.95,10.,max(abs(p.x),-p.z*.75));
 return VertexOutput(p,mix(col,vec3f(.019,.028,.061),fog*.8));
}
fn fragment(c:VertexOutput)->vec4f{return vec4f(c.pigment,1.);}
fn sky(direction:vec3f)->vec3f{return vec3f(.012,.016,.038);}
`;
