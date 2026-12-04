import { GraphLink, GraphNode, SkillGraph } from '../../../core/models/api.models';
import {
  NODE_STYLES,
  cleanGraph,
  describeNode,
  escapeHtml,
  highlightedIds,
  nodeStyle,
} from './graph-model';

const nodes: GraphNode[] = [
  { id: 'job', type: 'job', label: 'Backend Engineer' },
  { id: 'c1', type: 'candidate', label: 'Ayesha' },
  {
    id: 'aws',
    type: 'skill',
    label: 'AWS',
    importance: 'required',
    status: 'gap',
    domain: 'Cloud',
  },
  { id: 'docker', type: 'skill', label: 'Docker', importance: 'required', status: 'covered' },
];
const links: GraphLink[] = [
  { source: 'job', target: 'aws', type: 'requires' },
  { source: 'c1', target: 'docker', type: 'has' },
  { source: 'docker', target: 'aws', type: 'prerequisite_of' },
];

describe('graph model', () => {
  it('removes duplicate nodes and links that point nowhere', () => {
    const graph = {
      nodes: [...nodes, nodes[0]],
      links: [...links, { source: 'c1', target: 'ghost', type: 'has' }],
    } as SkillGraph;
    const clean = cleanGraph(graph);
    expect(clean.nodes.length).toBe(4);
    expect(clean.links.length).toBe(3);
  });

  it('colours skills by status and importance', () => {
    expect(nodeStyle(nodes[2])).toBe(NODE_STYLES.requiredGap);
    expect(nodeStyle({ ...nodes[2], importance: 'preferred' })).toBe(NODE_STYLES.preferredGap);
    expect(nodeStyle(nodes[3])).toBe(NODE_STYLES.covered);
  });

  it('highlights a candidate with their skills and the job', () => {
    expect([...highlightedIds(nodes, links, 'c1')].sort()).toEqual(['c1', 'docker', 'job']);
  });

  it('describes a missing skill', () => {
    expect(describeNode(nodes[2], nodes, links)).toEqual([
      'Required by the role',
      'Held by: none of the candidates',
      'Domain: Cloud',
      'Docker prerequisite of AWS',
    ]);
  });

  it('escapes labels used in tooltips', () => {
    expect(escapeHtml('<img src=x onerror="a()">')).toBe(
      '&lt;img src=x onerror=&quot;a()&quot;&gt;',
    );
  });
});
