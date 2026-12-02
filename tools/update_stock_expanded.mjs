function signal(bars,i,id){
  if(i<60)return {buy:false,sell:false,score:null,reason:"历史不足"};
  const b=bars[i],prev=bars.slice(i-20,i),hi=Math.max(...prev.map(x=>x.high)),lo=Math.min(...prev.slice(-10).map(x=>x.low)),ma=bars.slice(i-59,i+1).reduce((s,x)=>s+x.close,0)/60;
  if(id==="donchian")return {buy:b.close>hi&&b.close>ma,sell:b.close<lo,score:(b.close/hi-1)*100,reason:"突破幅度 "+((b.close/hi-1)*100).toFixed(2)+"% / MA60 "+ma.toFixed(2)};
  let g=0,l=0,old=50,rsi=50;
  for(let j=1;j<=i;j++){const d=bars[j].close-bars[j-1].close;g=j<=14?g+Math.max(d,0)/14:(g*13+Math.max(d,0))/14;l=j<=14?l+Math.max(-d,0)/14:(l*13+Math.max(-d,0))/14;old=rsi;rsi=l===0?(g===0?50:100):100-100/(1+g/l)}
  return {buy:old<=30&&rsi>30,sell:rsi>=55||rsi<20,score:rsi-old,reason:"RSI "+old.toFixed(1)+" → "+rsi.toFixed(1)};
}

function fees(value,sell){return Math.max(5,value*.0003)+(sell?value*.0005:0)}

function account(start){return {start,last:null,cash:100000,positions:{},orders:null,trades:[],curve:[],events:[]}}

function prepare(universe,data,date,id,a){
  const rows=[];
  for(const s of universe){const d=data[s.code];if(!d)continue;const i=d.findIndex(b=>b.date===date);if(i<60)continue;const x=signal(d,i,id);rows.push({code:s.code,name:s.name,price:d[i].close,...x})}
  rows.sort((a,b)=>Number(b.buy)-Number(a.buy)||(b.score??-Infinity)-(a.score??-Infinity)||a.code.localeCompare(b.code));
  return {date,rows,sell:rows.filter(r=>r.sell&&a.positions[r.code]).map(r=>r.code),buy:rows.filter(r=>r.buy&&!r.sell&&!a.positions[r.code]).slice(0,5).map(r=>r.code)};
}

function fill(a,orders,date,universe,data){
  const get=code=>{const d=data[code]||[],i=d.findIndex(b=>b.date===date);return i>0?[d[i],d[i-1]]:null};
  const usable=(code,sell)=>{const p=get(code);if(!p||p[0].volume<=0)return null;const [b,prev]=p,limit=/^(300|301|688)/.test(code)?.198:.098;
    if(Math.abs(b.open/prev.close-1)>=limit)return null;
    return b.open*(sell?.999:1.001)};
  const record=(code,side,qty,price,fee,pnl=null)=>a.trades.push({date,signal:orders.date,code,side,qty,price,fee,pnl});
  for(const code of orders.sell){const p=a.positions[code],price=usable(code,true);if(!p||p.date>=date)continue;if(price===null){a.events.push({date,code,reason:"卖出未成交：停牌或开盘异常跳空"});continue}const value=p.qty*price,fee=fees(value,true);a.cash+=value-fee;record(code,"SELL",p.qty,price,fee,value-fee-p.cost);delete a.positions[code]}
  const equity=a.cash+Object.values(a.positions).reduce((v,p)=>v+p.qty*p.mark,0);
  for(const code of orders.buy){if(Object.keys(a.positions).length>=5||a.positions[code])continue;const price=usable(code,false);if(price===null){a.events.push({date,code,reason:"买入未成交：停牌或开盘异常跳空"});continue}const budget=Math.min(a.cash,equity/5);let qty=Math.floor(budget/(price*100))*100;while(qty>0&&qty*price+fees(qty*price,false)>budget)qty-=100;if(!qty)continue;const value=qty*price,fee=fees(value,false);a.cash-=value+fee;a.positions[code]={qty,cost:value+fee,date,mark:price,markDate:date};record(code,"BUY",qty,price,fee)}
}

