const T=require('../mktest.js')(__dirname);const {ctx}=T;
const has=(a,rule)=>a.findings.some(f=>f.rule===rule);
T.eq('numbers extracted',ctx.numbersIn('Paid 1,299.50 on day 12.'),['1299.50','12']);
// a clean trace
const clean={steps:[{id:'a',type:'tool',tool:'t',input:{},output:{price:250},ms:100,cost:0.01},{id:'b',type:'decision',rationale:'ok',evidence:['a']},{id:'c',type:'answer',text:'The price is 250.',ms:50}]};
let a=ctx.audit(clean);
T.eq('clean trace has no findings',a.findings.length,0);T.eq('clean score',a.score,100);T.near('time total',a.ms,150);T.near('cost total',a.cost,0.01,1e-9);
// decisions
a=ctx.audit({steps:[{id:'d',type:'decision'}, {id:'x',type:'answer',text:'ok'}]});
T.truthy('unexplained decision',has(a,'Unexplained decision'));T.truthy('ungrounded decision',has(a,'Ungrounded decision'));
a=ctx.audit({steps:[{id:'d',type:'decision',rationale:'r',evidence:['ghost']},{id:'x',type:'answer',text:'ok'}]});
T.truthy('broken evidence link',has(a,'Broken evidence link'));
// tools
a=ctx.audit({steps:[{id:'t',type:'tool',tool:'x'},{id:'x',type:'answer',text:'ok'}]});
T.truthy('missing input',has(a,'Missing tool input'));T.truthy('missing output',has(a,'Missing tool output'));
a=ctx.audit({steps:[{id:'t',type:'tool',tool:'x',input:{},error:'boom'},{id:'x',type:'answer',text:'ok'}]});
T.truthy('unhandled error',has(a,'Unhandled error'));
a=ctx.audit({steps:[{id:'t',type:'tool',tool:'x',input:{},error:'boom'},{id:'t2',type:'tool',tool:'x',input:{},output:{},retry_of:'t'},{id:'x',type:'answer',text:'ok'}]});
T.eq('retried error is handled',has(a,'Unhandled error'),false);
// risk
a=ctx.audit({steps:[{id:'r',type:'tool',tool:'pay',input:{},output:{},risk:'high'},{id:'x',type:'answer',text:'ok'}]});
T.truthy('unapproved high-risk step',has(a,'Unapproved high-risk step'));
a=ctx.audit({steps:[{id:'r',type:'tool',tool:'pay',input:{},output:{},risk:'high',approved_by:'maya'},{id:'x',type:'answer',text:'ok'}]});
T.eq('approved high-risk step is fine',has(a,'Unapproved high-risk step'),false);
// numbers in the answer
a=ctx.audit({steps:[{id:'t',type:'tool',tool:'x',input:{},output:{total:100}},{id:'x',type:'answer',text:'Total is 100 and tax is 18.'}]});
T.truthy('invented number flagged',a.findings.some(f=>f.rule==='Number not in evidence'&&f.msg.indexOf('"18"')>-1));
T.eq('backed number not flagged',a.findings.filter(f=>f.msg.indexOf('"100"')>-1).length,0);
T.truthy('single small digits ignored',!has(ctx.audit({steps:[{id:'t',type:'tool',tool:'x',input:{},output:{}},{id:'x',type:'answer',text:'Step 1 of 3.'}]}),'Number not in evidence'));
// pii and missing answer
T.truthy('email flagged',has(ctx.audit({steps:[{id:'x',type:'answer',text:'mail me at bob@acme.com'}]}),'Personal data'));
T.truthy('no answer flagged',has(ctx.audit({steps:[{id:'p',type:'plan'}]}),'No final answer'));
// the sample trips the planted problems
a=ctx.audit(JSON.parse(ctx.SAMPLE_INPUTS[0]));
T.truthy('sample: unhandled timeout',has(a,'Unhandled error'));
T.truthy('sample: unapproved refund',has(a,'Unapproved high-risk step'));
T.truthy('sample: refund amount is grounded',!a.findings.some(f=>f.msg.indexOf('"129.5"')>-1));
T.truthy('sample: email flagged',has(a,'Personal data'));
T.truthy('sample score is low',a.score<60);
T.eq('sample time',a.ms,6300);
// run output
const out=ctx.run(ctx.SAMPLE_INPUTS);T.eq('five stats',out.stats.length,5);T.truthy('items match findings',out.items.length===a.findings.length);
T.truthy('clean run says fully traceable',ctx.run([JSON.stringify(clean)]).items[0].title==='Fully traceable');
T.truthy('bad json',ctx.run(['{x']).error.indexOf('valid JSON')>-1);T.truthy('missing steps',ctx.run(['{}']).error.indexOf('Expected')===0);
T.done();
