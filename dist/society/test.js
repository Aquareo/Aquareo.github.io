/* Run with node test.js in this directory. */ 
require("./engine.js");
const assert=require("node:assert/strict"),E=globalThis.Society;
const a=new E.City(),b=new E.City();for(let i=0;i<120;i++){a.step();b.step();assert.ok(Math.abs(a.lastBudget.residual)<1e-7);assert.ok(Math.abs(a.lastBudget.tax-a.lastBudget.transfers)<1e-7);assert.ok(a.agents.every(v=>Number.isFinite(v.wealth)&&v.wealth>=0));assert.equal(new Set(a.agents.map(v=>v.pos)).size,a.agents.length);assert.ok(a.agents.every(v=>a.cells[v.pos]===v.id));}assert.deepEqual(a.history,b.history);assert.ok(Math.abs(E.gini([0,0,0,1])-.75)<1e-10);assert.equal(E.gini([1,1,1]),0);for(const p of Object.values(E.presets)){const s=E.trial(p,120);assert.ok([s.gini,s.same,s.dissimilarity,s.unemployment,s.poverty].every(x=>x>=0&&x<=1));}
console.log("Society model checks passed.");
