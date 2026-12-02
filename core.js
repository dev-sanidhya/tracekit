function numbersIn(s) { return (String(s || '').match(/\d[\d,]*\.?\d*/g) || []).map(function (x) { return x.replace(/,/g, '').replace(/\.$/, ''); }); }
function audit(trace) {
  var steps = trace.steps || [], findings = [];
  var add = function (sev, rule, msg, id) { findings.push({ sev: sev, rule: rule, msg: msg, step: id }); };
  var ids = {}; steps.forEach(function (s) { ids[s.id] = s; });
  var evidenceText = steps.filter(function (s) { return s.type === 'tool'; }).map(function (s) { return JSON.stringify(s.output || ''); }).join(' ');
  var evNums = {}; numbersIn(evidenceText).forEach(function (n) { evNums[n] = true; });
  steps.forEach(function (s, i) {
    if (s.type === 'decision') {
      if (!String(s.rationale || '').trim()) add('high', 'Unexplained decision', 'Decision "' + s.id + '" has no rationale.', s.id);
      var ev = s.evidence || [];
      if (!ev.length) add('high', 'Ungrounded decision', 'Decision "' + s.id + '" cites no evidence.', s.id);
      ev.forEach(function (e) { if (!ids[e]) add('medium', 'Broken evidence link', 'Decision "' + s.id + '" cites "' + e + '", which is not in the trace.', s.id); });
    }
    if (s.type === 'tool') {
      if (s.input == null) add('medium', 'Missing tool input', 'Tool call "' + s.id + '" (' + (s.tool || '?') + ') has no recorded input.', s.id);
      if (s.output == null && !s.error) add('medium', 'Missing tool output', 'Tool call "' + s.id + '" has neither output nor error.', s.id);
      if (s.error) {
        var handled = steps.slice(i + 1).some(function (n) { return n.retry_of === s.id || n.handles === s.id; });
        if (!handled) add('high', 'Unhandled error', 'Tool call "' + s.id + '" failed ("' + s.error + '") and nothing retried or handled it.', s.id);
      }
    }
    if (s.risk === 'high' && !s.approved_by) add('high', 'Unapproved high-risk step', 'Step "' + s.id + '" is high risk and has no approver.', s.id);
    if (s.type === 'answer') {
      numbersIn(s.text).filter(function (n) { return n.length > 1 || parseFloat(n) > 9; }).forEach(function (n) {
        if (!evNums[n]) add('high', 'Number not in evidence', 'The answer says "' + n + '", which appears in no tool result.', s.id);
      });
    }
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(JSON.stringify(s.output || '') + (s.text || ''))) add('medium', 'Personal data', 'Step "' + s.id + '" contains an email address.', s.id);
  });
  if (!steps.some(function (s) { return s.type === 'answer'; })) add('medium', 'No final answer', 'The trace has no answer step.', null);
  var ms = 0, cost = 0; steps.forEach(function (s) { ms += s.ms || 0; cost += s.cost || 0; });
  var weight = { high: 20, medium: 8 };
  var pts = 0; findings.forEach(function (f) { pts += weight[f.sev] || 0; });
  return { findings: findings, steps: steps.length, ms: ms, cost: cost, score: Math.max(0, 100 - pts) };
}
function run(inputs) {
  var t; try { t = JSON.parse(inputs[0]); } catch (e) { return { error: 'The trace must be valid JSON: ' + e.message }; }
  if (!Array.isArray(t.steps)) return { error: 'Expected {"steps": [...]}.' };
  var a = audit(t);
  return {
    stats: [['traceability score', a.score + '/100'], ['steps', a.steps], ['findings', a.findings.length], ['time', (a.ms / 1000).toFixed(1) + ' s'], ['cost', '$' + a.cost.toFixed(3)]],
    items: a.findings.length ? a.findings.map(function (f) { return { sev: f.sev, title: f.rule, text: f.msg }; }) : [{ sev: 'ok', title: 'Fully traceable', text: 'Every decision is explained and grounded, and every number in the answer is backed by a tool result.' }]
  };
}
var SAMPLE_INPUTS = [JSON.stringify({ run: 'refund-4821', steps: [
  { id: 's1', type: 'plan', text: 'Look up the order, then decide on a refund.', ms: 400 },
  { id: 's2', type: 'tool', tool: 'orders.get', input: { id: 4821 }, output: { total: 129.5, status: 'delivered', days_since: 12 }, ms: 900, cost: 0.002 },
  { id: 's3', type: 'tool', tool: 'policy.get', input: { topic: 'refunds' }, error: 'timeout', ms: 3000 },
  { id: 's4', type: 'decision', rationale: 'Order is within the 30 day window.', evidence: ['s2'], ms: 300, cost: 0.004 },
  { id: 's5', type: 'tool', tool: 'payments.refund', input: { id: 4821, amount: 129.5 }, output: { ok: true }, risk: 'high', ms: 1200 },
  { id: 's6', type: 'answer', text: 'I refunded 129.5 for your order. It will arrive in 5 business days to anna@mail.com.', ms: 500, cost: 0.003 }
] }, null, 1)];
