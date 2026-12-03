export default function CodeTraceVisualizer({ spec, activeStepIdx }) {
  const step = spec.steps[Math.min(activeStepIdx, spec.steps.length - 1)] || spec.steps[0];
  const varEntries = Object.entries(step.variables || {});

  return (
    <div className="viz-code-grid">
      <div className="viz-code-editor">
        <div className="viz-code-lang">{spec.language || 'code'}</div>
        <pre className="viz-code-pre">
          {(spec.code_lines || []).map((line, idx) => {
            const lineNum = idx + 1;
            const isActive = step.active_line === lineNum;
            return (
              <div key={lineNum} className={`viz-code-line ${isActive ? 'active' : ''}`}>
                <span className="viz-line-no">{lineNum}</span>
                <code>{line}</code>
              </div>
            );
          })}
        </pre>
      </div>

      <div className="viz-state-sidebar">
        <div className="viz-state-block">
          <h5>Variables State</h5>
          {varEntries.length === 0 ? (
            <div className="viz-muted">No active variables</div>
          ) : (
            <div className="viz-var-list">
              {varEntries.map(([k, v]) => (
                <div key={k} className="viz-var-row">
                  <span className="viz-var-name">{k}</span>
                  <span className="viz-var-val">{typeof v === 'object' ? JSON.stringify(v) : String(v)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="viz-state-block">
          <h5>Call Stack ({(step.call_stack || []).length})</h5>
          {(step.call_stack || []).length === 0 ? (
            <div className="viz-muted">Stack empty</div>
          ) : (
            <div className="viz-stack-list">
              {[...(step.call_stack || [])].reverse().map((frame, i) => (
                <div key={i} className="viz-stack-frame">
                  <strong>{frame.fn}({Object.entries(frame.args || {}).map(([ak, av]) => `${ak}=${av}`).join(', ')})</strong>
                  <span>{frame.status}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
