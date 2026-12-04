import {
  Component,
  ElementRef,
  OnDestroy,
  afterNextRender,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import ForceGraph from 'force-graph';
import { GraphNode, SkillGraph } from '../../../core/models/api.models';
import { cleanGraph, escapeHtml, isRelation, linkColor, nodeStyle } from './graph-model';

type DrawnNode = GraphNode & { x?: number; y?: number; width?: number; height?: number };
type DrawnLink = { source: DrawnNode | string; target: DrawnNode | string; type: string };

const HEIGHT = 24;

/** Canvas drawing of the graph, using the force-graph library. */
@Component({
  selector: 'app-skill-graph-view',
  template: `
    <div
      #host
      class="host"
      role="img"
      aria-label="Skill knowledge graph. The comparison tab lists the same requirements as a table."
    ></div>
    @if (failed()) {
      <p class="small text-gap mt-2 mb-0" role="alert">
        The graph cannot be drawn in this browser. Use the Comparison tab instead.
      </p>
    }
  `,
  styles: `
    .host {
      height: 540px;
      overflow: hidden;
      border-radius: 8px;
      background: var(--app-bg);
    }
  `,
})
export class SkillGraphView implements OnDestroy {
  readonly data = input.required<SkillGraph>();
  /** Node ids to keep bright; null shows everything. */
  readonly highlight = input<Set<string> | null>(null);
  readonly nodeSelected = output<GraphNode>();

  private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
  private readonly graph = signal<ForceGraph<DrawnNode, DrawnLink> | null>(null);
  private resize?: ResizeObserver;
  private fitted = false;
  protected readonly failed = signal(false);

  constructor() {
    afterNextRender(() => this.create());
    // Draws new data when it arrives, for example after "Retry with AI".
    effect(() => {
      const graph = this.graph();
      const data = this.data();
      if (!graph) return;
      const clean = cleanGraph(data);
      this.fitted = false;
      // Copies, because the library writes positions into the objects it is given.
      graph.graphData({
        nodes: clean.nodes.map((n) => ({ ...n })),
        links: clean.links.map((l) => ({ ...l })),
      });
    });
  }

  zoomToFit(): void {
    this.graph()?.zoomToFit(400, 70);
  }

  ngOnDestroy(): void {
    this.resize?.disconnect();
    this.graph()?._destructor();
  }

  private create(): void {
    const el = this.host().nativeElement;
    try {
      const graph = new ForceGraph<DrawnNode, DrawnLink>(el)
        .width(el.clientWidth)
        .height(el.clientHeight)
        .autoPauseRedraw(false) // keeps highlight changes visible after the layout settles
        .cooldownTicks(120)
        .nodeLabel((n) => escapeHtml(n.label))
        .nodeCanvasObject((n, ctx, zoom) => this.drawNode(n, ctx, zoom))
        .nodePointerAreaPaint((n, color, ctx) => {
          const width = n.width ?? HEIGHT;
          const height = n.height ?? HEIGHT;
          ctx.fillStyle = color;
          ctx.fillRect(n.x! - width / 2, n.y! - height / 2, width, height);
        })
        .linkColor((l) => (this.dimmed(l) ? 'rgba(161,161,170,0.15)' : linkColor(l.type)))
        .linkLineDash((l) => (isRelation(l.type) ? [4, 3] : null))
        .onNodeClick((n) => {
          const original = this.data().nodes.find((x) => x.id === n.id);
          if (original) this.nodeSelected.emit(original);
        })
        .onEngineStop(() => {
          if (this.fitted) return;
          this.fitted = true;
          this.zoomToFit();
        });
      // Spread the nodes so their labels do not overlap.
      graph.d3Force('charge')?.['strength'](-600);
      graph.d3Force('link')?.['distance'](100);

      if (typeof ResizeObserver !== 'undefined') {
        this.resize = new ResizeObserver(() => {
          if (el.clientWidth) graph.width(el.clientWidth);
        });
        this.resize.observe(el);
      }
      this.graph.set(graph);
    } catch {
      this.failed.set(true);
    }
  }

  private drawNode(node: DrawnNode, ctx: CanvasRenderingContext2D, zoom: number): void {
    const style = nodeStyle(node);
    const keep = this.highlight();
    // Zoomed out, grow the label in graph units so it stays about the same size on screen.
    const k = Math.max(1, 1 / zoom);
    const height = HEIGHT * k;
    ctx.save();
    ctx.globalAlpha = keep && !keep.has(node.id) ? 0.15 : 1;
    ctx.font = `600 ${12 * k}px system-ui, sans-serif`;
    const width = ctx.measureText(node.label).width + 20 * k;
    node.width = width;
    node.height = height;
    ctx.beginPath();
    ctx.roundRect(node.x! - width / 2, node.y! - height / 2, width, height, height / 2);
    ctx.fillStyle = style.fill;
    ctx.fill();
    ctx.lineWidth = k;
    ctx.setLineDash(style.dashed ? [4 * k, 3 * k] : []);
    ctx.strokeStyle = style.stroke;
    ctx.stroke();
    ctx.fillStyle = style.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(node.label, node.x!, node.y!);
    ctx.restore();
  }

  private dimmed(link: DrawnLink): boolean {
    const keep = this.highlight();
    if (!keep) return false;
    const id = (end: DrawnNode | string) => (typeof end === 'string' ? end : end.id);
    return !keep.has(id(link.source)) || !keep.has(id(link.target));
  }
}
