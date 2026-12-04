import { analysisReport } from './report';

describe('analysisReport', () => {
  it('escapes uploaded text and names the file after the role', () => {
    const report = analysisReport({
      jdTitle: 'Java Developer',
      matchScore: 50,
      summary: '<script>x</script>',
      have: [],
      missing: [],
      meta: { source: 'llm', attempts: 1, durationMs: 1, warnings: [] },
    } as never);
    expect(report.html).not.toContain('<script>');
    expect(report.filename).toBe('talentiq-gap-analysis-java-developer.html');
  });
});
