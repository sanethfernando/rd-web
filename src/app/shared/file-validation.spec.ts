import { validateFile } from './file-validation';

const file = (name: string, bytes: number) => new File([new Uint8Array(bytes)], name);

describe('validateFile', () => {
  it('accepts PDF, DOCX and TXT files in any letter case', () => {
    expect(validateFile(file('cv.pdf', 10))).toBeNull();
    expect(validateFile(file('cv.DOCX', 10))).toBeNull();
    expect(validateFile(file('cv.txt', 10))).toBeNull();
  });

  it('rejects other types and files without an extension', () => {
    expect(validateFile(file('photo.png', 10))).toContain('only PDF, DOCX or TXT');
    expect(validateFile(file('pdf', 10))).toContain('only PDF, DOCX or TXT');
  });

  it('rejects empty and oversized files', () => {
    expect(validateFile(file('cv.pdf', 0))).toContain('is empty');
    expect(validateFile(file('cv.pdf', 5 * 1024 * 1024 + 1))).toContain('larger than 5 MB');
  });
});
