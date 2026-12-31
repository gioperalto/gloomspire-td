// Per-house scenery outside the play grid. Same heights and tile hit map in every realm.
export function dress(f,id){
 const {tag,tri,quad,loft,spike,stone}=f, S=[-1,1];
 const iron=0x32334b, gilt=0xc9924e, ice=0xa7e3ff, brass=0x99502a, bone=0xeedab1;
 let seed=1123+id;function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function beam(c,a,b,r,R=r){let [x,y,z]=a, [X,Y,Z]=b;
 let t=Math.hypot(X-x,Z-z),u=t?(Z-z)/t:1,v=t?(x-X)/t:0,l=Math.hypot(t,Y-y)||1;
 function corner(p,r,i){let h=Math.sin(i*Math.PI*.5)*r,w=Math.cos(i*Math.PI*.5)*r;return [p[0]+u*w-v*(Y-y)/l*h,p[1]-t/l*h,p[2]+v*w+u*(Y-y)/l*h]}
 for(let i=0;i<4;i++)quad(c,corner(a,r,i),corner(a,r,i+1),corner(b,R,i+1),corner(b,R,i))}
 function arc(x,y,z,r,c,start,end,w=.043,n=15){for(let j=0;j<n;j++){
 let p=(i,h)=>{let a=start+(end-start)*i/n;return [x+Math.cos(a)*h,y+Math.sin(a)*h,z]};quad(c,p(j,r),p(j+1,r),p(j+1,r-w),p(j,r-w))}}
 function gem(x,y,z,r){tag(0,0,.59);loft(ice,x,z,[[y-r*1.5,0],[y,r],[y+r*1.55,0]],5);tag()}
 function pine(x,y,z,r){loft(0x38273c,x,z,[[-6,r*.22],[y+1,r*.17]],5);for(let j=0;j<4;j++){
 let h=y+j*.64*r,R=r*(1-j*.14); spike(j%2?0x174157:0x215965,x,h,z,R,1.56*r,7);spike(0xaae4fb,x,h+.39*r,z,R*.79,1.24*r,7)}}
 function wheel(x,y,z,r){for(let j=0;j<12;j++){
 let a=j*Math.PI/6;let p=(q,b=0)=>[x+q*r*Math.cos(a+b),y+q*r*Math.sin(a+b),z];
 quad(gilt,p(.94,-.12),p(.94,.12),p(1.18,.095),p(1.18,-.095));if(j%2===0)beam(brass,p(.09),p(.91),.064*r)}
 arc(x,y,z,r,gilt,0,6.283,.19*r,28);arc(x,y,z+.01,.91*r,brass,0,6.283,.072*r,28);arc(x,y,z,.34*r,gilt,0,6.283,.19*r);gem(x,y,z,.125*r)}
 function tentacle(x,y,z,r,s){let p=[x,z>5?0:-5,z];for(let j=0;j<9;j++){
 let t=j/8,q=[x+s*r*(.8*Math.sin(5*t)+t),y+3.65*r*t,z+r*(z>5?1.8:.6)*Math.sin(3*t)];let w=r*(1-.11*j);beam(0x226673,p,q,w*.48,w*.39);if(j>0&&j<8){arc(q[0],q[1],q[2]+w*.41,w*.146,0xff906f,0,6.283,w*.061,8)}p=q}}
 for(let side of S){
  // Tall silhouettes at the approach.
  for(let j=0;j<4;j++){
   let x=side*(1.65+j*1.32),z=-7.75-rand()*.68,h=rand()*.9+.25;
   if(id===1){pine(x,-1.34+h,z,.85+rand()*.49);continue}
   if(id===7){tentacle(x,-1.7,z,.79+rand()*.5,side);continue}
   if(id===4){let trunk=0x4a3641;
    beam(trunk,[x,-5,z],[x,h,z],.51,.22);for(let s of S){beam(trunk,[x,h-.61,z],[x+s*.8,h+.56,z],.19,.052);for(let k=0;k<3;k++){let u=x+s*(k*.28+.28);loft(k%2?0x409054:0x25644b,u,z,[[h+.26,0],[h+.55,.68],[h+1,.395],[h+1.24,0]],6);beam(0x8ab146,[u,h+.5,z+.34],[u,h-rand(),z+.34],.11,.016)}}continue}
   if(id===0||id===3||id===6)continue;
   let metal=id===2?brass:iron;
   loft(metal,x,z,[[-5,.65],[h,.56],[h+.07,.66],[h+.19,.66],[h+.26,.5]],8);
   if(id===2){for(let b=-1;b<=1;b++){tag(0,0,.65);stone(gilt,x+b*.235,h-1.45,z+.51,.11,1.21,.14,.02);tag()}
    spike(iron,x,h+.2,z,.61,1.4,8);wheel(x,h+.01,z+.69,.49+rand()*.32)}
   if(id===5){for(let b=0;b<5;b++)loft(b%2?iron:gilt,x,z,[[h+.19+b*.24,.39],[h+.37+b*.24,.39]],8);gem(x,h+1.65,z,.34)}
   if(id===8){spike(iron,x,h+.2,z,.51,1.1,4);gem(x,h+1.56,z,.25)}
  }
  let X=side*3.4;
  for(let v of [-4.5,-1.5,1.5,4.5]){
   let x=X+side*.22;
   if(id===0){for(let j=-1;j<=1;j++){let z=v+j*.28;let h=.64+rand()*.35;loft(bone,x,z,[[.13,.067],[h,.067]],6);tag(0,0,.79);spike(gilt,x,h,z,.055,.21);tag()}
    for(let j=0;j<6;j++) {let z=v+j*.085-.23;beam(0x791537,[x,.31,z],[x+side*(.36+rand()*.25),.34+rand()*.55,z-.2],.1,0)}}
   if(id===1){pine(x+side*.51,-1.4,v,.59);for(let j=-2;j<=2;j++)spike(ice,x,.14,v+.19*j,.14,.3+rand()*.42,5)}
   if(id===2){wheel(x,.74,v,.47);for(let j=-1;j<=1;j++){let z=v+.28*j;loft(brass,x+side*.38,z,[[-2,.14],[.29,.14],[.34,.165],[.44,.165]],7);gem(x+side*.38,.45,z,.093)}}
   if(id===3){for(let j=0;j<4;j++){let a=j*Math.PI/6;beam(0xc6a3ff,[x,.32,v-1.5],[x,.32+Math.cos(a),v-1.5+2.8*Math.sin(a)],.017)}
    for(let j=1;j<5;j++){let p=(a)=>[x,.32+.3*j*Math.cos(a),v-1.5+.68*j*Math.sin(a)];for(let k=0;k<6;k++)beam(0xd3bbe7,p(k*.26),p(k*.26+.26),.013)}
    for(let j=0;j<3;j++){let q=x+side*.22*j;loft(0xbb9dd7,q,v,[[.12,0],[.38,.24],[.66,.19],[.79,0]],6);gem(q,.61,v+.18,.035)}}
   if(id===4){for(let j=0;j<8;j++){let z=v+rand()*2-1,h=.23+rand()*.48,r=.11+rand()*.13;loft(bone,x,z,[[.06,.05],[h,.04]],5);loft(j%2?0xd88933:0x60b865,x,z,[[h,0],[h,r],[h+.14,r*.57],[h+.19,0]],7);gem(x,h+.13,z,.047)}}
   if(id===5){for(let j=0;j<5;j++)loft(j%2?brass:gilt,x,v,[[.16+j*.19,.26],[.29+j*.19,.26]],8);gem(x,1.22,v,.22);for(let s of S){let p=[x,1.36,v];tag(0,0,.74);for(let k=1;k<=7;k++){let q=[x+.16*(rand()-.5),1.36+rand()*.28-.21,v+s*k*.206];beam(ice,p,q,.024);p=q}tag()}}
   if(id===6){for(let j=-1;j<=1;j++){let z=v+.47*j;stone(0x777e9e,x,.13,z,.26,.66,.39,.085);stone(0xb2b9bf,x,.73,z,.109,.54,.121,.03);stone(0xb2b9bf,x,1.02,z,.11,.113,.44);gem(x-side*.12,.56,z,.06)}}
   if(id===7)tentacle(x+side*.47,-1.28,v,.67,side);
   if(id===8){for(let j=-2;j<=2;j++){tag(0,0,.28);loft(gilt,x,v+.29*j,[[.2,0],[.61,.14],[1.32-.18*Math.abs(j),0]],4);tag()}}
  }
  // The Elder Heart has a reliquary unique to this house.
  let x=side*1.19,z=5.98;
  if(id===0){for(let j=0;j<4;j++){let e=side*(1.33+j*.28);let p=[side*.44,.67,z];tri(j%2?0x8e153c:0xc12a3f,p,[e,1.23-j*.17,z],[e+.32*side,.48-j*.13,z]);beam(gilt,p,[e,1.23-j*.17,z],.041)}}
  if(id===1){for(let j=0;j<3;j++){let p=[x+side*.18*j,.21,z];beam(bone,p,[x+side*(.23+j*.37),.66+.23*j,z],.094,0)}arc(0,.94,5.57,.83,ice,-.4,3.55,.088)}
  if(id===2)wheel(x,.55,z,.5);
  if(id===3){for(let j=0;j<4;j++){let p=[x+side*.1*j,.85-j*.084,z-.7+.42*j];beam(0x7e4989,[side*.29,.58,z],p,.067);beam(0xbd80e9,p,[x+side*(.51+.19*j),.02,z-.88+.55*j],.068,0)}}
  if(id===4){for(let j=0;j<6;j++)beam(j%2?0x7abd44:0x318950,[x,.02,z],[x+side*rand(),rand()*.77+.23,z+rand()*.5],.17,0)}
  if(id===5){for(let j=0;j<3;j++)loft(brass,x,z+.24*j,[[.03,.152],[.38,.15],[.45,.129,0,side*.54]],7);gem(x,.69,z,.18)}
  if(id===6){for(let j=0;j<3;j++){let u=x+side*j*.37;loft(bone,u,z,[[.09,.14],[.32,.24],[.51,.17],[.56,0]],8);for(let s of S)stone(iron,u+.079*s,.3,z+.17,.11,.13,.09,.02)}}
  if(id===7)tentacle(x,.07,z,.32,side);
  if(id===8)for(let j=0;j<5;j++)gem(x+side*.21*j,.4+Math.sin(j*.79)*.38,z,.123);
 }
}
