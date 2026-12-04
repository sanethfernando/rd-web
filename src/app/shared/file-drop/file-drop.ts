import { Component, input, output, signal } from '@angular/core';
import { ACCEPTED_TYPES } from '../file-validation';

/** Drag-and-drop area that also opens the file picker on click. Emits the chosen files. */
@Component({
  selector: 'app-file-drop',
  templateUrl: './file-drop.html',
  styleUrl: './file-drop.scss',
})
export class FileDrop {
  readonly label = input('Drag & drop a file, or');
  readonly hint = input('PDF, DOCX or TXT · max 5 MB');
  readonly multiple = input(false);
  readonly disabled = input(false);
  readonly filesSelected = output<File[]>();

  protected readonly accept = ACCEPTED_TYPES;
  protected readonly dragOver = signal(false);

  protected onDragOver(event: DragEvent): void {
    event.preventDefault();
    if (!this.disabled()) this.dragOver.set(true);
  }

  protected onDrop(event: DragEvent): void {
    event.preventDefault();
    this.dragOver.set(false);
    if (this.disabled()) return;
    this.emit(event.dataTransfer?.files);
  }

  protected onPick(event: Event): void {
    const el = event.target as HTMLInputElement;
    this.emit(el.files);
    el.value = ''; // lets the same file be chosen again after an error
  }

  private emit(list: FileList | null | undefined): void {
    const files = Array.from(list ?? []);
    if (files.length) this.filesSelected.emit(this.multiple() ? files : files.slice(0, 1));
  }
}
