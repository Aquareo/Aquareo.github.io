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
const dir='dist/trade', output=dir+'/portfolio.json', ids=['donchian','rsi'];
const now=new Date(), today=now.toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}), hh=now.toLocaleTimeString('en-GB',{timeZone:'Asia/Shanghai',hour12:false});
const afterClose=hh>='15:10:00';
async function read(p){try{return JSON.parse(await fs.readFile(p,'utf8'))}catch(e){if(e.code==='ENOENT')return null;throw e}}
async function save(x){await fs.writeFile(output+'.tmp',JSON.stringify(x));await fs.rename(output+'.tmp',output)}
async function bars(symbol){
  for(let attempt=0;attempt<3;attempt++){
    for(const host of ['https://web.ifzq.gtimg.cn/','https://proxy.finance.qq.com/ifzqgtimg/']){
      try{
        const url=host+'appstock/app/fqkline/get?param='+symbol+',day,,,640';
        const r=await fetch(url,{signal:AbortSignal.timeout(15000),headers:{'User-Agent':'Mozilla/5.0','Referer':'https://gu.qq.com/'}});
        if(!r.ok)throw Error('HTTP '+r.status);
        const j=await r.json(), raw=j.data?.[symbol]?.day;
        if(!Array.isArray(raw)||raw.length<61)throw Error('no unadjusted daily bars');
        const out=raw.map(v=>({date:v[0],open:+v[1],close:+v[2],high:+v[3],low:+v[4],volume:+v[5]})).filter(v=>v.date<today||(afterClose&&v.date===today));
        if(out.some((v,i)=>!/^\d{4}-\d{2}-\d{2}$/.test(v.date)||i&&out[i-1].date>=v.date||![v.open,v.close,v.high,v.low,v.volume].every(Number.isFinite)||Math.min(v.open,v.close,v.high,v.low)<=0||v.volume<0||v.high+0.011<Math.max(v.open,v.close)||v.low-0.011>Math.min(v.open,v.close)))throw Error('bad daily bars');
        if(out.length<61)throw Error('insufficient closed bars');
        return out;
      }catch(e){console.warn(symbol,host,e.message)}
    }
    await new Promise(r=>setTimeout(r,600*(attempt+1)));
  }
  throw Error('data unavailable '+symbol);
}
async function main(){
  const old=await read(output),manifest=await read(dir+'/data/manifest.json');
  const universe=old?.universe??manifest.stocks.map(s=>({code:s.code,name:s.display_name||s.name,exchange:s.exchange}));
  const calendar=await bars('sh000300'),date=calendar.at(-1).date;
  const data={},errors=[];
  for(let i=0;i<universe.length;i+=5)await Promise.all(universe.slice(i,i+5).map(async s=>{try{data[s.code]=await bars((s.exchange==='SH'?'sh':'sz')+s.code)}catch(e){errors.push(s.code)}}));
  if(errors.length)throw Error('incomplete universe '+errors.join(','));
  const fresh=universe.filter(s=>data[s.code].at(-1)?.date===date).length;
  if(fresh<Math.ceil(universe.length*.9))throw Error('insufficient current bars '+fresh);
  const result={version:'stock-portfolio-v1',updatedAt:now.toISOString(),date,universe,fresh,source:'腾讯财经不复权日线',strategies:{}};
  for(const id of ids){
    const paper=old?.strategies?.[id]?.paper??account(today);
    if(!paper.start)paper.start=today;
    if(date===today&&afterClose)advance(paper,universe,data,calendar,id,today,true);
    const screen=prepare(universe,data,date,id,paper);
    const backtest=history(universe,data,calendar,id,'2024-07-01');
    result.strategies[id]={screen,backtest,paper:{...paper,metrics:metrics(paper)}};
  }
  await save(result);console.log('published',date,fresh,universe.length);
}
async function seedFromCache(){
  const old=await read(output);
  if(old)return false;
  const m=await read(dir+'/data/manifest.json'),b=await read(dir+'/data/benchmark.json');
  const universe=m.stocks.map(s=>({code:s.code,name:s.display_name||s.name,exchange:s.exchange})),data={};
  for(const s of universe){const v=await read(dir+'/data/stocks/'+s.code+'.json');if(!v?.bars?.length)throw Error('missing cached daily bars '+s.code);data[s.code]=v.bars}
  const date=b.bars.at(-1).date,fresh=universe.filter(s=>data[s.code].at(-1)?.date===date).length;
  const result={version:'stock-portfolio-v1',updatedAt:m.generated_at,date,universe,fresh,source:'仓库历史缓存 · 前复权日线',seed:true,strategies:{}};
  for(const id of ids){const paper=account(null);result.strategies[id]={screen:prepare(universe,data,date,id,paper),backtest:history(universe,data,b.bars,id,'2024-07-01'),paper:{...paper,metrics:metrics(paper)}}}
  await save(result);console.warn('Live feed unavailable; published historical cache only. Paper accounts have not started.');return true;
}
try{await main()}catch(e){console.error(e);try{if(!await seedFromCache())process.exitCode=1}catch(seedError){console.error(seedError);process.exitCode=1}}

