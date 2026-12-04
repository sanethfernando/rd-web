import { Component, computed, input, model, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DocumentOut } from '../../core/models/api.models';
import { FileDrop } from '../file-drop/file-drop';
import { JD_MAX_CHARS, JD_MIN_CHARS, JdMode } from './jd-limits';

/** Job description entry: paste the text or upload a file. Used by both workspaces. */
@Component({
  selector: 'app-jd-input',
  imports: [FileDrop, FormsModule],
  templateUrl: './jd-input.html',
  styleUrl: './jd-input.scss',
})
export class JdInput {
  readonly mode = model.required<JdMode>();
  readonly text = model.required<string>();
  /** The uploaded file's document, when in file mode. */
  readonly doc = input<DocumentOut | null>(null);
  readonly busy = input(false);
  readonly error = input<string | null>(null);
  readonly filesSelected = output<File[]>();

  protected readonly min = JD_MIN_CHARS;
  protected readonly max = JD_MAX_CHARS;
  protected readonly length = computed(() => this.text().trim().length);
  protected readonly tooShort = computed(() => this.length() > 0 && this.length() < JD_MIN_CHARS);
}
