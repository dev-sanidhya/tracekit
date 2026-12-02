# tracekit

Paste an agent run trace. TraceKit checks every decision is explained and grounded, every number traces to a tool result, risky steps were approved, and totals the cost and time.

Production agents have to be traceable and defensible. TraceKit reads one run's trace (plans, tool calls, decisions, the final answer) and reports what an auditor would ask: is each decision explained, is each number in the answer backed by a tool result, did high-risk steps get approval, did errors get handled, and what did the run cost. Runs in your browser.

## Run it

Open `index.html`. No build step, nothing leaves the browser.

## Tests

```bash
node test.js
```

The tests load the same logic the page runs (`core.js`, embedded in `index.html`) and check it against hand-computed cases, edge cases and the built-in sample.

## Scope

Rule-based checks on the trace you paste. It does not judge whether the answer is right.
