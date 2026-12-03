import Plot from 'react-plotly.js';
import katex from 'katex';

export default function MathPlotVisualizer({ spec, activeStepIdx }) {
  const step = spec.steps[Math.min(activeStepIdx, spec.steps.length - 1)] || spec.steps[0];

  const traces = (step.series || []).map((s) => ({
    x: s.points.map((p) => p[0]),
    y: s.points.map((p) => p[1]),
    type: 'scatter',
    mode: s.kind === 'scatter' ? 'markers' : 'lines+markers',
    name: s.label,
    line: { color: s.color || '#574db3', width: 2.5 },
    marker: { size: s.kind === 'scatter' ? 8 : 5 },
  }));

  if ((step.markers || []).length > 0) {
    traces.push({
      x: step.markers.map((m) => m.x),
      y: step.markers.map((m) => m.y),
      text: step.markers.map((m) => m.label),
      type: 'scatter',
      mode: 'markers+text',
      textposition: 'top center',
      name: 'Key Points',
      marker: { color: '#00685a', size: 10 },
    });
  }

  let equationHtml = '';
  if (spec.equation_katex) {
    try {
      equationHtml = katex.renderToString(spec.equation_katex, { throwOnError: false });
    } catch {
      equationHtml = spec.equation_katex;
    }
  }

  return (
    <div className="viz-math-wrap">
      {equationHtml && (
        <div className="viz-katex-box" dangerouslySetInnerHTML={{ __html: equationHtml }} />
      )}
      <div className="viz-plotly-box">
        <Plot
          data={traces}
          layout={{
            autosize: true,
            height: 280,
            margin: { l: 38, r: 16, t: 20, b: 36 },
            xaxis: { range: spec.x_range || [-5, 5], zeroline: true, gridcolor: '#e2e8f0' },
            yaxis: { range: spec.y_range || [-5, 10], zeroline: true, gridcolor: '#e2e8f0' },
            paper_bgcolor: 'transparent',
            plot_bgcolor: '#ffffff',
            legend: { orientation: 'h', y: -0.2 },
          }}
          config={{ displayModeBar: false, responsive: true }}
          style={{ width: '100%' }}
        />
      </div>
    </div>
  );
}
