import { z } from 'zod';

const DsaArrayPointersStepSchema = z.object({
  step_number: z.number().int().min(1),
  caption: z.string().min(1),
  array: z.array(z.union([z.number(), z.string()])).min(1),
  pointers: z.record(z.string(), z.number()).default({}),
  active_indices: z.array(z.number().int()).default([]),
  eliminated_indices: z.array(z.number().int()).default([]),
  found_index: z.number().int().nullable().optional(),
});

const DsaArrayPointersSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('dsa_array_pointers'),
  title: z.string().min(1),
  subject: z.string().default('DSA'),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  steps: z.array(DsaArrayPointersStepSchema).min(1),
});

const DsaTreeGraphSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('dsa_tree_graph'),
  title: z.string().min(1),
  subject: z.string().default('DSA'),
  directed: z.boolean().default(false),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  nodes: z.array(z.object({ id: z.string(), label: z.string(), x: z.number(), y: z.number() })).min(1),
  edges: z.array(z.object({ source: z.string(), target: z.string(), weight: z.union([z.number(), z.string()]).nullable().optional() })).default([]),
  steps: z.array(z.object({
    step_number: z.number().int().min(1),
    caption: z.string(),
    active_node: z.string().nullable().optional(),
    visited_nodes: z.array(z.string()).default([]),
    frontier_structure: z.object({ label: z.string(), items: z.array(z.string()) }).nullable().optional(),
  })).min(1),
});

const DsaDpTableSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('dsa_dp_table'),
  title: z.string().min(1),
  subject: z.string().default('DSA'),
  row_headers: z.array(z.string()).default([]),
  col_headers: z.array(z.string()).default([]),
  recurrence_katex: z.string().default(''),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  steps: z.array(z.object({
    step_number: z.number().int().min(1),
    caption: z.string(),
    matrix: z.array(z.array(z.union([z.number(), z.string()]).nullable())),
    target_cell: z.array(z.number().int()).length(2).nullable().optional(),
    dependency_cells: z.array(z.array(z.number().int())).default([]),
  })).min(1),
});

const CodeExecutionTraceSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('code_execution_trace'),
  title: z.string().min(1),
  subject: z.string().default('Programming'),
  language: z.string().default('python'),
  code_lines: z.array(z.string()).min(1),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  steps: z.array(z.object({
    step_number: z.number().int().min(1),
    caption: z.string(),
    active_line: z.number().int().min(1),
    variables: z.record(z.string(), z.any()).default({}),
    call_stack: z.array(z.object({ fn: z.string(), args: z.record(z.string(), z.any()).default({}), status: z.string().default('running') })).default([]),
  })).min(1),
});

const MathPlotSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('math_plot'),
  title: z.string().min(1),
  subject: z.string().default('Mathematics'),
  x_range: z.array(z.number()).length(2).default([-5, 5]),
  y_range: z.array(z.number()).length(2).default([-5, 10]),
  equation_katex: z.string().default(''),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  steps: z.array(z.object({
    step_number: z.number().int().min(1),
    caption: z.string(),
    series: z.array(z.object({
      label: z.string(),
      kind: z.enum(['curve', 'line', 'scatter', 'vector']).default('curve'),
      points: z.array(z.array(z.number()).length(2)).min(2),
      color: z.string().default('#574db3'),
    })).min(1),
    markers: z.array(z.object({ x: z.number(), y: z.number(), label: z.string() })).default([]),
    shaded_area: z.array(z.number()).nullable().optional(),
  })).min(1),
});

const NetworkDiagramSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('network_diagram'),
  title: z.string().min(1),
  subject: z.string().default('Computer Networks'),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  nodes: z.array(z.object({ id: z.string(), label: z.string(), role: z.string().default('node'), x: z.number(), y: z.number() })).min(1),
  edges: z.array(z.object({ id: z.string(), source: z.string(), target: z.string(), label: z.string().default('') })).default([]),
  steps: z.array(z.object({
    step_number: z.number().int().min(1),
    caption: z.string(),
    active_edge_id: z.string().nullable().optional(),
    packet: z.object({ from: z.string(), to: z.string(), label: z.string(), protocol: z.string().default('TCP') }).nullable().optional(),
    node_states: z.record(z.string(), z.string()).default({}),
  })).min(1),
});

const ConceptGraphSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('concept_graph'),
  title: z.string().min(1),
  subject: z.string().default('General'),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  nodes: z.array(z.object({ id: z.string(), label: z.string(), mastery_pct: z.number().default(25), status: z.enum(['weak', 'learning', 'mastered']).default('learning') })).min(1),
  edges: z.array(z.object({ source: z.string(), target: z.string(), relationship: z.string().default('PREREQUISITE_OF') })).default([]),
  steps: z.array(z.object({ step_number: z.number().int().min(1), caption: z.string(), focus_node_id: z.string().nullable().optional() })).min(1),
});

const FallbackConceptCardsSchema = z.object({
  schema_version: z.literal('1.0').default('1.0'),
  viz_id: z.string().min(1),
  viz_type: z.literal('fallback_concept_cards'),
  title: z.string().min(1),
  subject: z.string().default('General'),
  total_steps: z.number().int().min(1),
  fallback_summary: z.string().min(1),
  steps: z.array(z.object({
    step_number: z.number().int().min(1),
    caption: z.string(),
    heading: z.string(),
    bullets: z.array(z.string()).default([]),
    katex_formula: z.string().default(''),
  })).min(1),
});

export const VisualizationSpecSchema = z.discriminatedUnion('viz_type', [
  DsaArrayPointersSchema,
  DsaTreeGraphSchema,
  DsaDpTableSchema,
  CodeExecutionTraceSchema,
  MathPlotSchema,
  NetworkDiagramSchema,
  ConceptGraphSchema,
  FallbackConceptCardsSchema,
]);

export function safeValidateVisualizationSpec(rawSpec) {
  if (!rawSpec || typeof rawSpec !== 'object') {
    return { valid: false, spec: null, error: 'No visualization specification provided.' };
  }
  const parsed = VisualizationSpecSchema.safeParse(rawSpec);
  if (parsed.success) {
    return { valid: true, spec: parsed.data, error: null };
  }
  return {
    valid: false,
    error: 'Visualization spec rejected by client Zod validator.',
    spec: {
      schema_version: '1.0',
      viz_id: 'fallback_safe',
      viz_type: 'fallback_concept_cards',
      title: String(rawSpec.title || 'Concept Summary'),
      subject: String(rawSpec.subject || 'General'),
      total_steps: 1,
      fallback_summary: String(rawSpec.fallback_summary || 'Guided explanation active.'),
      steps: [
        {
          step_number: 1,
          caption: String(rawSpec.fallback_summary || 'Review structured steps in the tutor panel.'),
          heading: String(rawSpec.title || 'Visual Fallback'),
          bullets: [String(rawSpec.fallback_summary || 'Interactive steps synchronized with explanation.')],
          katex_formula: '',
        },
      ],
    },
  };
}
