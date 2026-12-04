import { GraphLink, GraphNode, SkillGraph } from '../../../core/models/api.models';

/** Rules for the knowledge graph, kept free of canvas code so they can be tested. */

const RELATIONS = ['related_to', 'prerequisite_of', 'alternative_to', 'part_of'];

export interface NodeStyle {
  fill: string;
  stroke: string;
  text: string;
  dashed?: boolean;
}

export const NODE_STYLES = {
  job: { fill: '#18181b', stroke: '#18181b', text: '#ffffff' },
  candidate: { fill: '#1d4ed8', stroke: '#1d4ed8', text: '#ffffff' },
  covered: { fill: '#dbeafe', stroke: '#1d4ed8', text: '#1e3a8a' },
  requiredGap: { fill: '#c2410c', stroke: '#c2410c', text: '#ffffff' },
  preferredGap: { fill: '#ffedd5', stroke: '#c2410c', text: '#9a3412', dashed: true },
  extra: { fill: '#f4f4f5', stroke: '#a1a1aa', text: '#3f3f46' },
  domain: { fill: '#ede9fe', stroke: '#7c3aed', text: '#5b21b6' },
} satisfies Record<string, NodeStyle>;

export function nodeStyle(node: GraphNode): NodeStyle {
  if (node.type === 'job') return NODE_STYLES.job;
  if (node.type === 'candidate') return NODE_STYLES.candidate;
  if (node.type === 'domain') return NODE_STYLES.domain;
  if (node.status === 'gap') {
    return node.importance === 'preferred' ? NODE_STYLES.preferredGap : NODE_STYLES.requiredGap;
  }
  return node.status === 'extra' ? NODE_STYLES.extra : NODE_STYLES.covered;
}

export function isRelation(type: string): boolean {
  return RELATIONS.includes(type);
}

export function linkColor(type: string): string {
  if (type === 'requires') return '#71717a';
  if (type === 'has') return '#93c5fd';
  if (type === 'in_domain') return '#c4b5fd';
  return '#d97706';
}

/** Drops repeated node ids and links to missing nodes; the graph library throws on those. */
export function cleanGraph(graph: SkillGraph): { nodes: GraphNode[]; links: GraphLink[] } {
  const nodes = [...new Map((graph.nodes ?? []).map((n) => [n.id, n])).values()];
  const ids = new Set(nodes.map((n) => n.id));
  const links = (graph.links ?? []).filter((l) => ids.has(l.source) && ids.has(l.target));
  return { nodes, links };
}

/** Ids to keep bright when one candidate is highlighted: the candidate, their skills and the job. */
export function highlightedIds(
  nodes: GraphNode[],
  links: GraphLink[],
  candidateId: string,
): Set<string> {
  const ids = new Set([candidateId, ...nodes.filter((n) => n.type === 'job').map((n) => n.id)]);
  for (const link of links) {
    if (link.type !== 'has') continue;
    if (link.source === candidateId) ids.add(link.target);
    if (link.target === candidateId) ids.add(link.source);
  }
  return ids;
}

/** Plain-language facts about a node, for the side panel. */
export function describeNode(node: GraphNode, nodes: GraphNode[], links: GraphLink[]): string[] {
  const label = (id: string) => nodes.find((n) => n.id === id)?.label ?? id;
  const touching = links.filter((l) => l.source === node.id || l.target === node.id);
  const names = (type: string) =>
    touching
      .filter((l) => l.type === type)
      .map((l) => label(l.source === node.id ? l.target : l.source));

  if (node.type === 'job') return [`Requires or prefers ${names('requires').length} skills`];
  if (node.type === 'candidate') return [`Skills: ${names('has').join(', ') || 'none listed'}`];
  if (node.type === 'domain') return [`Skills: ${names('in_domain').join(', ') || 'none listed'}`];

  const asked = { required: 'Required by the role', preferred: 'Preferred by the role' };
  const facts = [
    node.importance ? asked[node.importance] : 'Not asked for by the role',
    `Held by: ${names('has').join(', ') || 'none of the candidates'}`,
  ];
  const domain = node.domain ?? names('in_domain')[0];
  if (domain) facts.push(`Domain: ${domain}`);
  for (const l of touching.filter((x) => isRelation(x.type))) {
    facts.push(`${label(l.source)} ${l.type.replaceAll('_', ' ')} ${label(l.target)}`);
  }
  return facts;
}

export function escapeHtml(text: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return String(text).replace(/[&<>"']/g, (c) => entities[c]);
}
