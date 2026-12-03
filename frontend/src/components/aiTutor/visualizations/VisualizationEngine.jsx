import { useEffect, useState } from 'react';
import {
  IoPlayOutline, IoPauseOutline, IoPlaySkipBackOutline,
  IoPlaySkipForwardOutline, IoRefreshOutline, IoShieldCheckmarkOutline,
} from 'react-icons/io5';
import katex from 'katex';
import { safeValidateVisualizationSpec } from './schema';
import DsaVisualizer from './DsaVisualizer';
import CodeTraceVisualizer from './CodeTraceVisualizer';
import MathPlotVisualizer from './MathPlotVisualizer';
import NetworkFlowVisualizer from './NetworkFlowVisualizer';

function FallbackCardsVisualizer({ spec, activeStepIdx }) {
  const step = spec.steps[Math.min(activeStepIdx, spec.steps.length - 1)] || spec.steps[0];
  let formulaHtml = '';
  if (step.katex_formula) {
    try {
      formulaHtml = katex.renderToString(step.katex_formula, { throwOnError: false });
    } catch {
      formulaHtml = step.katex_formula;
    }
  }
  return (
    <div className="viz-fallback-card">
      <h4>{step.heading}</h4>
      {formulaHtml && <div className="viz-katex-box" dangerouslySetInnerHTML={{ __html: formulaHtml }} />}
      <ul>
        {(step.bullets || []).map((b, i) => <li key={i}>{b}</li>)}
      </ul>
    </div>
  );
}

export default function VisualizationEngine({ rawSpec, syncedStepIndex = 0, onStepChange }) {
  const { valid, spec, error } = safeValidateVisualizationSpec(rawSpec);
  const [uncontrolledStep, setUncontrolledStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(1800);

  const isControlled = typeof onStepChange === 'function';
  const rawActiveStep = isControlled ? syncedStepIndex : uncontrolledStep;

  useEffect(() => {
    if (!playing || !spec?.steps?.length) return undefined;
    const timer = setInterval(() => {
      const next = rawActiveStep + 1;
      if (next >= spec.steps.length) {
        setPlaying(false);
        return;
      }
      if (isControlled) {
        onStepChange(next);
      } else {
        setUncontrolledStep(next);
      }
    }, speedMs);
    return () => clearInterval(timer);
  }, [playing, speedMs, spec?.steps?.length, rawActiveStep, isControlled, onStepChange]);

  if (!spec) {
    return (
      <div className="viz-empty-state">
        <p>Ask any question in DSA, Programming, Mathematics, or Networking to see a step-synced interactive visualization.</p>
      </div>
    );
  }

  const total = spec.steps.length;
  const clampedStep = Math.min(Math.max(0, rawActiveStep), total - 1);
  const currentStep = spec.steps[clampedStep];

  const goTo = (idx) => {
    const safeIdx = Math.min(total - 1, Math.max(0, idx));
    if (isControlled) {
      onStepChange(safeIdx);
    } else {
      setUncontrolledStep(safeIdx);
    }
  };

  return (
    <div className="viz-engine-box">
      <div className="viz-header-row">
        <div>
          <span className="viz-type-pill">{spec.viz_type.replace(/_/g, ' ')}</span>
          <h4 className="viz-title">{spec.title}</h4>
        </div>
        <span className="viz-safe-badge" title={valid ? 'Validated Pydantic + Zod JSON spec' : error}>
          <IoShieldCheckmarkOutline /> {valid ? 'Safe Spec' : 'Safe Fallback'}
        </span>
      </div>

      <div className="viz-stage">
        {['dsa_array_pointers', 'dsa_tree_graph', 'dsa_dp_table'].includes(spec.viz_type) && (
          <DsaVisualizer spec={spec} activeStepIdx={clampedStep} />
        )}
        {spec.viz_type === 'code_execution_trace' && (
          <CodeTraceVisualizer spec={spec} activeStepIdx={clampedStep} />
        )}
        {spec.viz_type === 'math_plot' && (
          <MathPlotVisualizer spec={spec} activeStepIdx={clampedStep} />
        )}
        {['network_diagram', 'concept_graph'].includes(spec.viz_type) && (
          <NetworkFlowVisualizer spec={spec} activeStepIdx={clampedStep} />
        )}
        {spec.viz_type === 'fallback_concept_cards' && (
          <FallbackCardsVisualizer spec={spec} activeStepIdx={clampedStep} />
        )}
      </div>

      <div className="viz-caption-bar">
        <strong>Step {clampedStep + 1}/{total}:</strong> {currentStep?.caption || spec.fallback_summary}
      </div>

      <div className="viz-controls-row">
        <button type="button" className="viz-ctrl-btn" onClick={() => goTo(0)} aria-label="Replay">
          <IoRefreshOutline />
        </button>
        <button type="button" className="viz-ctrl-btn" onClick={() => goTo(clampedStep - 1)} disabled={clampedStep === 0} aria-label="Previous step">
          <IoPlaySkipBackOutline />
        </button>
        <button type="button" className="viz-ctrl-btn primary" onClick={() => setPlaying((p) => !p)} aria-label={playing ? 'Pause' : 'Play'}>
          {playing ? <IoPauseOutline /> : <IoPlayOutline />} {playing ? 'Pause' : 'Play'}
        </button>
        <button type="button" className="viz-ctrl-btn" onClick={() => goTo(clampedStep + 1)} disabled={clampedStep >= total - 1} aria-label="Next step">
          <IoPlaySkipForwardOutline />
        </button>
        <select className="viz-speed-select" value={speedMs} onChange={(e) => setSpeedMs(Number(e.target.value))} aria-label="Playback speed">
          <option value={2600}>0.75x</option>
          <option value={1800}>1.0x</option>
          <option value={1100}>1.5x</option>
        </select>
      </div>
    </div>
  );
}
