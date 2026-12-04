import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { DocumentOut, ExtractOut } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class DocumentApi {
  private http = inject(HttpClient);

  upload(kind: 'CV' | 'JD', input: File | string) {
    const form = new FormData(); // do not set Content-Type yourself
    form.append('kind', kind);
    form.append(typeof input === 'string' ? 'text' : 'file', input);
    return this.http.post<DocumentOut>('/api/documents', form);
  }
  get(id: string) {
    return this.http.get<DocumentOut>(`/api/documents/${id}`);
  }
  extract(id: string, force = false) {
    return this.http.post<ExtractOut>(`/api/documents/${id}/extract`, null, { params: { force } });
  }
  remove(id: string) {
    return this.http.delete<void>(`/api/documents/${id}`);
  }
}
