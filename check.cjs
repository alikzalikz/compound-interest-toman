const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict');
const readHtml=name=>fs.readFileSync(require('node:path').join(__dirname,name),'utf8');
const html=readHtml('index.html');
assert.ok(html===readHtml('compound.html'),'offline copy differs from the published entry');
const frequencyOptions=html.match(/<select id="frequency"[^>]*>(.*?)<\/select>/s)[1];
assert.deepEqual([...frequencyOptions.matchAll(/<option value="(\d+)" selected>/g)].map(m=>m[1]),['1'],'default compounding must be annual');
assert.ok(!html.includes('id="svgDownload"'),'SVG export should be removed');
assert.ok(html.includes('id="pngDownload"')&&html.includes('id="pdfDownload"'),'PNG and PDF exports must exist');
const code=html.match(/<script id="engine">([\s\S]*?)<\/script>/)[1];
const c=vm.runInNewContext(code+'\n;({model, parse, formatEntry, compoundingRates, exportFilename})');
for(const type of ['csv','png','pdf'])assert.equal(c.exportFilename(type,new Date(2026,0,2,3,4,5)),`compound-2026-01-02-03-04-05.${type}`);
for(const [raw,formatted] of [['1234567890','۱٬۲۳۴٬۵۶۷٬۸۹۰'],['-001234.50','−۰۰۱٬۲۳۴٫۵۰'],['١٢٣٤.','۱٬۲۳۴٫'],['-','−'],['1.5e-2','۱٫۵e−۲'],['1,234','۱٬۲۳۴'],['۱۲۳٫۵۰','۱۲۳٫۵۰']]){
  assert.equal(c.formatEntry(raw),formatted);
  assert.equal(c.parse(formatted)||0,c.parse(raw)||0);
}
const end=(...a)=>c.model(...a).at(-1);
assert.equal(end(0,-100,1.5,0,0,1,[0,0],20).paid,-1920);
assert.equal(end(0,100,1.08,0,0,1,[0,0],20).profit,0);
const fixedCash=c.model(0,100,2,0,0,1,[0,0],0).at(-1).paid;
const growingCash=c.model(0,100,2,0,0,1,[0,0],10).at(-1).paid;
assert.equal(fixedCash,2400);
assert.equal(growingCash,2520);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-8,`${x} != ${y}`);
assert.equal(c.parse('−۱۲۳٫۵'),-123.5);
assert.equal(c.parse('۱٬۰۰۰'),1000);
for(const f of [1,2,4,12,365]){
  const rates=c.compoundingRates(24,f);
  near(rates.period,24/f);
  near(rates.effective,(end(100,0,1,24,0,f,[0]).base/100-1)*100);
  console.log(f,rates.period,rates.effective,Math.round(end(1000000,0,1,24,0,f,[0]).base));
}
near(c.compoundingRates(1e-14,12).effective/1e-14,1);
near(c.compoundingRates(-250,1).effective,-250);
const rows=c.model(100,-10,2.5,0,5,12,[20,50,0]);
assert.equal(rows.length,4); assert.equal(rows.at(-1).year,2.5);
near(rows.at(-1).base,-200); near(rows.at(-1).real,-200/1.8);
for(const f of [1,2,4,12,365]){
  const r=end(100,0,1,150,0,f,[25]); near(r.base,100*(1+1.5/f)**f); near(r.real,r.base/1.25);
}
near(end(100,0,2,-250,0,1,[0,0]).base,225);
near(end(100,0,.5,-250,0,1,[0]).base,-25);
near(end(100,0,.5,-100,0,1,[0]).base,50);
near(end(100,10,1,12,3,12,[0]).base,100*1.01**12+10*(1.01**12-1)/.01);
near(end(100,10,1.08,0,0,1,[0,0]).paid,220);
near(end(100,0,1,1e100,0,1,[0]).base/1e100,1);
assert.throws(()=>end(100,0,5,1e300,0,1,[0,0,0,0,0]));
assert.throws(()=>end(100,0,1,30,0,1,[-100]));
console.log('PASS: input parsing, all frequencies, unrestricted signed rates, withdrawals, scenarios, partial years, inflation, overflow');
