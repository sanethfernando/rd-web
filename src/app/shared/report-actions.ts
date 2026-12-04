import { Component, input } from '@angular/core';
import { Report } from './report';

@Component({
  selector: 'app-report-actions',
  template: `
    <div class="d-flex flex-wrap gap-2">
      <button type="button" class="btn btn-sm btn-outline-primary" (click)="download()">
        Download report
      </button>
      <button type="button" class="btn btn-sm btn-outline-secondary" (click)="print()">
        Print / Save as PDF
      </button>
    </div>
  `,
})
export class ReportActions {
  /** Builds the report only when a button is clicked. */
  readonly report = input.required<() => Report>();

  protected download(): void {
    const { filename, html } = this.report()();
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url));
  }

  /** Prints the report from a hidden frame, so the app's navbar and buttons are left out. */
  protected print(): void {
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0';
    frame.onload = () => {
      const view = frame.contentWindow!;
      view.onafterprint = () => frame.remove();
      view.focus();
      view.print();
    };
    frame.srcdoc = this.report()().html;
    document.body.appendChild(frame);
  }
}
