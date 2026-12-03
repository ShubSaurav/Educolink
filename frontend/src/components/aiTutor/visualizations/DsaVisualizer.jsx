import { motion } from 'framer-motion';
import katex from 'katex';

const MotionDiv = motion.div;
const MotionCircle = motion.circle;

function renderKatexHtml(expr) {
  if (!expr) return '';
  try {
    return katex.renderToString(expr, { throwOnError: false, displayMode: false });
  } catch {
    return expr;
  }
}

export default function DsaVisualizer({ spec, activeStepIdx }) {
  const step = spec.steps[Math.min(activeStepIdx, spec.steps.length - 1)] || spec.steps[0];

  if (spec.viz_type === 'dsa_array_pointers') {
    const pointersByIndex = {};
    Object.entries(step.pointers || {}).forEach(([label, idx]) => {
      if (!pointersByIndex[idx]) pointersByIndex[idx] = [];
      pointersByIndex[idx].push(label);
    });

    return (
      <div className="viz-dsa-container">
        <div className="viz-array-row">
          {step.array.map((val, idx) => {
            const isFound = step.found_index === idx;
            const isActive = (step.active_indices || []).includes(idx);
            const isElim = (step.eliminated_indices || []).includes(idx);
            const cls = isFound
              ? 'found'
              : isActive
                ? 'active'
                : isElim
                  ? 'eliminated'
                  : '';

            return (
              <MotionDiv
                key={`${idx}-${val}`}
                layout
                animate={{ scale: isActive || isFound ? 1.08 : 1, opacity: isElim ? 0.38 : 1 }}
                transition={{ duration: 0.25 }}
                className={`viz-array-cell ${cls}`}
              >
                <span className="viz-array-val">{String(val)}</span>
                <span className="viz-array-idx">idx {idx}</span>
                {pointersByIndex[idx]?.length > 0 && (
                  <div className="viz-pointer-tags">
                    {pointersByIndex[idx].map((p) => (
                      <span key={p} className="viz-pointer-pill">{p}</span>
                    ))}
                  </div>
                )}
              </MotionDiv>
            );
          })}
        </div>
      </div>
    );
  }

  if (spec.viz_type === 'dsa_tree_graph') {
    const nodeMap = Object.fromEntries((spec.nodes || []).map((n) => [n.id, n]));
    const visited = new Set(step.visited_nodes || []);
    return (
      <div className="viz-graph-wrap">
        <svg viewBox="0 0 380 260" className="viz-svg-canvas">
          {(spec.edges || []).map((e, i) => {
            const src = nodeMap[e.source];
            const tgt = nodeMap[e.target];
            if (!src || !tgt) return null;
            return (
              <line
                key={`${e.source}-${e.target}-${i}`}
                x1={src.x}
                y1={src.y}
                x2={tgt.x}
                y2={tgt.y}
                stroke="#cbd5e1"
                strokeWidth="2.5"
              />
            );
          })}
          {(spec.nodes || []).map((n) => {
            const isActive = step.active_node === n.id;
            const isVisited = visited.has(n.id);
            const fill = isActive ? '#574db3' : isVisited ? '#00685a' : '#ffffff';
            const textColor = isActive || isVisited ? '#ffffff' : '#0f172a';
            return (
              <g key={n.id}>
                <MotionCircle
                  cx={n.x}
                  cy={n.y}
                  r={isActive ? 22 : 19}
                  fill={fill}
                  stroke={isActive ? '#9c93fe' : '#574db3'}
                  strokeWidth="2.5"
                  animate={{ r: isActive ? 22 : 19 }}
                />
                <text x={n.x} y={n.y + 5} textAnchor="middle" fontSize="13" fontWeight="700" fill={textColor}>
                  {n.label}
                </text>
              </g>
            );
          })}
        </svg>
        {step.frontier_structure && (
          <div className="viz-frontier-bar">
            <strong>{step.frontier_structure.label}:</strong>
            {(step.frontier_structure.items || []).length === 0 ? (
              <span className="viz-muted">Empty</span>
            ) : (
              step.frontier_structure.items.map((item, idx) => (
                <span key={`${item}-${idx}`} className="viz-frontier-item">{item}</span>
              ))
            )}
          </div>
        )}
      </div>
    );
  }

  // dsa_dp_table
  const isTarget = (r, c) => step.target_cell && step.target_cell[0] === r && step.target_cell[1] === c;
  const isDep = (r, c) => (step.dependency_cells || []).some((d) => d[0] === r && d[1] === c);

  return (
    <div className="viz-dp-wrap">
      {spec.recurrence_katex && (
        <div
          className="viz-katex-box"
          dangerouslySetInnerHTML={{ __html: renderKatexHtml(spec.recurrence_katex) }}
        />
      )}
      <div className="viz-dp-scroll">
        <table className="viz-dp-table">
          {spec.col_headers?.length > 0 && (
            <thead>
              <tr>
                <th />
                {spec.col_headers.map((h, i) => <th key={i}>{h}</th>)}
              </tr>
            </thead>
          )}
          <tbody>
            {(step.matrix || []).map((row, rIdx) => (
              <tr key={rIdx}>
                {spec.row_headers?.[rIdx] && <th>{spec.row_headers[rIdx]}</th>}
                {row.map((cell, cIdx) => {
                  const cls = isTarget(rIdx, cIdx) ? 'dp-target' : isDep(rIdx, cIdx) ? 'dp-dep' : '';
                  return (
                    <td key={cIdx} className={cls}>
                      {cell === null || cell === undefined ? '—' : String(cell)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
