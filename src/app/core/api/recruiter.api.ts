import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Evaluation, SkillGraph } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class RecruiterApi {
  private http = inject(HttpClient);
  private base = '/api/recruiter/evaluations';

  evaluate(jdDocumentId: string, cvDocumentIds: string[]) {
    return this.http.post<Evaluation>(this.base, { jdDocumentId, cvDocumentIds });
  }
  get(id: string) {
    return this.http.get<Evaluation>(`${this.base}/${id}`);
  }
  buildGraph(id: string) {
    return this.http.post<SkillGraph>(`${this.base}/${id}/graph`, null);
  }
  graph(id: string) {
    return this.http.get<SkillGraph>(`${this.base}/${id}/graph`);
  }
}
