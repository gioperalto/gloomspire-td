// Pack woodcuts. Ridged tufts carry two tones right out to their points.
export function sculpt(k,up,{rod,loft,oval,tri,quad,pose}){
 const S=[-1,1],man=k===0&&!up,dog=k===1,rake=k===2,stag=k===3,tank=k===4,king=k===5,
 ink=0x191425,night=0x302339,hide=0x713529,gold=0xf99832,honey=0xffdc77,cream=0xfff2d5,red=0xd22931,ice=0x60fffc,iron=0x475477,silver=0xb1d7e3,
 fur=(up?[0xa95129,0x242044,0x6c1e30,0x282033,0x526688,0xe6faff]:[0xe28a59,0x546281,0xb54922,0x524052,0x342f43,0x26335a])[k],
 light=(up?[0xffb960,0x6654ac,0xff492d,0x71647d,0xc0d3e2,cream]:[0xffad62,0xa5c3d7,0xff8c32,0xb4a384,0x86737c,0xbdcde0])[k],
 aura=stag||dog&&up||king&&up?ice:0xffac24, metal=king||up&&!tank?gold:silver,
 y=[.934,.823,.882,.91,.915,.998][k],z=dog?-.204:king||rake?-.16:-.108;
 function spike(c,d,a,b,w,h=w,e=0){let [x,y,z]=a,[X,Y,Z]=b,t=Math.hypot(X-x,Z-z),u=t?(Z-z)/t:1,v=t?(x-X)/t:0,r=Math.hypot(t,Y-y),p=[x+w*u,y,z+w*v],q=[x-w*u,y,z-w*v],f=h*(Y-y)/r,l=[x-v*f,y-h*t/r,z+u*f],m=[2*x-l[0],2*y-l[1],2*z-l[2]];tri(c,p,l,b,e);tri(d,l,q,b,e);tri(c,q,m,b,e);tri(d,m,p,b,e);quad(c,p,m,q,l,e)}
 function jewel(c,x,y,z,w,h,e=.4){for(let s of S)tri(c,[x,y+h,z],[x+s*w,y,z],[x,y-h,z],e)}
 function arc(x,y,z,r,c,start,end,n,w,e){for(let i=0;i<n;i++){function at(j,d){let a=start+(end-start)*j/n;return [x+d*Math.cos(a),y+d*Math.sin(a),z]}quad(c,at(i,r),at(i+1,r),at(i+1,r-w),at(i,r-w),e)}}
 // Heavy cheek planes, layered slant eyes, split muzzle.
 pose(dog?12:10);
 let mask=stag?cream:fur;
 loft(mask,[[-.205,0,-.07,.04],[-.15,0,-.03,.19,.16],[-.065,0,0,.26,.211],[.104,0,.008,.245,.212],[.198,0,.022,.178,.143],[.23,0,.045,0]].map(([a,x,b,...r])=>[y+a,x,z+b,...r]),12);
 for(let s of S){
 function pt(x,h,d){return [s*x,y+h,z+d]}
 if(!man){
 let a=stag?.38:rake?.353:.276,H=stag?.146:rake?.245:dog?.436:.35;
 loft(fur,[[y+.048,s*.184,z+.01,.097,.069],[y+.154,s*.202,z+.03,.098,.078],[y+H,s*a,z+.095,0]],7);
 tri(ink,pt(.13,.128,-.029),pt(.277,.13,-.022),pt(a,H,.077));tri(0xde7154,pt(.168,.151,-.037),pt(.251,.155,-.035),pt(.212+(a-.212)*.77,H*.8,.039));
 for(let j=0;j<3;j++)spike(j===2?light:fur,j===2&&!stag?cream:light,pt(.183,.046-j*.057,-.045),pt(.36-j*.034,.074-j*.132,.047-j*.046),.107,.093);
 }
 let A=pt(.022,.025,-.222),B=pt(.227,.126,-.145),C=pt(.177,-.031,-.193),D=pt(.067,-.044,-.223);
 quad(ink,A,B,C,D);tri(stag?0xc69d73:light,A,B,pt(.113,.142,-.181));
 quad(aura,pt(.048,.012,-.23),pt(.192,.078,-.181),pt(.153,-.008,-.21),pt(.084,-.023,-.231),.98);
 tri(cream,pt(.079,.01,-.235),pt(.134,.041,-.219),pt(.109,-.009,-.231),1);
 if(man){for(let j=0;j<3;j++)spike(hide,0xc15122,pt(.166-j*.061,-.087,-.144),pt(.162-j*.071,-.239-j*.056,-.206-j*.02),.09,.095);
 spike(0xf58132,hide,pt(.029,-.066,-.225),pt(.203,-.094,-.211),.055);
 }else if(stag){
 rod(ink,pt(.035,-.078,-.235),pt(.051,-.149,-.281),.021,0);
 for(let j=0;j<3;j++)rod(cream,pt(.054+j*.036,-.121,-.257+j*.022),pt(.05+j*.032,-.222+j*.023,-.262+j*.022),.024,.01,0,4);
 // Forked antlers with burning terminal buds.
 let prev=pt(.123,.12,.025);
 for(let j=0;j<3;j++){let end=[pt(.264,.261,.03),pt(.41,.334,.091),pt(.443,up?.572:.495,.122)][j];rod(up?cream:hide,prev,end,.058-j*.012,j===2?0:.049-j*.013);if(j!==2||up){let tip=pt([.113,.266,.333][j],[.399,.469,.509][j]+(up?.023:0),-.057);rod(up?cream:hide,end,tip,.04,0);spike(ice,cream,tip,[tip[0],tip[1]+.071,tip[2]],.021,.022,.83)}prev=end}
 }else{
 rod(cream,pt(.114,-.084,-.302),pt(.091,-.204,-.333),.035,0,.2);
 rod(cream,pt(.064,-.176,-.326),pt(.055,-.118,-.342),.019,0);
 }
 }
 if(man){oval(0xd56d47,0,y-.037,z-.223,.059,.045,.05);loft(red,[[y+.128,0,z,.273,.245],[y+.224,0,z+.025,.236,.21],[y+.305,0,z+.074,.149],[y+.331,.025,z+.12,0]],12);rod(hide,[0,y+.113,z],[0,y+.172,z],.268,.27);rod(gold,[0,y+.161,z],[0,y+.177,z],.275);oval(honey,.025,y+.334,z+.12,.064)}
 else if(stag){loft(cream,[[y-.175,0,z-.213,.059,.045],[y-.103,0,z-.183,.112,.087],[y+.076,0,z-.14,.06,.09],[y+.14,0,z-.15,0]],7);jewel(ink,0,y+.14,z-.187,.052,.081);jewel(ice,0,y+.14,z-.19,.032,.054,.91)}
 else{
 oval(ink,0,y-.119,z-.215,.164,.088,.13);oval(0xaf2040,0,y-.155,z-.312,.074,.028,.042,0,6);
 for(let s of S)oval(dog&&up?iron:cream,.059*s,y-.061,z-.244,.091,.064,.102,0,7);
 loft(ink,[[y-.079,0,z-.34,0],[y-.024,0,z-.34,.079,.047],[y+.014,0,z-.327,.065,.047],[y+.028,0,z-.308,0]],7);rod(silver,[-.033,y+.008,z-.375],[.014,y+.008,z-.375],.008);
 for(let j=0;j<4;j++)spike(rake?red:fur,rake?gold:light,[0,y+.162-j*.033,z+.055+j*.037],[0,y+(rake?(up?.489:.379):.28)-j*.062,z+.152+j*.084],.091,.094);
 if(king||tank&&up){for(let s of S){spike(metal,honey,[s*.113,y+.122,z-.161],[s*.197,y+.313,z-.074],.058);rod(metal,[0,y+.108,z-.21],[s*.205,y+.149,z-.121],.028)}spike(metal,cream,[0,y+.118,z-.184],[0,y+.358,z-.089],.069);jewel(aura,0,y+.136,z-.235,.042,.058,.9)}
 }
 pose(0);
 const W=[.209,.219,.269,.177,.315,.349][k],coat=k===0?0x278274:fur;
 if(dog){oval(fur,0,.434,.089,.226,.272,.361);oval(fur,0,.559,-.091,.278,.327,.248);rod(up?0x893fc1:hide,[0,.571,-.104],[0,.66,-.149],.296,.289);for(let s of S)for(let j=0;j<3;j++){let a=j*.124;spike(fur,light,[s*.134,.663-a*.35,-.053+a],[s*(.26-j*.039),.84-j*.067,.247+a],.124,.094);if(up)spike(0x6255da,ice,[s*.099,.69,-.066+a],[s*(.194-j*.03),1.09-j*.107,.18+a],.067,.085,.55)}}
 else{
 loft(coat,[[.264,0,.018,.112],[.387,0,.022,.187,.153],[.511,0,.024,.164,.138],[.72,0,.015,W,.198],[.837,0,.023,W*.891,.166],[.942,0,0,.123]],10);
 rod(hide,[0,.366,.018],[0,.452,.018],.208,.195,0,10);jewel(metal,0,.416,-.192,.056,.063);
 for(let s of S){for(let j=0;j<3;j++){
 let a=j*.085;spike(k===0?red:king?light:fur,k===0?0xff6835:light,[s*(W-.102),.764,.007+a*.5],[s*(W+.093-a),.84-j*.118,.246+a*.34],.135,.113);
 spike(k===0?red:light,k===0?hide:cream,[s*.088,.728,-.093],[s*(.235-a),.656-j*.08,-.153],.09,.088);
 }
 if(stag)for(let i=0;i<3;i++){let a=.664-i*.078;rod(cream,[s*.041,a,-.191],[s*(.209-i*.019),a+.042,-.027],.02,.01);rod(cream,[s*.041,a,-.191],[0,a-.045,-.17],.02,.016)}
 }
 }
 // Hocked feet and separated toes.
 for(let s of S)for(let row=0;row<(dog?2:1);row++){
 let X=s*(stag?.12:king?.186:.144),Z=dog?(row?-.157:.259):.036*s,F=k===0?hide:fur;
 pose(row?-s:s);
 loft(F,[[.059,X,Z,.068],[.161,X,Z+.042,.078],[.267,X,Z-.023,.107],[.38,X*.82,Z,.126],[.491,X*.67,Z,.081]],7);
 if(!dog)rod(tank?metal:hide,[X,.133,Z+.028],[X,.201,Z+.023],.088,.096);
 loft(k===0||stag?night:F,[[.004,X,Z-.064,.108,.139],[.073,X,Z-.069,.114,.141],[.142,X,Z,.073,.103],[.163,X,Z,.013]],8);
 if(!man)for(let j=-1;j<2;j++)rod(cream,[X+j*.058,.062,Z-.145],[X+j*.063,.006,Z-.233+.025*Math.abs(j)],.036,0,0,5)
 }
 pose(9);
 if(k===0){for(let s of S){let a=[s*.144,.766,.174],b=[s*.093,.621,.331],p=[s*.244,.414,.425];rod(red,a,b,.073,.069);spike(red,0xef4824,b,p,.08);}
 if(up){arc(0,.629,.355,.196,silver,0,6.284,14,.044,0);for(let j=0;j<10;j++){let a=.6283*j;spike(cream,silver,[.18*Math.sin(a),.629+.18*Math.cos(a),.359],[.088*Math.sin(a),.629+.088*Math.cos(a),.385],.033,.027)}}}
 else if(stag){for(let j=-3;j<=3;j++)spike(up?night:0x216466,j%2?0x34aba8:light,[j*.065,.78,.148],[j*.099,.168+.033*Math.abs(j),.344-.056*Math.abs(j)],.108,.072)}
 else {let a=[0,dog?.439:.378,dog?.329:.132],b=[.069,dog?.533:.345,.394],p=[.163,dog?.801:.493,dog?.46:.506];rod(fur,a,b,.077,.093);rod(fur,b,p,.093,.119);spike(dog&&up?ice:light,cream,p,[.104,dog?.97:.717,dog?.426:.54],.131,.123,dog&&up?.45:0)}
 if(dog){
 pose(0);
 for(let s of S){
 for(let j=0;j<3;j++){
 let a=[s*.203,.61-j*.071,-.088+j*.064],p=[s*(.405-j*.029),.66-j*.129,.05+j*.081];
 spike(fur,light,a,p,.111,.103);rod(up?ice:honey,[s*.242,.669-j*.083,-.094+j*.062],p,.021,0,.53);
 }
 for(let j=0;j<3;j++)rod(up?ice:gold,[s*.118,.652-j*.046,.029+j*.125],[0,.697-j*.045,.16+j*.12],.028,.018,.29);
 }
 if(up)for(let j=0;j<3;j++){let t=.122*j;spike(light,ice,[0,.716-t*.46,.091+t],[0,1.108-t*.726,.306+t],.085,.104,.72)}
 return;
 }
 pose(0);
 if(king){let R=up?.496:.438;arc(0,.917,.267,R,gold,-.462,3.604,24,.04,.39);arc(0,.917,.27,R-.057,aura,-.462,3.604,24,.014,.94);for(let j=-4;j<=4;j++){let a=.425*j;spike(gold,honey,[R*Math.sin(a),.917+R*Math.cos(a),.268],[(R+.116)*Math.sin(a),.917+(R+.116)*Math.cos(a),.289],.046,.032,.32)}}
 for(let s of S){
 pose(2*s);
 let x=s*(W+(tank?.049:.114)),h=stag?.305:rake?.411:.452,r=king?.139:tank?.118:stag?.061:.104,A=[s*W*.92,.741,.01],B=[x,.491,.04],C=[x,h,-.19];
 rod(coat,A,B,r*1.18,r);rod(fur,B,C,r*.876,r*1.029);
 rod(stag?cream:hide,[x,h+.05,-.049],[x,h+.017,-.136],r*1.146,r*1.123);rod(metal,[x,h+.018,-.119],[x,h+.011,-.146],r*1.182);
 oval(man?hide:fur,...C,r*1.052,r*1.105,r*1.096,0,7);
 if(tank||king){let d=king?.201:.144,t=s*(W+(tank?-.014:.014)),c=tank?iron:up?0x286298:hide;
 loft(c,[[.612,t,.028,d*.91],[.729,t,.029,d*1.111],[.85,t,.048,d*.929],[.926,t,.054,d*.687],[.955,t,.06,0]],8);
 rod(metal,[t,.68,.026],[t,.729,.026],d*1.12,d*1.136,0,8);
 for(let j=-1;j<=1;j++){spike(metal,cream,[t,.88,.054+j*.093],[t+s*(up?.147:.101),up?1.191-Math.abs(j)*.085:1.035,.086+j*.193],.078,.069);}
 jewel(aura,t,.771,-d-.004,.047,.083,.78);
 if(tank&&up)for(let j=-1;j<=1;j++)rod(ice,[t+.047*j,.647,.211],[t+.047*j+.058,.822,.223],.014,.008,.68,4)
 }
 if(rake&&up){
 rod(ink,[x,.493,.044],[x,.456,-.083],.141,.127);
 for(let j=-1;j<=1;j++)spike(red,0xff7528,[x+.06*j,.56,-.005],[x+.095*j,.806,.206],.051,.062,.53);
 }
 if((k===0||tank)&&(s===1||up||tank)){
 // Broad bearded axe; the edge and cheek have separate facets.
 let Y=tank?.858:.821;
 rod(hide,[x,.197,-.159],[x,Y+.126,-.304],.034,.046);rod(gold,[x,.19,-.159],[x,.246,-.167],.049);rod(metal,[x,Y-.068,-.278],[x,Y+.072,-.298],.071);
 for(let j of tank&&up?S:[-1])for(let f of S){let a=[x+f*.065,Y+.069,-.29],b=[x+f*.061,Y-.055,-.29],p=[x+f*.041,Y+.132,-.288+j*.143],q=[x+f*.036,Y-.136,-.288+j*.139];quad(iron,a,b,q,p);quad(up?ice:cream,p,q,[x,Y-.184,-.288+j*.163],[x,Y+.167,-.288+j*.181],up?.48:.163);tri(silver,[x,Y-.183,-.288+j*.163],q,[x+f*.031,Y-.013,-.288+j*.071]);tri(silver,a,p,[x,Y+.167,-.288+j*.181])}
 }else if(!man){
 for(let j=-1;j<2;j++){let a=[x+j*r*.57,h,-.236],b=[x+j*r*.682,h-.044,-.331],p=[x+j*r*.776,h-(stag?.244:.151),up||king?-.488:-.395];
 rod(rake&&up?red:fur,a,b,r*.427,.037);rod(rake&&up?0xff4322:stag&&up?ice:cream,b,p,.041,0,up?.54:.17);}
 if(rake||stag||king&&up)for(let j=0;j<3;j++)spike(stag?night:fur,stag?ice:light,[x,.557+j*.071,.012],[x+s*.068,.633+j*.096,.245-j*.024],.076,.092);
 }
 }
}
