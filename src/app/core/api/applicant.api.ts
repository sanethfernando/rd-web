import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Analysis, Roadmap, RoadmapRequest } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class ApplicantApi {
  private http = inject(HttpClient);
  private base = '/api/applicant/analyses';

  analyze(cvDocumentId: string, jdDocumentId: string, force = false) {
    return this.http.post<Analysis>(this.base, { cvDocumentId, jdDocumentId, force });
  }
  get(id: string) {
    return this.http.get<Analysis>(`${this.base}/${id}`);
  }
  createRoadmap(id: string, body: RoadmapRequest) {
    return this.http.post<Roadmap>(`${this.base}/${id}/roadmaps`, body);
  }
  roadmaps(id: string) {
    return this.http.get<Roadmap[]>(`${this.base}/${id}/roadmaps`);
  }
}
