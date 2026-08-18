export const MINDMAP_THEMES = {
  modern: {
    name: 'Modern Gradient',
    canvasBg: '#f8fafc',
    gridColor: 'rgba(99, 102, 241, 0.04)',
    fontFamily: "'Inter', 'Segoe UI', sans-serif",
    edgeColor: '#6366f1',
    edgeWidth: 2.2,
    nodeStyles: {
      root: { fill: 'url(#grad-modern-root)', stroke: '#4338ca', strokeWidth: 1.5, color: '#ffffff', shadow: '0 10px 25px rgba(79, 70, 229, 0.25)', rx: 20, ry: 20 },
      branch: { fill: 'url(#grad-modern-branch)', stroke: '#818cf8', strokeWidth: 2, color: '#1e1b4b', shadow: '0 4px 12px rgba(129, 140, 248, 0.15)', rx: 12, ry: 12 },
      leaf: { fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1.2, color: '#334155', shadow: '0 2px 6px rgba(0, 0, 0, 0.04)', rx: 8, ry: 8 }
    }
  },
  glass: {
    name: 'Holographic Glass',
    canvasBg: 'linear-gradient(135deg, #0f172a, #1e1b4b)',
    gridColor: 'rgba(255, 255, 255, 0.02)',
    fontFamily: "'Outfit', 'Inter', sans-serif",
    edgeColor: '#a78bfa',
    edgeWidth: 2,
    nodeStyles: {
      root: { fill: 'rgba(255, 255, 255, 0.15)', stroke: 'rgba(167, 139, 250, 0.5)', strokeWidth: 2, color: '#ffffff', shadow: '0 8px 32px rgba(0, 0, 0, 0.3)', backdropFilter: 'blur(8px)', rx: 20, ry: 20 },
      branch: { fill: 'rgba(255, 255, 255, 0.08)', stroke: 'rgba(255, 255, 255, 0.2)', strokeWidth: 1.5, color: '#e8f3ff', shadow: '0 4px 16px rgba(0, 0, 0, 0.2)', backdropFilter: 'blur(6px)', rx: 12, ry: 12 },
      leaf: { fill: 'rgba(255, 255, 255, 0.04)', stroke: 'rgba(255, 255, 255, 0.1)', strokeWidth: 1.2, color: '#cbd5e1', shadow: '0 2px 8px rgba(0, 0, 0, 0.1)', backdropFilter: 'blur(4px)', rx: 8, ry: 8 }
    }
  },
  neon: {
    name: 'Cyberpunk Neon',
    canvasBg: '#020205',
    gridColor: 'rgba(0, 255, 255, 0.015)',
    fontFamily: "'Fira Code', monospace",
    edgeColor: '#ff007f',
    edgeWidth: 2.5,
    nodeStyles: {
      root: { fill: '#000000', stroke: '#00ffff', strokeWidth: 2.5, color: '#00ffff', shadow: '0 0 15px rgba(0, 255, 255, 0.6)', rx: 24, ry: 24 },
      branch: { fill: '#000000', stroke: '#ff007f', strokeWidth: 2, color: '#ff007f', shadow: '0 0 10px rgba(255, 0, 127, 0.5)', rx: 12, ry: 12 },
      leaf: { fill: '#000000', stroke: '#39ff14', strokeWidth: 1.5, color: '#39ff14', shadow: '0 0 6px rgba(57, 255, 20, 0.4)', rx: 8, ry: 8 }
    }
  },
  pastel: {
    name: 'Pastel Blossom',
    canvasBg: '#fffbeb',
    gridColor: 'rgba(217, 119, 6, 0.03)',
    fontFamily: "'Quicksand', 'Outfit', sans-serif",
    edgeColor: '#fca5a5',
    edgeWidth: 2,
    nodeStyles: {
      root: { fill: 'url(#grad-pastel-root)', stroke: '#ef4444', strokeWidth: 1.5, color: '#7f1d1d', shadow: '0 6px 16px rgba(239, 68, 68, 0.12)', rx: 20, ry: 20 },
      branch: { fill: 'url(#grad-pastel-branch)', stroke: '#f97316', strokeWidth: 1.5, color: '#7c2d12', shadow: '0 4px 10px rgba(249, 115, 22, 0.1)', rx: 12, ry: 12 },
      leaf: { fill: '#f0fdf4', stroke: '#bbf7d0', strokeWidth: 1.2, color: '#166534', shadow: '0 2px 6px rgba(22, 101, 52, 0.05)', rx: 8, ry: 8 }
    }
  },
  sketch: {
    name: 'Hand Drawn',
    canvasBg: '#fafaf9',
    gridColor: 'rgba(0, 0, 0, 0.02)',
    fontFamily: "'Architects Daughter', cursive, sans-serif",
    edgeColor: '#374151',
    edgeWidth: 2.2,
    nodeStyles: {
      root: { fill: '#e0f2fe', stroke: '#1f2937', strokeWidth: 2.5, color: '#111827', shadow: '3px 4px 0px rgba(0, 0, 0, 0.85)', rx: 22, ry: 22 },
      branch: { fill: '#fef08a', stroke: '#1f2937', strokeWidth: 2, color: '#111827', shadow: '2px 3px 0px rgba(0, 0, 0, 0.85)', rx: 12, ry: 12 },
      leaf: { fill: '#ffffff', stroke: '#1f2937', strokeWidth: 1.5, color: '#374151', shadow: '1px 2px 0px rgba(0, 0, 0, 0.85)', rx: 8, ry: 8 }
    }
  },
  minimal: {
    name: 'Minimal Tech',
    canvasBg: '#ffffff',
    gridColor: 'rgba(0, 0, 0, 0.01)',
    fontFamily: "'Inter', sans-serif",
    edgeColor: '#94a3b8',
    edgeWidth: 1.2,
    nodeStyles: {
      root: { fill: '#ffffff', stroke: '#1e293b', strokeWidth: 1.5, color: '#0f172a', shadow: 'none', rx: 8, ry: 8 },
      branch: { fill: '#ffffff', stroke: '#cbd5e1', strokeWidth: 1.2, color: '#334155', shadow: 'none', rx: 4, ry: 4 },
      leaf: { fill: '#ffffff', stroke: '#f1f5f9', strokeWidth: 1, color: '#64748b', shadow: 'none', rx: 2, ry: 2 }
    }
  },
  royal: {
    name: 'Midnight Royal',
    canvasBg: 'linear-gradient(135deg, #09090b, #18181b)',
    gridColor: 'rgba(251, 191, 36, 0.015)',
    fontFamily: "'Outfit', 'Inter', sans-serif",
    edgeColor: '#fbbf24',
    edgeWidth: 2,
    nodeStyles: {
      root: { fill: 'url(#grad-royal-root)', stroke: '#d97706', strokeWidth: 2, color: '#fbbf24', shadow: '0 8px 24px rgba(217, 119, 6, 0.25)', rx: 20, ry: 20 },
      branch: { fill: '#27272a', stroke: '#fbbf24', strokeWidth: 1.5, color: '#fef08a', shadow: '0 4px 12px rgba(251, 191, 36, 0.1)', rx: 12, ry: 12 },
      leaf: { fill: '#18181b', stroke: '#3f3f46', strokeWidth: 1.2, color: '#e4e4e7', shadow: '0 2px 6px rgba(0, 0, 0, 0.2)', rx: 8, ry: 8 }
    }
  },
  forest: {
    name: 'Forest Zen',
    canvasBg: '#f4fbf7',
    gridColor: 'rgba(22, 101, 52, 0.02)',
    fontFamily: "'Quicksand', 'Inter', sans-serif",
    edgeColor: '#166534',
    edgeWidth: 2,
    nodeStyles: {
      root: { fill: 'url(#grad-forest-root)', stroke: '#15803d', strokeWidth: 1.5, color: '#f0fdf4', shadow: '0 6px 18px rgba(22, 101, 52, 0.15)', rx: 20, ry: 20 },
      branch: { fill: '#dcfce7', stroke: '#86efac', strokeWidth: 1.5, color: '#14532d', shadow: '0 4px 10px rgba(134, 239, 172, 0.1)', rx: 12, ry: 12 },
      leaf: { fill: '#ffffff', stroke: '#bbf7d0', strokeWidth: 1.2, color: '#166534', shadow: '0 2px 6px rgba(22, 101, 52, 0.05)', rx: 8, ry: 8 }
    }
  },
  sunset: {
    name: 'Sunset Crimson',
    canvasBg: '#fffaf5',
    gridColor: 'rgba(234, 88, 12, 0.02)',
    fontFamily: "'Outfit', 'Inter', sans-serif",
    edgeColor: '#c2410c',
    edgeWidth: 2,
    nodeStyles: {
      root: { fill: 'url(#grad-sunset-root)', stroke: '#b91c1c', strokeWidth: 1.5, color: '#ffffff', shadow: '0 8px 20px rgba(234, 88, 12, 0.2)', rx: 20, ry: 20 },
      branch: { fill: '#ffedd5', stroke: '#fed7aa', strokeWidth: 1.5, color: '#7c2d12', shadow: '0 4px 10px rgba(254, 215, 170, 0.1)', rx: 12, ry: 12 },
      leaf: { fill: '#ffffff', stroke: '#ffddd2', strokeWidth: 1.2, color: '#9a3412', shadow: '0 2px 6px rgba(154, 52, 18, 0.04)', rx: 8, ry: 8 }
    }
  }
};
