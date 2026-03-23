import { describe, it, expect } from 'vitest';
import { fileTypeFromMime, fileTypeFromName, isPreviewSupported } from './fileUtils';

describe('fileTypeFromMime', () => {
  it('returns pdf for PDF MIME type', () => {
    expect(fileTypeFromMime('application/pdf')).toBe('pdf');
  });

  it('returns docx for Word MIME type', () => {
    expect(
      fileTypeFromMime('application/vnd.openxmlformats-officedocument.wordprocessingml.document')
    ).toBe('docx');
  });

  it('returns pptx for PowerPoint MIME type', () => {
    expect(
      fileTypeFromMime('application/vnd.openxmlformats-officedocument.presentationml.presentation')
    ).toBe('pptx');
  });

  it('returns other for unknown MIME type', () => {
    expect(fileTypeFromMime('application/octet-stream')).toBe('other');
  });

  it('returns other for empty string', () => {
    expect(fileTypeFromMime('')).toBe('other');
  });
});

describe('fileTypeFromName', () => {
  it('returns pdf for .pdf files', () => {
    expect(fileTypeFromName('policy.pdf')).toBe('pdf');
  });

  it('returns docx for .docx files', () => {
    expect(fileTypeFromName('document.docx')).toBe('docx');
  });

  it('returns pptx for .pptx files', () => {
    expect(fileTypeFromName('slides.pptx')).toBe('pptx');
  });

  it('returns other for unknown extensions', () => {
    expect(fileTypeFromName('file.txt')).toBe('other');
  });

  it('is case insensitive', () => {
    expect(fileTypeFromName('DOCUMENT.PDF')).toBe('pdf');
    expect(fileTypeFromName('file.DOCX')).toBe('docx');
  });

  it('handles files with multiple dots', () => {
    expect(fileTypeFromName('my.policy.v2.pdf')).toBe('pdf');
  });

  it('returns other for files with no extension', () => {
    expect(fileTypeFromName('README')).toBe('other');
  });
});

describe('isPreviewSupported', () => {
  it('returns true for pdf', () => {
    expect(isPreviewSupported('pdf')).toBe(true);
  });

  it('returns true for docx', () => {
    expect(isPreviewSupported('docx')).toBe(true);
  });

  it('returns false for pptx', () => {
    expect(isPreviewSupported('pptx')).toBe(false);
  });

  it('returns false for other', () => {
    expect(isPreviewSupported('other')).toBe(false);
  });
});

// ── Additional edge cases ──

describe('fileTypeFromMime edge cases', () => {
  it('returns other for text/plain', () => {
    expect(fileTypeFromMime('text/plain')).toBe('other');
  });

  it('returns other for image/png', () => {
    expect(fileTypeFromMime('image/png')).toBe('other');
  });

  it('returns other for application/json', () => {
    expect(fileTypeFromMime('application/json')).toBe('other');
  });

  it('is case-sensitive (MIME types are lowercase by spec)', () => {
    expect(fileTypeFromMime('APPLICATION/PDF')).toBe('other');
  });

  it('returns other for legacy .doc MIME type', () => {
    expect(fileTypeFromMime('application/msword')).toBe('other');
  });

  it('returns other for .xls MIME type', () => {
    expect(
      fileTypeFromMime('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    ).toBe('other');
  });
});

describe('fileTypeFromName edge cases', () => {
  it('handles dotfile with no real extension', () => {
    expect(fileTypeFromName('.gitignore')).toBe('other');
  });

  it('handles path-like filename', () => {
    expect(fileTypeFromName('folder/subfolder/policy.pdf')).toBe('pdf');
  });

  it('handles spaces in filename', () => {
    expect(fileTypeFromName('My Important Policy.pdf')).toBe('pdf');
  });

  it('handles .doc (not .docx)', () => {
    expect(fileTypeFromName('old-document.doc')).toBe('other');
  });

  it('handles .ppt (not .pptx)', () => {
    expect(fileTypeFromName('old-slides.ppt')).toBe('other');
  });

  it('handles empty string', () => {
    expect(fileTypeFromName('')).toBe('other');
  });

  it('handles file with only extension', () => {
    expect(fileTypeFromName('.pdf')).toBe('pdf');
  });
});
