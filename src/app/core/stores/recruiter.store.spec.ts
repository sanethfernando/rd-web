import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { errorInterceptor } from '../error.interceptor';
import { RecruiterStore } from './recruiter.store';

const cv = (name: string) => new File([`content of ${name}`], name);
const isUpload = (url: string) => url === '/api/documents';

describe('RecruiterStore (CV queue)', () => {
  let http: HttpTestingController;
  let store: RecruiterStore;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    store = TestBed.inject(RecruiterStore);
  });

  afterEach(() => http.verify({ ignoreCancelled: true }));

  const uploads = () => http.match((r) => isUpload(r.url));
  const extract = (id: string) => http.expectOne((r) => r.url === `/api/documents/${id}/extract`);
  const statuses = () => store.rows().map((r) => r.status);
  const fail = { error: { code: 'EMPTY_TEXT', message: 'No readable text.' } };

  it('processes two files at a time and one failure does not stop the others', () => {
    store.addFiles([cv('a.pdf'), cv('b.pdf'), cv('c.pdf')]);
    const [a, b, ...others] = uploads();
    expect(others.length).toBe(0);
    expect(statuses()).toEqual(['uploading', 'uploading', 'queued']);

    a.flush(fail, { status: 422, statusText: 'Unprocessable' });
    expect(store.rows()[0].error).toBe('No readable text.');

    const [c] = uploads(); // the free slot is used by the third file
    b.flush({ id: 'doc_b' });
    extract('doc_b').flush({ profile: { name: 'Candidate B' } });
    c.flush({ id: 'doc_c' });
    extract('doc_c').flush({ profile: {} });

    expect(statuses()).toEqual(['failed', 'ready', 'ready']);
    expect(store.rows().map((r) => r.candidate)).toEqual([undefined, 'Candidate B', 'c']);
  });

  it('retries only the extraction when the upload had already worked', () => {
    store.addFiles([cv('a.pdf')]);
    uploads()[0].flush({ id: 'doc_a' });
    extract('doc_a').flush(null, { status: 500, statusText: 'Error' });
    expect(statuses()).toEqual(['failed']);

    store.retry(store.rows()[0].key);
    http.expectNone((r) => isUpload(r.url));
    const again = extract('doc_a');
    expect(again.request.params.get('force')).toBe('true');
    again.flush({ profile: { name: 'A' } });
    expect(statuses()).toEqual(['ready']);
  });

  it('rejects wrong types, repeated names and more than ten files', () => {
    store.addFiles([cv('photo.png')]);
    expect(store.rows().length).toBe(0);
    expect(store.rejected()[0]).toContain('only PDF, DOCX or TXT');

    store.addFiles(Array.from({ length: 11 }, (_, i) => cv(`cv${i}.pdf`)).concat(cv('cv0.pdf')));
    expect(store.rows().length).toBe(10);
    expect(store.rejected().join(' ')).toContain('limit is 10');
    expect(store.rejected().join(' ')).toContain('already in the list');
    expect(uploads().length).toBe(2);
    store.reset();
    expect(uploads().length).toBe(0); // clearing the list must not start the waiting files
  });

  it('flags identical content and never deletes the shared document through it', () => {
    store.addFiles([cv('a.pdf'), cv('copy.pdf')]);
    const [a, copy] = uploads();
    a.flush({ id: 'doc_a' });
    extract('doc_a').flush({ profile: {} });
    copy.flush({ id: 'doc_a', deduplicated: true });
    expect(store.rows()[1].error).toBe('Same content as a.pdf');

    store.remove(store.rows()[1].key);
    http.expectNone('/api/documents/doc_a');
    store.remove(store.rows()[0].key);
    expect(http.expectOne('/api/documents/doc_a').request.method).toBe('DELETE');
  });

  it('removing a file that is still uploading cancels it and frees its slot', () => {
    store.addFiles([cv('a.pdf'), cv('b.pdf'), cv('c.pdf')]);
    const [a] = uploads();
    store.remove(store.rows()[0].key);
    expect(a.cancelled).toBe(true);
    expect(uploads().length).toBe(1); // c started
    store.reset();
  });
});
