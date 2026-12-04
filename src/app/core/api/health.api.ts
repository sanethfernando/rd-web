import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { LlmHealth } from '../models/api.models';

@Injectable({ providedIn: 'root' })
export class HealthApi {
  private http = inject(HttpClient);
  app() {
    return this.http.get<{ status: string }>('/api/health');
  }
  llm() {
    return this.http.get<LlmHealth>('/api/health/llm');
  }
}