function mark(a,data,date,index){
  for(const [code,p] of Object.entries(a.positions)){const b=(data[code]||[]).find(x=>x.date===date);if(b){p.mark=b.close;p.markDate=date}}
  const equity=a.cash+Object.values(a.positions).reduce((s,p)=>s+p.qty*p.mark,0);
  a.curve.push({date,equity,index});a.last=date;
}

function metrics(a){
  let peak=100000,dd=0;for(const x of a.curve){peak=Math.max(peak,x.equity);dd=Math.min(dd,x.equity/peak-1)}
  const last=a.curve.at(-1)?.equity??100000,closed=a.trades.filter(x=>x.side==="SELL"),win=closed.filter(x=>x.pnl>0).length;
  return {equity:last,returnPct:(last/100000-1)*100,drawdown:dd*100,closed:closed.length,winRate:closed.length?win/closed.length*100:null,benchmark:a.curve.length>1?(a.curve.at(-1).index/a.curve[0].index-1)*100:null};
}

function history(universe,data,calendar,id,start){
  const a=account(start);for(let i=0;i<calendar.length;i++){const b=calendar[i];if(b.date<start)continue;if(a.orders&&a.orders.date===calendar[i-1]?.date)fill(a,a.orders,b.date,universe,data);mark(a,data,b.date,b.close);a.orders=prepare(universe,data,b.date,id,a)}return {...a,metrics:metrics(a)};
}

function advance(a,universe,data,calendar,id,today,afterClose){
  const b=calendar.at(-1),prev=calendar.at(-2);
  if(!afterClose||b.date!==today||a.last===b.date)return a;
  // A signal must have been observed and written before its next session, never reconstructed.
  if(a.orders&&a.orders.date===prev?.date&&a.orders.observedDate===prev.date)fill(a,a.orders,b.date,universe,data);
  else if(a.orders&&a.orders.date!==b.date)a.events.push({date:b.date,reason:"错过执行日或未及时冻结信号，旧委托作废"});
  mark(a,data,b.date,b.close);a.orders={...prepare(universe,data,b.date,id,a),observedDate:today};return a;
}



