import { ReactFlow, Background, Controls } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

export default function NetworkFlowVisualizer({ spec, activeStepIdx }) {
  const step = spec.steps[Math.min(activeStepIdx, spec.steps.length - 1)] || spec.steps[0];

  const isConcept = spec.viz_type === 'concept_graph';

  const flowNodes = (spec.nodes || []).map((n, idx) => {
    const stateLabel = !isConcept && step.node_states ? step.node_states[n.id] : null;
    const isFocused = isConcept && step.focus_node_id === n.id;
    const bg = isConcept
      ? (n.status === 'mastered' ? '#d1fae5' : n.status === 'weak' ? '#fee2e2' : '#ede9fe')
      : (stateLabel ? '#eef2ff' : '#ffffff');

    return {
      id: n.id,
      position: { x: typeof n.x === 'number' ? n.x : (idx % 3) * 190 + 20, y: typeof n.y === 'number' ? n.y : Math.floor(idx / 3) * 110 + 20 },
      data: {
        label: (
          <div style={{ textAlign: 'center', fontSize: '0.8rem' }}>
            <div style={{ fontWeight: 700, color: '#0f172a' }}>{n.label}</div>
            {stateLabel && <div style={{ fontSize: '0.7rem', color: '#574db3', fontWeight: 600 }}>{stateLabel}</div>}
            {isConcept && <div style={{ fontSize: '0.7rem', color: '#475569' }}>{n.mastery_pct}% mastery</div>}
          </div>
        ),
      },
      style: {
        background: bg,
        border: isFocused ? '2px solid #574db3' : '1px solid #cbd5e1',
        borderRadius: '12px',
        padding: '8px 12px',
        minWidth: '130px',
      },
    };
  });

  const flowEdges = (spec.edges || []).map((e, idx) => {
    const isActive = !isConcept && step.active_edge_id === e.id;
    const edgeLabel = isActive && step.packet
      ? `${step.packet.protocol}: ${step.packet.label}`
      : (e.label || e.relationship || '');

    return {
      id: e.id || `edge-${idx}`,
      source: e.source,
      target: e.target,
      label: edgeLabel,
      animated: Boolean(isActive),
      style: { stroke: isActive ? '#00685a' : '#64748b', strokeWidth: isActive ? 2.5 : 1.5 },
    };
  });

  return (
    <div className="viz-flow-wrap">
      {!isConcept && step.packet && (
        <div className="viz-packet-banner">
          Active Packet ({step.packet.protocol}): <strong>{step.packet.from}</strong> → <strong>{step.packet.to}</strong> · <code>{step.packet.label}</code>
        </div>
      )}
      <div style={{ height: 270, width: '100%', borderRadius: 12, overflow: 'hidden', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
        <ReactFlow nodes={flowNodes} edges={flowEdges} fitView nodesDraggable={false} nodesConnectable={false}>
          <Background gap={16} size={1} color="#e2e8f0" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}
