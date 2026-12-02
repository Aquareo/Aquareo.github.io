/* Society V4 — layered town illustration and activity visualization.
   Visuals are deterministic from the town state; they never consume model RNG. */
(function(root){"use strict";
const W=1100,H=690,scale=2;
const seasons=[{name:"春",grass:"#dce7ca",lawn:"#d3e0b9",tree:"#779a61",light:"#a6bf75",flower:"#e4b9b4"},{name:"夏",grass:"#d2e1bb",lawn:"#c6d8a6",tree:"#60884f",light:"#91b56b",flower:"#e1c788"},{name:"秋",grass:"#e5dfbc",lawn:"#dcd3a9",tree:"#aa9254",light:"#cdb678",flower:"#bc8059"},{name:"冬",grass:"#e5e8df",lawn:"#dbe1d6",tree:"#829681",light:"#b1bfac",flower:"#d6dcd4"}];
function hash(i){let x=Math.imul(i+137,2654435761);x^=x>>>16;return (x>>>0)/4294967296}
const pick=(a,i)=>a[Math.floor(hash(i)*a.length)];
function create(map){
let ctx=map.getContext("2d"),cache=document.createElement("canvas"),c=cache.getContext("2d");cache.width=W*scale;cache.height=H*scale;map.width=W*scale;map.height=H*scale;
let key="",activityKey="",routes=[],lights=[],season=seasons[0],lastDay=-1;
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function round(x,y,w,h,r,color,stroke){c.beginPath();c.roundRect(x,y,w,h,r);if(color){c.fillStyle=color;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=.65;c.stroke()}}
function poly(a,color,stroke){c.beginPath();a.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=.55;c.stroke()}}
function line(x,y,X,Y,color,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=color;c.stroke()}
function ellipse(x,y,rx,ry,color){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill()}
function text(s,x,y,size=9,color="#52664d"){c.font="500 "+size+"px system-ui,sans-serif";c.fillStyle=color;c.textAlign="center";c.fillText(s,x,y);c.textAlign="start"}
function tree(x,y,r,i){ellipse(x+r*.45,y+r*.62,r*.95,r*.53,"#354d3b25");rect(x-.8,y-1,1.8,r+3,"#8b795f");ellipse(x,y-r*.36,r*.87,r,season.tree);ellipse(x-r*.28,y-r*.75,r*.57,r*.66,season.light);ellipse(x+r*.37,y-r*.33,r*.49,r*.66,season.tree);ellipse(x-r*.25,y-r*.88,r*.31,r*.35,"#ffffff20");if(hash(i)>.88){for(let j=0;j<4;j++)ellipse(x+(hash(i+j*31)-.5)*r,y-r*.45+(hash(i+j*17)-.5)*r,1.3,1.3,season.flower)}}
function hedge(x,y,w,h){round(x,y,w,h,2,season.tree);line(x+1,y+1,x+w-1,y+1,season.light,.8)}
function window(x,y,w=5,h=5,occupied=true){rect(x-.7,y-.7,w+1.4,h+1.4,"#f6f0df");rect(x,y,w,h,occupied?"#7a979c":"#b0b7ae");line(x+w/2,y,x+w/2,y+h,"#dbe2d8",.55);line(x,y+h/2,x+w,y+h/2,"#dbe2d8",.55);if(occupied)lights.push([x,y,w,h]);}
function roofTiles(x,y,w,h){for(let j=1;j<4;j++)line(x+2,y+h*j/4,x+w-2,y+h*j/4,"#ffffff20",.6)}
function house(b,town,layer){
const f=b.household===null?null:town.households[b.household],occupied=!!f,i=b.id+town.seed%9999,variant=i%4,wealth=f?f.savings:0,x=b.x,y=b.y,w=b.w,h=b.h;
let roof=occupied?pick(["#9d6551","#787d82","#bd8c62","#8e9d8c","#8c735d"],i):"#a6aca2",wall=occupied?pick(["#f2e4ca","#e4d5bd","#f3ead9","#d9d9ca"],i+7):"#d5d9d0";
if(layer==="wealth"&&occupied){let t=Math.min(1,Math.log1p(wealth)/Math.log(400));roof="rgb("+Math.round(218-138*t)+","+Math.round(232-91*t)+","+Math.round(202-89*t)+")"}
round(x-1,y-2,w+3,h+5,3,season.lawn);rect(x+w*.48,y+h-4,5,7,"#e3d9c4");if(hash(i+1)>.45)hedge(x-1,y+h-1,w*.35,2.5);
let hx=x+4+(variant===3?3:0),hy=y+1,hw=w-11-(variant===3?4:0),hh=h-8;
round(hx+4,hy+6,hw+1,hh,2,"#37483328");rect(hx,hy+9,hw,hh-7,wall);poly([[hx+hw,hy+9],[hx+hw+3,hy+6],[hx+hw+3,hy+hh-3],[hx+hw,hy+hh+2]],"#b8b3a1");
if(variant===1){rect(hx-1,hy+1,hw+2,12,roof);poly([[hx-1,hy+1],[hx+3,hy-3],[hx+hw+5,hy-3],[hx+hw+1,hy+1]],"#ffffff4a");line(hx+2,hy+4,hx+hw-2,hy+4,"#f4e8d8",.7);rect(hx+hw-9,hy+3,5,4,"#a4b2ae")}
else{poly([[hx-2,hy+10],[hx+hw*.5,hy-4],[hx+hw+2,hy+10],[hx+hw,hy+14],[hx,hy+14]],roof,"#72796b");poly([[hx+hw*.5,hy-4],[hx+hw+2,hy+10],[hx+hw,hy+14],[hx+hw*.5,hy+7]],"#ffffff33");line(hx+hw*.5,hy-4,hx+hw*.5,hy+7,"#f5e1ca70",.7);roofTiles(hx,hy+7,hw,7);if(variant===2){rect(hx+hw-8,hy-1,4,7,"#a47765");rect(hx+hw-9,hy-2,6,2,"#776f64")}}
let fy=hy+hh-7;window(hx+4,fy,5,5,occupied);window(hx+hw-9,fy,5,5,occupied);rect(hx+hw/2-2.2,hy+hh-8,4.4,9,"#887c63");rect(hx+hw/2-3.5,hy+hh+1,7,1.5,"#c8bca4");
if(variant===3){round(x+1,y+16,6,12,2,"#b7c99b");for(let k=0;k<3;k++)ellipse(x+4,y+18+k*3,1.1,1.1,season.flower)}else if(hash(i+3)>.32)tree(x+w-3,y+h-5,3.8,i+91);
if(!occupied){line(x+2,y+h-2,x+w-3,y+h-2,"#a5aca0",1);rect(hx+hw/2-2,hy+hh-7,4,7,"#bfc4b7")}
}
function building(b){let {x,y,w,h,type}=b,i=b.id;round(x-2,y-2,w+4,h+4,4,season.lawn);
if(type==="park"){round(x+2,y+2,w-4,h-4,6,season.lawn);line(x+9,y+h-8,x+w-9,y+9,"#e8dfc5",6);line(x+9,y+9,x+w-9,y+h-8,"#e8dfc5",5);ellipse(x+w*.52,y+h*.5,13,10,"#a7c7ca");ellipse(x+w*.52,y+h*.5,9,7,"#83b3bb");ellipse(x+w*.52-3,y+h*.5-2,4,2,"#d5ebdf");for(let j=0;j<12;j++){let xx=x+8+hash(i*101+j)*81,yy=y+9+hash(i*71+j)*54;if(Math.hypot(xx-x-w*.52,yy-y-h*.5)>19)tree(xx,yy,4+hash(j+i)*3,i+j)}round(x+w/2-13,y+h-13,26,10,2,"#e8dfc5");text("公园",x+w/2,y+h-5,8);return}
let bx=x+6,by=y+8,bw=w-15,bh=h-22;
if(type==="school"){bh=29;by=y+4;round(x+10,y+38,w-20,h-42,6,"#c48f78");round(x+15,y+42,w-30,h-50,4,"#a7b991");line(x+w/2,y+43,x+w/2,y+h-9,"#eef0db",.8);ellipse(x+w/2,y+54,5,4,"#d1ddbb");line(x+12,y+5,x+12,y+27,"#b0b4a9",1);poly([[x+12,y+5],[x+23,y+8],[x+12,y+12]],"#b9775e")}
if(type==="shop"){bx=x+5;by=y+8;bw=w-12;bh=h-25}
if(type==="factory"){by=y+10;bh=h-28}
const pal={office:["#90a8af","#d1dce0","#557c90"],school:["#b58f6a","#ead9bb","#829b99"],clinic:["#a9b9b3","#f4eee0","#91aba7"],factory:["#9e9382","#d7c9b2","#9ba8a0"],shop:["#b88765","#eadbc0","#8caa9e"]}[type];
round(bx+5,by+8,bw,bh,3,"#41534430");rect(bx,by+9,bw,bh-8,pal[1]);poly([[bx+bw,by+9],[bx+bw+4,by+5],[bx+bw+4,by+bh-3],[bx+bw,by+bh+1]],"#a8aea4");
if(type==="office"){poly([[bx,by+3],[bx+5,by-3],[bx+bw+5,by-3],[bx+bw,by+3]],"#b6c9ce");rect(bx,by+3,bw,10,pal[0]);for(let row=0;row<3;row++)for(let j=0;j<7;j++)window(bx+5+j*(bw-10)/7,by+16+row*9,(bw-10)/7-2,6);rect(bx+bw*.43,by+bh-7,10,9,"#5d7880");round(bx+11,by-1,17,5,1,"#9baeb2");}
else if(type==="factory"){for(let j=0;j<3;j++){let xx=bx+j*bw/3;poly([[xx,by+8],[xx+bw/3,by-1],[xx+bw/3,by+8]],pal[0]);rect(xx+1,by+9,bw/3-2,6,"#c7c5b4")}for(let j=0;j<3;j++){let xx=bx+10+j*23;rect(xx,by-7,6,15,"#a47e67");rect(xx-1,by-8,8,3,"#756d61");window(xx+2,by+19,11,8,true)}rect(bx+bw-16,by+bh-12,12,13,"#92978c");}
else if(type==="shop"){rect(bx-1,by+2,bw+2,12,pal[0]);for(let j=0;j<4;j++){let xx=bx+j*bw/4;rect(xx+1,by+19,bw/4-2,12,"#9db8b4");for(let k=0;k<5;k++)rect(xx+k*bw/20,by+13,bw/20,7,k%2?"#f1e5c9":pick(["#bf8a6b","#7a9990","#c1a268"],i+j));}rect(bx+bw*.46,by+bh-7,8,9,"#8d846f")}
else{rect(bx-1,by+1,bw+2,10,pal[0]);for(let j=0;j<6;j++)window(bx+5+j*(bw-10)/6,by+14,(bw-10)/6-3,6);if(type==="clinic"){rect(bx+bw/2-2,by+1,4,10,"#b87265");rect(bx+bw/2-5,by+4,10,4,"#b87265");for(let j=0;j<5;j++)window(bx+5+j*14,by+27,8,7)}}
if(type!=="school"){round(x+w/2-18,y+h-12,36,10,2,"#f6f0df");text({office:"办公楼",factory:"工厂",shop:"商铺",clinic:"诊所"}[type],x+w/2,y+h-4,8,"#526356");tree(x+5,y+h-6,4,i);if(type==="office"||type==="factory"){for(let j=0;j<3;j++){rect(x+w-29+j*8,y+h-10,7,8,"#d1d2c7");line(x+w-29+j*8,y+h-10,x+w-29+j*8,y+h-2,"#f5f2e8",.7)}}}
else{text("学校",x+w/2,y+h-6,8)}
}
function road(x,y,X,Y,major){let w=major?18:12;line(x,y,X,Y,"#d2d2bd",w+4);line(x,y,X,Y,"#8f9692",w);line(x,y,X,Y,"#b0b4ab",w-3);if(major){c.save();c.setLineDash([7,8]);line(x,y,X,Y,"#f4eed6",.9);c.restore()}}
function rebuild(town,layer,si){key=[town.seed,town.year,layer,si].join(":");season=seasons[si];lights=[];c.setTransform(scale,0,0,scale,0,0);rect(0,0,W,H,season.grass);
for(let j=0;j<170;j++){let x=hash(j+99)*W,y=hash(j+776)*H;ellipse(x,y,5+hash(j+22)*10,3+hash(j+47)*7,"#71855b09")}
for(let by=0;by<6;by++)for(let bx=0;bx<8;bx++){let x=42+bx*126,y=39+by*103;round(x-1,y-1,113,87,4,"#ede9d6","#c4ccb3");if((bx+by)%3===0)round(x+1,y+1,109,83,4,season.lawn);line(x+2,y+43,x+110,y+43,"#e0d9c3",3);tree(x+3,y+82,3,bx+by*8);tree(x+108,y+80,4,bx+by*8+45)}
for(let i=0;i<=8;i++)road(35+i*126,23,35+i*126,665,i===4);
for(let i=0;i<=6;i++)road(25,31+i*103,1058,31+i*103,i===2||i===4);
for(let i=1;i<8;i++)for(let j=1;j<6;j++){let x=35+i*126,y=31+j*103;for(let k=-3;k<=3;k+=2){rect(x+k,y-7,1,4,"#f3f1e5");rect(x+k,y+4,1,4,"#f3f1e5");rect(x-7,y+k,4,1,"#f3f1e5");rect(x+4,y+k,4,1,"#f3f1e5")}}
for(const b of town.buildings)b.type==="home"?house(b,town,layer):building(b);
for(let j=0;j<6;j++){let x=j%2?804:287,y=18+Math.floor(j/2)*206;round(x-22,y-11,44,14,5,"#f6f3dfd9");text(root.SocietyTown.districts[j],x,y,9,"#657b60")}
}
function entry(b){let x=b.x+b.w/2,y=b.y+b.h/2;let gx=35+Math.round((x-35)/126)*126,gy=31+Math.round((y-31)/103)*103;return {x,y,gx,gy}}
function path(a,b){let u=entry(a),v=entry(b);return [[u.x,u.y],[u.gx,u.y],[u.gx,u.gy],[v.gx,u.gy],[v.gx,v.gy],[v.gx,v.y],[v.x,v.y]]}
function routeData(town){let k=town.seed+":"+town.year;if(k===activityKey)return;activityKey=k;routes=[];for(const p of town.people){if(!p.alive)continue;let a=town.buildings[town.households[p.family].home],b=town.buildings[p.job??p.schoolId];if(!a||!b||a.id===b.id)continue;routes.push({id:p.id,student:p.age<18,points:path(a,b),phase:hash(p.id+town.seed%997)})}}
function at(points,q){let lengths=[],total=0;for(let i=1;i<points.length;i++){let l=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1]);lengths.push(l);total+=l}let d=q*total;for(let i=0;i<lengths.length;i++){let l=lengths[i];if(d<=l&&l>0){let p=points[i],n=points[i+1];return [p[0]+(n[0]-p[0])*d/l,p[1]+(n[1]-p[1])*d/l,Math.atan2(n[1]-p[1],n[0]-p[0])]}d-=l}return [...points.at(-1),0]}
function outline(b,color){if(!b)return;ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(b.x-3,b.y-4,b.w+6,b.h+8,4);ctx.stroke()}
function paint(town,{layer="city",buildingId=null,hover=null,personId=null,seasonIndex=0,night=false,time=0,animate=false}={}){
let k=[town.seed,town.year,layer,seasonIndex].join(":");if(k!==key)rebuild(town,layer,seasonIndex);routeData(town);
ctx.setTransform(scale,0,0,scale,0,0);ctx.drawImage(cache,0,0,W,H);
let selected=routes.find(r=>r.id===personId);if(selected){ctx.save();ctx.strokeStyle="#2b735c";ctx.lineWidth=1.5;ctx.setLineDash([4,4]);ctx.beginPath();selected.points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.stroke();ctx.restore()}
if(layer==="city"){let phase=animate?(time/16000)%1:.28;let shown=routes.filter((r,i)=>i%Math.max(1,Math.ceil(routes.length/48))===0||r.id===personId);for(const r of shown){let q=(phase+r.phase*.55)%1;if(q>.75&&r.id!==personId)continue;q=q<.38?q/.38:q<.62?1:Math.max(0,1-(q-.62)/.38);let [x,y,a]=at(r.points,q);ctx.save();ctx.translate(x,y);ctx.rotate(a);if(!r.student&&r.id%3===0){ctx.fillStyle="#354b3b38";ctx.fillRect(-4,0,9,4);ctx.fillStyle=pick(["#d7d3bd","#b97865","#718ea0","#e8e8e0"],r.id);ctx.fillRect(-4,-2.2,8,4.4);ctx.fillStyle="#57717a";ctx.fillRect(0,-1.6,2.5,3.2)}else{ctx.fillStyle="#394f3e45";ctx.beginPath();ctx.ellipse(1,1,2.4,1.3,0,0,Math.PI*2);ctx.fill();ctx.fillStyle=r.student?"#b98258":"#617f91";ctx.fillRect(-1.2,-.7,2.4,3);ctx.fillStyle="#e2bda0";ctx.beginPath();ctx.arc(0,-1.6,1.35,0,Math.PI*2);ctx.fill()}ctx.restore()}
for(const b of town.buildings){if(b.type!=="factory"||!b.workers.length)continue;for(let j=0;j<3;j++){let t=animate?(time/2500+j*.31)%1:j*.3;ctx.fillStyle="rgba(244,245,234,"+(.36*(1-t))+")";ctx.beginPath();ctx.ellipse(b.x+16+t*10,b.y-3-t*13,2+t*4,2+t*3,0,0,Math.PI*2);ctx.fill()}}}
if(night){ctx.fillStyle="rgba(39,58,83,.46)";ctx.fillRect(0,0,W,H);for(const [x,y,w,h] of lights){ctx.fillStyle="#f6d993";ctx.fillRect(x,y,w,h)}for(let i=0;i<8;i++)for(let j=0;j<6;j++){let x=35+i*126+7,y=31+j*103+7,g=ctx.createRadialGradient(x,y,0,x,y,13);g.addColorStop(0,"#f9db8f70");g.addColorStop(1,"#f9db8f00");ctx.fillStyle=g;ctx.fillRect(x-13,y-13,26,26)}}
if(selected){let [x,y]=at(selected.points,animate?(Math.sin(time/2200)+1)/2:.15);ctx.fillStyle="#f8f5e8";ctx.beginPath();ctx.arc(x,y,5,0,Math.PI*2);ctx.fill();ctx.fillStyle="#32634b";ctx.beginPath();ctx.arc(x,y,3.3,0,Math.PI*2);ctx.fill()}
if(buildingId!==null)outline(town.buildings[buildingId],"#2b735c");if(hover!==null&&hover!==buildingId)outline(town.buildings[hover],"#f9f6df");
}
return {paint,invalidate(){key="";activityKey=""},routes:()=>routes};
}
root.TownArt={create,seasons};
})(globalThis);