import fs from 'node:fs/promises';
const dir='dist/trade', output=dir+'/portfolio-expanded.json';
const now=new Date(), today=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}), clock=now.toLocaleTimeString('en-GB',{timeZone:'Asia/Shanghai',hour12:false}), closed=clock>='15:10:00';
const read=async p=>JSON.parse(await fs.readFile(p,'utf8'));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url){const r=await fetch(url,{signal:AbortSignal.timeout(12000),headers:{'User-Agent':'Mozilla/5.0','Referer':'https://finance.qq.com/'}});if(!r.ok)throw Error('HTTP '+r.status);return r.json()}
function normalize(raw){
 const rows=raw.map(v=>({date:String(v[0]),open:+v[1],close:+v[2],high:+v[3],low:+v[4],volume:+v[5]})).filter(v=>v.date<today||(closed&&v.date===today));
 if(!rows.length||rows.some((v,i)=>!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||(i&&rows[i-1].date>=v.date)||![v.open,v.close,v.high,v.low,v.volume].every(Number.isFinite)||Math.min(v.open,v.close,v.high,v.low)<=0||v.volume<0||v.high+.011<Math.max(v.open,v.close)||v.low-.011>Math.min(v.open,v.close)))throw Error('invalid bars');
 return rows;
}
async function getBars(symbol){
 const secid=(symbol.startsWith('sh')?'1.':'0.')+symbol.slice(2);
 const start='2024-04-01', end=today;
 for(let attempt=0;attempt<2;attempt++){
  for(const host of ['https://web.ifzq.gtimg.cn/','https://proxy.finance.qq.com/ifzqgtimg/']){
   try{
    const param=[symbol,'day',start,end,'640',''].join(',');
    const j=await get(host+'appstock/app/fqkline/get?param='+encodeURIComponent(param));
    const raw=j.data?.[symbol]?.day;
    if(!Array.isArray(raw))throw Error('no raw bars');
    return {bars:normalize(raw),provider:'Tencent'};
   }catch(e){console.warn(symbol,host,e.message)}
  }
  try{
   const j=await get('https://push2his.eastmoney.com/api/qt/stock/kline/get?secid='+secid+'&klt=101&fqt=0&beg=20240401&end='+today.replaceAll('-','')+'&lmt=640&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56');
   const raw=j.data?.klines;if(!Array.isArray(raw))throw Error('no EM bars');return {bars:normalize(raw.map(x=>x.split(','))),provider:'Eastmoney'};
  }catch(e){console.warn(symbol,'Eastmoney',e.message)}
  await sleep(500*(attempt+1));
 }
 throw Error('all providers unavailable');
}
function comparePeriods(a,calendar){
 const out=[];
 for(const year of [...new Set(a.curve.map(x=>x.date.slice(0,4)))]){
  const rows=a.curve.filter(x=>x.date.startsWith(year)), first=a.curve.findIndex(x=>x.date===rows[0].date), start=first>0?a.curve[first-1]:{equity:100000,index:rows[0].index}, end=rows.at(-1);
  let peak=start.equity,dd=0;for(const x of rows){peak=Math.max(peak,x.equity);dd=Math.min(dd,x.equity/peak-1)}
  out.push({year,start:rows[0].date,end:end.date,returnPct:(end.equity/start.equity-1)*100,benchmark:(end.index/start.index-1)*100,drawdown:dd*100,closed:a.trades.filter(x=>x.side==='SELL'&&x.date.startsWith(year)).length});
 }
 return out;
}
function check(a){
 if(a.cash<-.0001||Object.keys(a.positions).length>5||a.trades.some(t=>t.qty%100||t.date<=t.signal)||a.curve.some((x,i)=>!Number.isFinite(x.equity)||i&&a.curve[i-1].date>=x.date))throw Error('account invariant');
}
async function main(){
 let old=null;try{old=await read(output)}catch(e){if(e.code!=='ENOENT')throw e}
 const base=(await read(dir+'/data/manifest.json')).stocks.map(s=>({code:s.code,name:s.display_name||s.name,exchange:s.exchange}));
 const membership=old?.membership??await read(process.argv[2]||'/tmp/stock-membership.json');
 if(!Array.isArray(membership.stocks)||membership.stocks.length!==300||new Set(membership.stocks.map(s=>s.code)).size!==300)throw Error('expected 300 unique CSI constituents');
 const baseCodes=new Set(base.map(s=>s.code));
 const universe=old?.universe??[...base,...membership.stocks.filter(s=>!baseCodes.has(s.code))].sort((a,b)=>a.code.localeCompare(b.code));
 const {bars:calendar}=await getBars('sh000300');const date=calendar.at(-1).date;
 const data={},providers={},errors=[];
 for(let i=0;i<universe.length;i+=8){
  await Promise.all(universe.slice(i,i+8).map(async s=>{try{const v=await getBars((s.exchange==='SH'?'sh':'sz')+s.code);data[s.code]=v.bars;providers[v.provider]=(providers[v.provider]||0)+1}catch(e){errors.push(s.code)}}));
  console.log('download',Math.min(i+8,universe.length),'/',universe.length);await sleep(180);
 }
 // Do not change the frozen stock universe or silently drop unavailable names.
 if(errors.length)throw Error('Missing histories; preserve old ledger: '+errors.join(','));
 const fresh=universe.filter(s=>data[s.code].at(-1)?.date===date).length;
 if(fresh<Math.ceil(universe.length*.95))throw Error('current coverage '+fresh+'/'+universe.length);
 const paper=old?.strategies?.rsi?.paper??account(today);
 if(!paper.start)paper.start=today;
 if(date===today&&closed)advance(paper,universe,data,calendar,'rsi',today,true);
 const backtest=history(universe,data,calendar,'rsi','2024-07-01'), baseline=history(base,data,calendar,'rsi','2024-07-01');
 check(paper);check(backtest);check(baseline);
 const result={version:'stock-portfolio-expanded-v1',updatedAt:now.toISOString(),date,universe,fresh,source:'腾讯/东方财富不复权日线',membership,providers,baseline:{count:base.length,metrics:baseline.metrics,periods:comparePeriods(baseline,calendar)},strategies:{rsi:{screen:prepare(universe,data,date,'rsi',paper),backtest:{...backtest,periods:comparePeriods(backtest,calendar)},paper:{...paper,metrics:metrics(paper)}}}};
 await fs.writeFile(output+'.tmp',JSON.stringify(result));await fs.rename(output+'.tmp',output);
 console.log('published',date,universe.length,backtest.metrics,baseline.metrics);
}
main().catch(e=>{console.error(e);process.exitCode=1});
