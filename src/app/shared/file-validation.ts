export const MAX_FILE_MB = 5;
export const ACCEPTED_TYPES = '.pdf,.docx,.txt';
const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt'];

/** Checks a file before upload. Returns an error message, or null when the file is fine. */
export function validateFile(file: File): string | null {
  const ext = file.name.toLowerCase().split('.').pop() ?? '';
  if (!file.name.includes('.') || !ALLOWED_EXTENSIONS.includes(ext)) {
    return `${file.name}: only PDF, DOCX or TXT files are allowed.`;
  }
  if (file.size === 0) {
    return `${file.name} is empty.`;
  }
  if (file.size > MAX_FILE_MB * 1024 * 1024) {
    return `${file.name} is larger than ${MAX_FILE_MB} MB.`;
  }
  return null;
}
