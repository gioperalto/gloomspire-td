import {sculpt as pack} from "./lycans.js";
import {sculpt as foundry} from "./gargoyles.js";
// Gothic woodcuts. Local front -Z; positive Y. Each character has an independent mesh slice.
export function regiment(m){for(let k=0;k<67;k++)figure(m,k)}
export function figure(m,k){
 // 43..54 Pack, 55..66 Foundry. Six summons then six evolutions.
 const faction=k<43?0:k<55?1:2;
 const up=faction?(k-43)%12>=6:k>=37;
 if(faction) k=(k-43)%6; else if(up) k-=37;
 const ink=0x19142e,red=0xd71b49,wine=0x740e39,gold=0xffb639,bone=0xffedce,steel=0x9abddd,black=0x272038,wood=0x904732,ice=0x58f6ff,fire=0xff5619,leaf=0x8ac647,pink=0xff3178,
 v=k<6,g=k===35,bat=k===36,dog=[27,29].includes(k),horse=k===14,ghost=k===30,monster=[5,31,33].includes(k),wing=[5,26,31,36].includes(k),heavy=[4,11,15,22,23,25,33,34].includes(k),magic=[3,13,18,20,30].includes(k),
 cloth=[red,0x472880,0x921642,0xf33060,0x592052,wine,0xbd7439,fire,0x167589,wood,black,0x294898,0x538da6,bone,0x138d83,0x2461ae,wood,ink,0x7655dc,0x772d1c,bone,0x943d26,steel,0x3150bd,0x1e6386,bone,gold,black,0x679785,0x734159,0x379299,0x636582,red,0x75517d,ink,wood,black][k],
 trim=v?red:k>=29&&k<35?ice:gold, skin=g?leaf:monster?0x8977a8:ghost?0xafffff:v?0xecdafa:0xefaa78;
 let b=0;
 const queue=[]; const smooth=g?new Map():null;
 function tri(c,a,d,e,l=0){let u=d.map((x,i)=>x-a[i]),w=e.map((x,i)=>x-a[i]),n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]],r=Math.hypot(...n);if(r<1e-7)return;if(g&&b!==4&&b!==5&&b!==6&&b!==7&&b!==8){for(let p of [a,d,e]){let key=[b,c,...p.map(v=>Math.round(v*10000))].join(':');let f=smooth.get(key);if(!f){f=[0,0,0];smooth.set(key,f)}for(let j=0;j<3;j++)f[j]+=n[j]/r;queue.push([p,f,c,b,l]);}return}for(let p of [a,d,e])m.vertex(...p,...n.map(x=>x/r),c>>16&255?(c>>16)/255:0,(c>>8&255)/255,(c&255)/255,Math.min(1,.6+p[1]*.7),20+k,b,l)}
 function quad(c,a,d,e,f,l){tri(c,a,d,e,l);tri(c,a,e,f,l)}
 function loft(c,rings,n=9,l=0){let prev;for(let [y,x,z,w,h=w] of rings){let row=Array.from({length:n},(_,i)=>[x+w*Math.cos(i*6.283185/n),y,z+h*Math.sin(i*6.283185/n)]);if(prev)for(let i=0;i<n;i++){let j=(i+1)%n;quad(c,prev[i],row[i],row[j],prev[j],l)}prev=row}}
 function oval(c,x,y,z,w,h=w,d=w,l=0,n=8){loft(c,[-1,-.68,0,.68,1].map(a=>[y+h*a,x,z,w*Math.sqrt(1-a*a),d*Math.sqrt(1-a*a)]),n,l)}
 function rod(c,a,d,r,s=r,l=0,n=6){let [x,y,z]=d.map((v,i)=>v-a[i]),h=Math.hypot(x,y,z)||1,t=Math.hypot(x,z),u=t?[z/t,0,-x/t]:[1,0,0],w=[y*u[2]/h,(z*u[0]-x*u[2])/h,-y*u[0]/h];function p(o,r,i){let q=i*6.283185/n;return o.map((v,j)=>v+r*(Math.cos(q)*u[j]+Math.sin(q)*w[j]))}for(let i=0;i<n;i++){let A=p(a,r,i),B=p(a,r,i+1),C=p(d,s,i+1),D=p(d,s,i);quad(c,A,B,C,D,l);tri(c,a,B,A,l);tri(c,d,D,C,l)}}
 const sides=[-1,1],Y=g?.55:monster?.88:magic?1.01:k===1?.72:.89,Z=g?-.18:monster?-.21:-.08,W=heavy?.315:magic?.165:.214;
 if(g){prospector({rod,loft,oval,tri,quad,pose:i=>b=i});for(const [p,f,c,j,e] of queue){let len=Math.hypot(...f)||1;m.vertex(...p,...f.map(x=>x/len),(c>>16)/255,(c>>8&255)/255,(c&255)/255,Math.min(1,.56+p[1]*.65),55,j,e)}}else if(faction){(faction===1?pack:foundry)(k,up,{rod,loft,oval,tri,quad,pose:i=>b=i})}else if(v){portrait(k,up,{rod,loft,oval,tri,quad,pose:i=>b=i})}else{
 if(wing)for(let s of sides){b=3;let root=[s*.1,bat?.18:.65,.12],el=[s*.62,1.22,.14],tip=[s*1.07,1.04,.43];let last=root;for(let p of [el,tip,[s*.76,.69,.45],[s*.78,.42,.59],[s*.46,.49,.43],[s*.33,.22,.43],root]){tri(k===31?cloth:wine,el,last,p);rod(ink,last,p,.024);last=p}}
 b=0;
 if(k===16||k===17){let ram=k===16;rod(ram?wood:ink,[0,.48,.47],[0,ram?.48:.81,-.48],.25,.22);for(let s of sides){rod(wood,[s*.31,.26,0],[s*.19,.26,0],.26);rod(gold,[s*.33,.26,0],[s*.31,.26,0],.074)}rod(gold,[0,ram?.48:.81,-.45],[0,ram?.48:.85,-.56],.26);if(!ram)rod(ink,[0,.85,-.56],[0,.85,-.58],.18);else oval(steel,0,.48,-.61,.19,.17,.22)}
 else if(dog||horse){let f=k===29,fur=f?cloth:horse?wood:0x414259;oval(fur,0,.38,0,.235,.23,.474);oval(fur,0,.56,-.36,.18,.23,.21);oval(fur,0,.51,-.56,.134,.12,.18);for(let s of sides){for(let z of [-.28,.28]){b=s*Math.sign(z);rod(ink,[s*.132,.39,z],[s*.16,.03,z-.04],.09,.05)}b=0;oval(f?pink:fire,s*.12,.63,-.49,.039,.04,.05,1);oval(f?pink:fur,s*.17,.73,-.28,f?.13:.058,.12,.055)}b=9;rod(f?pink:ink,[0,.39,.4],[.19,.48,.84],.075,.018);if(horse){rod(steel,[0,.52,0],[0,.99,0],.18);oval(gold,0,1.04,0,.17);rod(bone,[.23,.75,.15],[.29,1.39,-.52],.032)}}
 else if(bat){oval(ink,0,.5,0,.2,.33,.2)}
 else{
 for(let s of sides){b=s;if(!ghost){rod(black,[s*.12,.41,.02],[s*.15,.092,-.03],.096,.068);oval(ink,s*.15,.091,-.085,.096,.09,.16)}
 b=s*2;let A=[s*W,Y-.25,0],H=[s*(W+.105),Y-.37,-.24];rod(cloth,A,H,.107,.074);oval(heavy?steel:cloth,...A,heavy?.158:.115);oval(g?skin:ink,...H,.09);
 if(s>0||k===1){let h=H[0],y=H[1];if(magic||[6,7,12,14,24,32].includes(k)){rod(wood,[h,.1,-.15],[h,1.21,-.32],.033);if(k===6)for(let j=-1;j<=1;j++)rod(steel,[h,1,-.3],[h+.14*j,1.36,-.35],.031,.012);else if(k===12)rod(steel,[h,1.13,-.32],[h,1.67,-.36],.09,0);else if(k===24)tri(cloth,[h,1.2,-.31],[h,.87,-.31],[h+.42,1.19,.04]);else oval(k===7?fire:trim,h,1.25,-.32,.11,.185,.11,1)}
 else if(g){rod(wood,H,[h,.73,-.33],.03);rod(steel,[h-.22,.62,-.33],[h,.75,-.33],0,.066);rod(steel,[h,.75,-.33],[h+.22,.62,-.33],.066,0)}
 else if(k===9){rod(wood,H,[h,y,-.68],.049);rod(steel,[h-.32,y,-.5],[h+.32,y,-.5],.04)}
 else if(!monster){rod(gold,[h-.124,y,-.32],[h+.124,y,-.32],.033);rod(k===1?ice:bone,[h,y,-.32],[h+s*.17,y+(k===1?.19:.48),k===2?-1.06:-.74],k===2?.04:.092,0,.21,4)}}else if(heavy||k===8)oval(cloth,H[0],H[1],-.35,.225,.32,.07)}
 b=0;loft(cloth,[[magic?.035:.28,0,.07,0],[magic?.06:.32,0,.05,magic?.34:W,.2],[Y-.42,0,0,W*.69,.15],[Y-.24,0,0,W*1.14,.19],[Y-.1,0,0,0]]);
 if(v||heavy||magic){b=9;loft(v?red:cloth,[[.11,0,.36,0],[.13,0,.35,W*1.53,.11],[Y-.23,0,.154,W,.093],[Y-.17,0,.12,0]])}
 b=10;oval(skin,0,Y,Z,.236,.24,.225,0,12);for(let s of sides){if(v||g||monster)rod(skin,[s*.155,Y,Z],[s*(g?.55:.367),Y+.184,Z+.076],.114,0);oval(ink,s*.101,Y+.038,Z-.196,.085,.063,.043);oval(v?red:g?gold:ice,s*.103,Y+.046,Z-.229,.048,.034,.024,1)}
 if(!monster&&!g){let hat=[0,1,3,18,28,30].includes(k);loft(hat?cloth:v?ink:steel,[[Y+.09,0,Z,0],[Y+.094,0,Z,k===10?.416:.264,.26],[Y+.231,0,Z+.023,.204,.21],[Y+(hat?.46:.31),0,Z+(hat?.28:.046),0]])}
 if(g){oval(wood,0,.3,.2,.243,.25,.21);oval(gold,0,.75,Z,.254,.141,.231)}
 }
 // engraved details and creature portraits
 function arc(c,x,y,z,r,a=0,t=6.283){for(let i=0;i<14;i++){let p=j=>[x+r*Math.cos(a+j*t/14),y+r*Math.sin(a+j*t/14),z];rod(c,p(i),p(i+1),.019,.019,.23,4)}}
 if(wing)for(let s of sides){b=3;let elbow=[s*.62,1.22,.14];for(let p of [[s*.76,.69,.45],[s*.46,.49,.43],[s*.33,.22,.43]])rod(k===31?steel:red,elbow,p,.03,.009);rod(bone,elbow,[s*.72,1.42,.11],.058,0);tri(k===31?steel:red,elbow,[s*.1,.65,.12],[s*.33,.22,.43])}
 if(k===16||k===17){b=0;for(let s of sides){for(let i=0;i<6;i++){let a=i*1.047;rod(gold,[s*.32,.26,0],[s*.32,.26+.22*Math.cos(a),.22*Math.sin(a)],.021)}if(k===16){rod(bone,[s*.14,.48,-.52],[s*.28,.64,-.72],.088,.052);rod(bone,[s*.28,.64,-.72],[s*.16,.71,-.79],.055,0)}else rod(steel,[s*.17,.48,.21],[s*.17,.77,-.38],.043)}if(k===17)oval(fire,0,.875,-.58,.124,.104,.07,1)}
 else if(dog||horse||bat){b=10;for(let s of sides){rod(bat?ink:bone,[s*.09,.5,-.56],[s*.103,.33,-.61],.038,0);if(bat){rod(ink,[s*.1,.62,0],[s*.21,.95,0],.11,0);oval(red,s*.089,.57,-.183,.047,.032,.023,1)}if(horse)rod(red,[0,1.15,0],[0,1.31,.28],.08,0);if(k===27)for(let j=0;j<4;j++)rod(steel,[s*.13,.59,.14*j-.22],[s*.27,.8,.14*j-.135],.066,0);if(k===29)for(let j=-1;j<=1;j++)rod(bone,[s*.09,.53,-.62],[s*.39,.53+.07*j,-.65],.009,.002)}if(!bat)oval(ink,0,.56,-.697,.093,.073,.064)}
 else{
 b=10;oval(ink,0,Y-.068,Z-.209,.123,.045,.019);oval(g?0x679939:skin,0,Y-.014,Z-.241,g?.086:.043,g?.071:.04,g?.137:.049);
 for(let s of sides){rod(ink,[s*.026,Y+.073,Z-.24],[s*.191,Y+.136,Z-.18],.019,.035);if(v||monster||g){rod(bone,[s*.073,Y-.04,Z-.234],[s*.064,Y-.133,Z-.231],.025,0);rod(g?0x56872e:wine,[s*.224,Y+.024,Z-.066],[s*(g?.48:.35),Y+.161,Z+.047],.045,0)}
 if(monster||k===34){rod(ink,[s*.13,Y+.14,Z],[s*.28,Y+.255,Z+.023],.11,.066);rod(k===5?red:bone,[s*.28,Y+.255,Z+.023],[s*.23,Y+.46,Z-.071],.07,0)}
 if(v&&!monster){for(let j=0;j<3;j++)rod(k===2?bone:ink,[s*(.065+j*.061),Y+.233,Z],[s*(.154+j*.044),Y+.019-j*.064,Z-.19+j*.057],.085,.003);}
 }
 if(g){rod(wood,[-.263,Y+.145,Z],[.263,Y+.145,Z],.046);oval(ink,0,.76,Z-.208,.109);oval(bone,0,.77,Z-.276,.081,.082,.064,1);for(let s of sides)oval(gold,.09*s,.53,.21,.086,.128,.08,.36)}
 if(k===0||k===28){for(let j=-1;j<=1;j++)rod(bone,[j*.065,Y+.13,Z-.233],[j*.053,Y+.215,Z-.19],.019)}
 if(k===1||k===23||k===14){for(let s of sides)rod(k===1?ice:red,[0,Y+.225,Z],[s*.22,Y+.28,.59],.078,0)}
 if(k===2||k===15||k===19||k===21||k===24){let plume=k===2?red:k===15?ice:gold;rod(plume,[0,Y+.224,Z],[.185,Y+.473,.097],.047,.099);rod(plume,[.185,Y+.473,.097],[.33,Y+.31,.44],.102,0)}
 if(k===3||k===20||k===25||k===26||k===13){arc(gold,0,Y+.116,.12,k===25?.43:.337);if(k===25||k===26)for(let i=-4;i<=4;i++){let a=i*.38;rod(gold,[.34*Math.sin(a),Y+.1+.34*Math.cos(a),.12],[.58*Math.sin(a),Y+.1+.58*Math.cos(a),.12],.045,0,.56)}}
 if([4,15,20,25,34].includes(k)){loft(gold,[[Y+.173,0,Z,.242],[Y+.226,0,Z,.25]]);for(let j=0;j<8;j++){let x=Math.cos(j*.785)*.234,z=Z+Math.sin(j*.785)*.234;rod(gold,[x,Y+.2,z],[x*1.25,Y+(j%2?.35:.451),z],.077,0,.24,4)}oval(red,0,Y+.245,Z-.23,.055,.086,.045,.75)}
 if([8,9,11,12,15,19,21,22,23,24,34].includes(k)){rod(ink,[-.198,Y+.04,Z-.232],[.198,Y+.04,Z-.232],.056);rod(gold,[0,Y-.152,Z-.247],[0,Y+.256,Z-.144],.039);for(let s of sides)rod(ice,[s*.035,Y+.035,Z-.28],[s*.139,Y+.065,Z-.27],.015,.012,.86)}
 if(k===6||k===7||k===9){oval(k===6?gold:wood,0,Y+.178,Z,.315,.13,.31);for(let j=-2;j<=2;j++)rod(wood,[j*.038,Y-.088,Z-.14],[j*.06,Y-.27+Math.abs(j)*.044,Z-.18],.047,0)}
 b=0;for(let s of sides){rod(gold,[0,Y-.352,-.161],[s*W,Y-.194,-.093],.024);if(v||heavy){rod(v?wine:steel,[s*W,Y-.22,0],[s*(W+.145),Y+.054,.201],.132,0);rod(gold,[s*W,Y-.167,-.108],[s*(W+.146),Y+.055,.193],.022,.005)}}oval(trim,0,Y-.344,-.178,.062,.076,.046,.6);
 b=2;if(k===2)arc(gold,W+.105,Y-.37,-.31,.127);if(magic){arc(gold,W+.105,1.25,-.32,.163);if(k===18)arc(ice,W+.105,1.25,-.32,.208)}if(k===7||k===32)rod(bone,[W+.105,1.21,-.411],[W+.155,1.54,-.32],.071,0,1);
 if(heavy&&!monster){b=-2;rod(gold,[-W-.105,Y-.54,-.41],[-W-.105,Y-.176,-.41],.034);rod(gold,[-W-.235,Y-.31,-.41],[-W+.025,Y-.31,-.41],.031)}
 }
 }
 b=4;quad(ink,[-.5,.02,-.5],[.5,.02,-.5],[.5,.02,.5],[-.5,.02,.5]);for(b=5;b<=7;b++)quad(bone,[-.5,0,0],[.5,0,0],[.5,1,0],[-.5,1,0]);b=8;quad(red,[-1,.03,-1],[1,.03,-1],[1,.03,1],[-1,.03,1]);
}
// Pass I: cut mask, peaked sockets, lower jaw and inset fangs.
function portrait(k,U,{rod,loft,oval,tri,quad,pose}){
 const S=[-1,1],ink=0x170f25,shadow=0x35223c,ivory=0xfff5df,skin=0xe5d6e8,inner=0xb65f87,blood=0xbc123b,gold=0xeaa94b,steel=0xa6a2bc,trim=U?gold:steel,cloth=[0xaf1c36,0x6535aa,0x94182f,0xb9213b,0x512049,0x771635][k],dark=[0x650f28,0x38175c,0x5b1428,0x76112b,0x311535,0x43152d][k],hood=k===0||k===1||k===3,Y=[.87,.82,.91,.95,.94,.9][k];
 function plate(c,x,y,z,pts,l=0){for(let i=0;i<pts.length;i++){let p=j=>[x+pts[j][0],y+pts[j][1],z+(pts[j][2]||0)];tri(c,[x,y,z-.009],p(i),p((i+1)%pts.length),l)}}
 function gem(c,x,y,z,r,l=.25){plate(c,x,y,z,[[0,r],[r*.78,0],[0,-r],[-r*.78,0]],l)}
 pose(10);
 loft(skin,[[-.202,0,-.13,.09,.09],[-.16,0,-.11,.196,.186],[-.062,0,-.1,.251,.226],[.108,0,-.09,.243,.217],[.159,0,-.074,.155,.143],[.18,0,-.07,0,0]].map(([y,...a])=>[Y+y,...a]),12);
 for(let s of S){
 let tip=[s*.438,Y+.163,.027];rod(skin,[s*.197,Y-.038,-.048],tip,.1,0);tri(inner,[s*.236,Y+.028,-.129],[s*.257,Y-.101,-.121],[s*.412,Y+.142,.006]);
 plate(ink,s*.113,Y+.018,-.326,[[s*.1,.092,.045],[s*.096,-.009,.032],[s*.048,-.069,.018],[-s*.041,-.069],[-s*.091,-.026],[-s*.098,.036]],.02);
 oval(0xff1455,s*.113,Y+.015,-.33,.058,.046,.023,.72);oval(0xffc4be,s*.102,Y+.024,-.353,.018,.016,.009,.9,5);
 }
 plate(ink,0,Y-.109,-.32,[[-.139,.032,.018],[0,.046],[.139,.032,.018],[.09,-.041],[0,-.055],[-.09,-.041]]);
 for(let s of S)tri(ivory,[s*.106,Y-.073,-.34],[s*.048,Y-.069,-.34],[s*.076,Y-.147,-.35],.46);
 gem(0xa889a7,0,Y-.04,-.34,.029);
 // II. Court silhouettes
 function ring(c,x,y,z,r,w){for(let i=0;i<20;i++){let p=(j,t)=>[x+t*Math.cos(j*.31416),y+t*Math.sin(j*.31416),z];quad(c,p(i,r),p(i+1,r),p(i+1,r-w),p(i,r-w),.34)}}
 if(hood){
 // Continuous folded outer hood, velvet welt and inset lining
 loft(cloth,[[Y-.22,0,-.03,.2,.17],[Y-.151,0,-.021,.297,.235],[Y+.116,0,-.016,.311,.261],[Y+.231,0,.002,.268,.229],[Y+.315,.031,.068,.162,.16],[Y+.39,.064,.139,0,0]],16);
 for(let s of S){let prev;
 for(let [x,y,z,h] of [[0,.085,-.367,.266],[.109,.125,-.35,.259],[.212,.151,-.309,.226],[.269,.116,-.242,.185],[.302,.087,-.103,.144]]){let a=[s*x,Y+y,z],c=[s*x,Y+h,z+.093],d=[.064,Y+.39,.139];if(prev){quad(cloth,prev[0],a,c,prev[1]);tri(cloth,prev[1],c,d);rod(dark,prev[0],a,.017,.017,0,4)}prev=[a,c]}
 let a=[s*.25,Y+.137,-.273],b=[s*.249,Y-.051,-.254],c=[s*.202,Y-.173,-.246],d=[0,Y-.229,-.245];rod(cloth,a,b,.052,.049);rod(cloth,b,c,.05,.039);rod(dark,c,d,.035,.03);rod(ink,c,a,.018,.022)}
 if(!k)for(let i=-1;i<=1;i++)rod(ivory,[i*.063,Y+.143,-.366],[i*.063+.024,Y+.222,-.314],.018,.016,.27);
 if(k===1){pose(9);for(let j of [0,1]){let last;for(let i=0;i<=10;i++){let a=[.123+i*.051,Y+.105+j*.148+.061*Math.sin(i*.79+j),.11+i*.052];if(last)quad(0x3ee3ff,last,a,[a[0],a[1]-.067,a[2]],[last[0],last[1]-.067,last[2]],.45);last=a}}}
 if(k===3){pose(10);ring(gold,0,Y+.057,.214,.429,.042)}
 }else{
 let hair=k===2?ivory:ink;
 if(k===2)for(let s of S){for(let j=0;j<3;j++){rod(j===1?0xe5cdb3:ivory,[s*(.041+.055*j),Y+.151,-.284+j*.022],[s*(.154+.046*j),Y+.302-j*.014,-.075],.075,.008);rod(ivory,[s*.229,Y+.12,-.184+j*.036],[s*(.254+.029*j),Y-.246+j*.061,-.223+j*.042],.058,.005)}}
 oval(hair,0,Y+.108,-.035,.284,.187,.264);
 for(let s of S){rod(hair,[0,Y+.138,-.309],[s*.212,Y+.201,-.202],.067,.088);rod(hair,[s*.216,Y+.175,-.193],[s*.213,Y-.196,-.196],.07,0);if(k===5){rod(ink,[s*.174,Y+.157,-.04],[s*.315,Y+.309,.021],.101,.069);rod(blood,[s*.315,Y+.309,.021],[s*.305,Y+.485,.047],.075,0,.31)}}
 if(k===2){loft(blood,[[Y+.234,0,.022,.047],[Y+.452,0,.062,.128,.11],[Y+.53,0,.136,.106],[Y+.505,0,.297,0]]);for(let i=0;i<4;i++)rod(0xff4255,[0,Y+.323+i*.042,-.039],[.126,Y+.397+i*.04,.064],.017,0)}
 if(k===4){loft(ink,[[Y+.167,0,-.066,.308],[Y+.23,0,-.066,.288],[Y+.256,0,-.066,0]],12);loft(gold,[[Y+.16,0,-.066,.31],[Y+.244,0,-.066,.333]],10,.26);for(let j=0;j<10;j++){let a=j*.62832;rod(gold,[.29*Math.sin(a),Y+.207,-.066-.29*Math.cos(a)],[.396*Math.sin(a),Y+(j%2?.365:.458),-.066-.396*Math.cos(a)],.095,0,.33,4)}gem(blood,0,Y+.24,-.393,.061)}
 }
 pose(0);let W=k===4?.286:.213;
 loft(cloth,[[k===3?.034:.249,0,.025,k===3?.34:.244,.207],[.411,0,0,.18,.157],[Y-.267,0,0,W,.19],[Y-.155,0,0,.147,.135]],10);
 loft(ink,[[.34,0,0,.226,.205],[.417,0,0,.215,.187]]);gem(gold,0,.379,-.213,.061);
 for(let s of S){
 pose(0);rod(dark,[s*.143,.58,.05],[s*.413,Y+.061,.204],.148,0);rod(gold,[s*.129,.569,-.11],[s*.413,Y+.061,.204],.028,0,.24);
 pose(9);quad(dark,[0,.69,.15],[s*.207,.67,.15],[s*.439,.141,.422],[0,.201,.461]);
 if(k!==3){pose(s);rod(shadow,[s*.102,.345,0],[s*.147,.09,0],.095,.078);oval(ink,s*.152,.085,-.064,.109,.087,.161);rod(dark,[s*.146,.139,0],[s*.14,.211,0],.1,.104)}
 pose(s*2);let x=s*(W+.103),y=Y-.402,A=[s*W,Y-.265,0],H=[x,y,-.263];rod(cloth,A,H,.118,.081);oval(U?gold:k===4?steel:dark,...A,.132,.109,.137);oval(k===3?skin:shadow,...H,.097,.091,.105);
 if(k===5){for(let j=-1;j<=1;j++)rod(ivory,[x+j*.05,y,-.32],[x+j*.056,y-.086,-.391],.025,0)}
 else if(k===1||s>0){if(k===3){rod(gold,[x,.02,-.262],[x,1.218,-.262],.029);ring(gold,x,1.19,-.266,.163,.031);oval(blood,x,1.19,-.276,.114,.127,.116,.83);oval(ivory,x+.035,1.233,-.377,.032,.033,.021,.6)}else{
 rod(gold,[x-.136,y,-.383],[x+.136,y,-.383],.022);if(k===2)ring(gold,x,y,-.391,.137,.028);
 if(k===2){rod(steel,[x,y,-.39],[x+.51,y+.305,-1.15],.029,0,.08,5);for(let j of [-1,1])rod(gold,[x+.117*j,y,-.382],[x+.085*j,y-.044,-.256],.018,.016)}else{
 let a=[x,y,-.39],t=[x+s*.313,y+(k===1?.089:.317),-.737],c=k===1?0x62dfff:steel;
 for(let j of [-1,1]){let b=[x+s*.079,y+.063+j*.09,-.475],d=[x+s*.22,y+(k===1?.072:.219)+j*.066,-.631],e=[x+s*.16,y+(k===1?.064:.163),-.608];tri(c,a,b,e,.1);tri(j===1?(k===1?0xa5f7ff:ivory):c,b,d,e,.18);tri(c,d,t,e,.17);rod(ink,a,b,.012,.009,0,4);rod(ivory,b,d,.008,.006,.16,4);rod(ivory,d,t,.006,0,.17,4)}
 }}}
 else if(k===4){let shape=[[-.221,.21],[0,.31],[.221,.21],[.186,-.171],[0,-.317],[-.186,-.171]];plate(trim,x,y,-.387,shape);plate(0x622554,x,y,-.407,shape.map(p=>p.map(a=>a*.84)));rod(gold,[x,y-.205,-.439],[x,y+.193,-.439],.036);rod(gold,[x-.135,y+.062,-.439],[x+.135,y+.062,-.439],.033)}
 }
 if(k===5)for(let s of S){pose(3);let a=[s*.69,1.279,.201],last=[s*.158,.619,.145];for(let p of [[s*.413,.206,.451],[s*.51,.531,.423],[s*.754,.409,.457],[s*.779,.727,.411],[s*1.03,.581,.44],[s*.96,.956,.333],[s*1.227,1.203,.341]]){tri(wineColor(p),a,last,p);rod(ink,last,p,.017);rod(shadow,a,p,.031,.011);last=p}rod(blood,[s*.145,.593,.142],a,.071,.043);rod(ink,a,last,.048,.021);rod(ivory,a,[s*.784,1.456,.135],.063,0);rod(ivory,last,[s*1.334,1.111,.333],.032,0)}
 function wineColor(p){return p[1]<.6?0xa92443:0x751536}
 // III
 pose(0);
 for(let s of S){rod(U?gold:shadow,[0,Y-.343,-.21],[s*W,Y-.211,-.14],.033,.021,.13);if(U||k===4){let x=s*(W+.04);rod(trim,[x,Y-.25,-.028],[x+s*.154,Y-.031,.061],.1,0,.24,5);rod(trim,[x-.105,Y-.289,-.105],[x+.105,Y-.289,-.105],.022)}}
 gem(U?gold:steel,0,Y-.343,-.229,.091);gem(k===1?0xdc43ff:blood,0,Y-.343,-.249,.063,.62);
 // Fluted vambraces, greaves, doublets and pauldrons
 for(let s of S){
 let X=s*(W+.103),y=Y-.402,armor=U?(k===1?0x473758:0x582532):k===4?0x53495e:dark,edge=U?trim:k===4?steel:0x78535c;
 pose(s*2);let cuff=[X*.941,y+.047,-.17];rod(armor,[X*.84,y+.092,-.097],cuff,.116,.103);rod(edge,cuff,[X*.973,y+.037,-.191],.104,.1,.02);
 for(let j=0;j<3;j++)rod(k===3?skin:0x433349,[X-.062,y+.045-j*.038,-.33],[X+.051,y+.045-j*.038,-.34],.025,.026,0,4);
 if(k!==3){pose(s);loft(armor,[[.086,s*.154,-.061,.105,.153],[.136,s*.15,-.054,.109,.14],[.177,s*.147,-.014,.093,.097],[.232,s*.142,0,.111,.098]],8);rod(edge,[s*.141,.221,0],[s*.14,.24,0],.11,.11,0,8);if(U)gem(trim,s*.144,.172,-.127,.053)}
 pose(0);let z=-.224;for(let j=0;j<2;j++){let u=Y-.359-j*.069;quad(armor,[0,u,z],[s*.198,u+.084,-.116],[s*.187,u+.013,-.116],[0,u-.072,z]);rod(edge,[0,u-.072,z],[s*.187,u+.013,-.116],.009,.011,0,4)}
 if(U||k===4){let x=s*(W+.047),p=Y-.27;loft(armor,[[p-.085,x,-.024,.134,.154],[p,x,-.018,.163,.173],[p+.092,x,-.006,.093,.117],[p+.134,x,0,0]],8);rod(trim,[x,p-.049,-.024],[x,p-.026,-.024],.151,.161,.05,8);gem(trim,x,p+.013,-.202,.048)}
 pose(9);for(let j=0;j<3;j++){let X=s*(.16+j*.153);tri(j%2?dark:cloth,[s*.192,.69,.14],[X,.125+j*.024,.444],[X-s*.169,.163,.416])}
 }
 if(k===3){pose(0);plate(dark,0,.239,-.204,[[0,.166],[.161,-.112],[0,-.177],[-.161,-.112]]);gem(gold,0,.226,-.227,.069);gem(blood,0,.226,-.242,.049)}
 if(k===5){pose(10);for(let s of S){rod(skin,[s*.035,Y+.11,-.323],[s*.113,Y+.197,-.258],.062,.077);rod(ink,[s*.038,Y+.085,-.348],[s*.212,Y+.132,-.273],.028,.012)}}
 if(!U)return;
 for(let s of S){
 pose(10);
 if(k===1)for(let j=0;j<3;j++)rod(steel,[-.035,Y+.165+.035*j,-.357+.025*j],[.037,Y+.179+.035*j,-.345+.025*j],.009,.01,.06,4);
 if(k===3)rod(gold,[0,Y+.083,-.385],[s*.232,Y+.157,-.318],.025,.018);
 if(k<4){rod(k===1?steel:gold,[s*.185,Y+.127,-.239],[s*.288,Y+.356,-.145],.067,0,.27);}
 if(k===3)for(let j=0;j<6;j++){let a=(j+.5)*.5236;let p=r=>[s*r*Math.sin(a),Y+.057+r*Math.cos(a),.214];rod(gold,p(.393),p(.52),.042,0,.35,4)}
 if(k===4)rod(gold,[0,Y+.137,-.396],[s*.303,Y+.284,-.19],.039,.017,.32);
 if(k===5)rod(gold,[s*.147,Y+.09,-.228],[s*.343,Y+.304,-.043],.055,0,.22);
 pose(9);for(let j=0;j<3;j++){let a=[s*.178,.642,.15],c=[s*(.528+j*.084),.105+j*.135,.517];tri(k===3?gold:k===1?shadow:blood,a,c,[s*.415,.36+j*.111,.381]);rod(k===1?steel:gold,a,c,.023,.006,.18,4)}
 if(k===2){pose(3);let a=[s*.49,.941,.17];for(let p of [[.678,.831],[.593,.597],[.396,.442]]){tri(blood,a,[s*.177,.591,.165],[s*p[0],p[1],.34]);rod(gold,a,[s*p[0],p[1],.34],.02,.009)}}
 pose(0);rod(gold,[0,.268,-.213],[s*.194,.386,-.165],.016);if(k===3)rod(gold,[0,.38,-.167],[s*.178,.041,-.189],.019);
 }
 if(k===4){pose(-2);for(let s of S)for(let a of [-1,1])gem(gold,-.389+s*.159,Y-.402+a*.15,-.445,.051)}
 if(k===3){pose(2);for(let j=0;j<8;j++){let p=r=>[.316+r*Math.sin(j*.7854),1.19+r*Math.cos(j*.7854),-.262];rod(gold,p(.137),p(.236),.036,0,.38,4)}}
}
// The night shift. Rounded copper helmet, patched overalls, ore basket.
function prospector({rod,loft,oval,tri,quad,pose}){
 const ink=0x23192a,coal=0x3b2932,hide=0x603925,rust=0x957354,bronze=0xda901b,brass=0xd39a4b,skin=0x90a444,shade=0x677d34,cream=0xffefbc,teal=0x653921,S=[-1,1];
 const stud=(x,y,z,r=.019)=>oval(brass,x,y,z,r,r,r,.14,5);
 // Snout, brows, snaggleteeth and pierced ears
 pose(10);
 for(let s of S){
 for(let i=0;i<14;i++){let point=j=>{let t=j/14;return [s*.064,.851+.187*Math.sin(t*3.14159),-.145-.247*Math.cos(t*3.14159)]};rod(0xac6620,point(i),point(i+1),.009,.009,0,5)}
 for(let j=0;j<4;j++)rod(0x25231c,[s*(.217+.008*j),.845,-.293+j*.018],[s*.261,.753-j*.008,-.244+j*.015],.023,.003);
 for(let j=0;j<3;j++)oval(0x7c642f,s*(.168+.013*j),.695-.009*(j%2),-.403+.007*j,.005,.004,.004,0,5);
 }
 loft(skin,[[.502,0,-.26,0],[.523,0,-.25,.146,.14],[.571,0,-.213,.208,.205],[.649,0,-.181,.241,.239],[.704,0,-.17,.265,.246],[.746,0,-.164,.264,.229],[.805,0,-.16,.261,.247],[.864,0,-.151,.26,.226],[.934,0,-.134,.156,.159],[.946,0,-.12,0]],24);
 oval(skin,0,.578,-.316,.177,.077,.118,0,18);
 oval(0xa4b455,0,.548,-.391,.108,.049,.052,0,14);for(let j=-10;j<10;j++){
 const p=(i,t,d=0)=>{let q=i/10;return [q*.161,.622+.048*q*q+t*.034*Math.sqrt(1-q*q),-.442+.072*q*q+d]};
 quad(0x260e10,p(j,-1),p(j,1),p(j+1,1),p(j+1,-1));
 for(let h of [-1,1])rod(h<0?0xb59d54:0x829033,p(j,h,.004),p(j+1,h,.004),.011,.011,0,5)
 }
 for(let j=-3;j<=3;j++){let x=j*.033,y=.622+.0018*j*j,z=-.443+.003*j*j;rod(0xf4ddba,[x,y+.031,z],[x,y+.009,z-.003],.018,.006,0,7);if(Math.abs(j)<3)rod(cream,[x+.009,y-.03,z],[x+.009,y-.012,z-.002],.015,.003,0,6)}
 for(let s of S){
 let tip=[s*.557,.894,.025],p=(x,y,z)=>[s*x,y,z],edge=[p(.205,.783,-.2),p(.29,.82,-.184),p(.414,.862,-.106),tip,p(.425,.786,-.058),p(.426,.752,-.067),p(.387,.746,-.092),p(.32,.656,-.138),p(.242,.628,-.158),p(.21,.679,-.177)];
 for(let i=0;i<10;i++){let j=(i+1)%10,u=edge[i],v=edge[j],r=k=>[.034,.026,.018,.003,.009,.008,.01,.021,.03,.04][k];tri(i<3?0x955630:0xc18b4d,u,v,p(.295,.745,-.117));tri(shade,v,u,p(.301,.747,-.01));rod(skin,u,v,r(i),r(j),0,8)}
  oval(skin,s*.155,.692,-.344,.081,.042,.061,0,14);oval(0x5d4422,s*.111,.749,-.381,.077,.054,.044,0,16);oval(cream,s*.108,.747,-.408,.065,.038,.027,0,16);oval(0xb77824,s*.092,.75,-.431,.028,.029,.009,0,12);oval(ink,s*.09,.75,-.44,.017,.021,.007,0,12);oval(cream,s*.105,.766,-.449,.007,.007,.004,.8,5);
 for(let j=0;j<4;j++){let brow=0x151315+j*0x030303;let last;for(let i=0;i<=6;i++){let t=i/6,q=[s*(.02+.194*t+j*.004),.792+.038*t-.013*Math.sin(t*6)+j*.005,-.443+.075*t*t+j*.002];if(last)rod(brow,last,q,.011,i===6?0:.013,0,6);last=q}}
  rod(cream,[s*.105,.608,-.418],[s*.113,.666,-.422],.022,.003,.02,9);rod(shade,[s*.118,.595,-.413],[s*.168,.658,-.394],.009,.014);
 for(let j=0;j<3;j++)oval(0x446127,s*(.154+j*.021),.68+.011*(j%2),-.387+j*.009,.008,.007,.006,0,4)
 }
 loft(0xb39443,[[.665,0,-.474,0],[.673,0,-.472,.044,.052],[.693,0,-.464,.066,.079],[.713,0,-.454,.067,.079],[.747,0,-.432,.051,.067],[.785,0,-.391,.034,.045],[.802,0,-.378,0]],16);for(let s of S){oval(0xa69c41,s*.05,.699,-.451,.035,.029,.044,0,12);oval(0x462815,s*.056,.685,-.484,.019,.011,.01)}
 loft(bronze,[[.835,0,-.149,.287,.256],[.929,0,-.145,.274,.241],[.989,0,-.142,.222,.192],[1.036,0,-.14,.124,.109],[1.059,0,-.14,0]],28);
 loft(0x50382a,[[.85,0,-.15,.296,.269],[.91,0,-.15,.292,.259]],28);loft(brass,[[.837,0,-.165,.321,.302],[.857,0,-.165,.324,.302],[.868,0,-.151,.287,.256]],28);
 for(let s of S){rod(brass,[s*.064,.941,-.36],[s*.058,1.041,-.13],.023,.018);for(let j=0;j<3;j++)stud(s*(.124+.062*j),.882,-.151-.26*Math.sqrt(1-((.124+.062*j)/.294)**2),.014)}
 for(let [z,r,c,l] of [[-.442,.091,coal,0],[-.469,.082,brass,.1],[-.483,.07,coal,0],[-.501,.065,0xffdb86,.73]])rod(c,[0,.924,z+.048],[0,.924,z],r,r,l,24);oval(0xfff4cf,0,.924,-.501,.057,.057,.019,1.3,18);
 // bib, shoulder straps, breeches and tool belt
 pose(0);rod(hide,[-.163,.542,-.12],[.164,.357,-.195],.036);rod(brass,[0,.452,-.195],[0,.452,-.227],.051,.051,.05,4);rod(hide,[0,.452,-.226],[0,.452,-.234],.032,.032,0,4);oval(hide,.214,.311,-.093,.069,.073,.063);stud(.223,.325,-.154);loft(teal,[[.222,0,.025,.171,.135],[.351,0,0,.219,.191],[.506,0,0,.21,.165],[.627,0,0,.149,.131]],12);oval(hide,0,.558,-.03,.228,.067,.177);
 loft(coal,[[.302,0,0,.224,.197],[.378,0,0,.229,.201]],12);rod(brass,[0,.34,-.201],[0,.34,-.223],.065,.058,.1,4);rod(ink,[0,.34,-.22],[0,.34,-.23],.032,.032,0,4);
 for(let s of S){pose(0);rod(hide,[s*.166,.538,-.096],[s*.088,.376,-.174],.033,.028);stud(s*.113,.427,-.181);stud(s*.151,.341,-.155);
 pose(s);rod(0x403b3a,[s*.113,.288,.018],[s*.135,.115,-.034],.104,.075);oval(coal,s*.142,.085,-.066,.116,.082,.166);oval(hide,s*.142,.094,-.142,.108,.069,.11);rod(hide,[s*.136,.135,-.03],[s*.136,.182,-.03],.112,.103);stud(s*.173,.161,-.132);
 pose(s*2);let x=s*.318;rod(rust,[s*.187,.49,0],[s*.28,.38,-.085],.103,.09,0,12);rod(skin,[s*.28,.382,-.078],[x,.298,-.24],.089,.056);rod(hide,[s*.301,.35,-.141],[x,.307,-.211],.099,.087);rod(0x384424,[s*.301,.35,-.141],[x,.307,-.211],.1,.09,0,12);for(let t of [0,.8])rod(hide,[s*(.301+.017*t),.35-.043*t,-.141-.07*t],[s*(.304+.017*t),.342-.043*t,-.154-.07*t],.102-.009*t,.101-.009*t,0,12);stud(x,.387,-.205);
 oval(0x3d512a,x,.288,-.244,.086,.085,.079);for(let j=0;j<3;j++){let y=.329-.04*j;oval(0x46552a,x,y,-.316,.066,.027,.035,0,10);rod(shade,[x-s*.032,y,-.333],[x-s*.053,y-.008,-.315],.024,.018)}rod(0x61723b,[x-s*.078,.312,-.265],[x-s*.039,.35,-.315],.041,.028);
 }
 pose(2);rod(0x724525,[.316,.157,-.297],[.38,.797,-.31],.029,.023,0,12);
 for(let s of S){for(let j=0;j<8;j++){let q=(i,h,z)=>{let t=i/8;return [.38+s*t*(s>0?.214:.154),.74-.117*t*t+h*.043*(1-t*t),-.31+z*.037*(1-t)]};for(let h of S){quad(0x514c50,q(j,h,0),q(j+1,h,0),q(j+1,0,-1),q(j,0,-1));quad(0x807d7f,q(j,h,0),q(j+1,h,0),q(j+1,0,1),q(j,0,1))}rod(0xc8bdb3,q(j,0,-1),q(j+1,0,-1),.003,.002)}}rod(0x473d3a,[.373,.67,-.31],[.379,.782,-.31],.052,.046,0,8);stud(.376,.708,-.361,.012);
  pose(12);loft(hide,[[.264,0,.232,.163,.129],[.6,0,.251,.218,.174]],10);for(let y of [.321,.535,.592])loft(bronze,[[y,0,.25,.195+(y-.32)*.11,.181],[y+.022,0,.25,.195+(y-.32)*.11,.181]],10);
 for(let j=-2;j<=2;j++)rod(brass,[j*.071,.58,.241],[j*.086,.694-.032*Math.abs(j),.263],.069,.027,.21,5)
}
