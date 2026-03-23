import { describe, it, expect } from 'vitest';
import {
  listPoliciesFromSharePointMock,
  getFileDownloadUrlMock,
  getFileMimeTypeMock,
} from './mockFilesService';

describe('mockFilesService', () => {
  describe('listPoliciesFromSharePointMock', () => {
    it('returns 5 mock files', async () => {
      const files = await listPoliciesFromSharePointMock();
      expect(files).toHaveLength(5);
    });

    it('all files have required fields', async () => {
      const files = await listPoliciesFromSharePointMock();
      for (const file of files) {
        expect(file.id).toBeTruthy();
        expect(file.name).toBeTruthy();
        expect(file.eTag).toBeTruthy();
        expect(file.file?.mimeType).toBeTruthy();
      }
    });

    it('includes both PDF and DOCX files', async () => {
      const files = await listPoliciesFromSharePointMock();
      const mimeTypes = files.map((f) => f.file?.mimeType);
      expect(mimeTypes).toContain('application/pdf');
      expect(mimeTypes).toContain(
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      );
    });
  });

  describe('getFileDownloadUrlMock', () => {
    it('returns a URL for valid mock IDs', async () => {
      const url = await getFileDownloadUrlMock('mock-pdf-001');
      expect(url).toContain('/samples/sample.pdf');
    });

    it('returns docx URL for docx mock IDs', async () => {
      const url = await getFileDownloadUrlMock('mock-docx-001');
      expect(url).toContain('/samples/sample.docx');
    });

    it('throws for unknown IDs', async () => {
      await expect(getFileDownloadUrlMock('nonexistent')).rejects.toThrow('Mock file not found');
    });
  });

  describe('getFileMimeTypeMock', () => {
    it('returns PDF MIME type for PDF files', async () => {
      const mime = await getFileMimeTypeMock('mock-pdf-001');
      expect(mime).toBe('application/pdf');
    });

    it('returns DOCX MIME type for DOCX files', async () => {
      const mime = await getFileMimeTypeMock('mock-docx-001');
      expect(mime).toBe('application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    });

    it('returns octet-stream for unknown IDs', async () => {
      const mime = await getFileMimeTypeMock('nonexistent');
      expect(mime).toBe('application/octet-stream');
    });
  });

  // ── Edge cases: data integrity ──

  describe('data integrity', () => {
    it('all file IDs are unique', async () => {
      const files = await listPoliciesFromSharePointMock();
      const ids = files.map((f) => f.id);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it('all files have valid lastModifiedDateTime', async () => {
      const files = await listPoliciesFromSharePointMock();
      for (const file of files) {
        const date = new Date(file.lastModifiedDateTime);
        expect(date.getTime()).not.toBeNaN();
      }
    });

    it('all files have positive sizes', async () => {
      const files = await listPoliciesFromSharePointMock();
      for (const file of files) {
        expect(file.size).toBeGreaterThan(0);
      }
    });

    it('all files have eTags for versioning', async () => {
      const files = await listPoliciesFromSharePointMock();
      for (const file of files) {
        expect(file.eTag).toBeTruthy();
        expect(file.eTag!.length).toBeGreaterThan(0);
      }
    });

    it('all eTags are unique', async () => {
      const files = await listPoliciesFromSharePointMock();
      const tags = files.map((f) => f.eTag);
      expect(new Set(tags).size).toBe(tags.length);
    });

    it('file names have correct extensions matching MIME type', async () => {
      const files = await listPoliciesFromSharePointMock();
      for (const file of files) {
        const ext = file.name.split('.').pop()?.toLowerCase();
        if (file.file?.mimeType === 'application/pdf') {
          expect(ext).toBe('pdf');
        } else if (
          file.file?.mimeType ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        ) {
          expect(ext).toBe('docx');
        }
      }
    });
  });

  describe('download URL edge cases', () => {
    it('returns URLs for all mock file IDs', async () => {
      const files = await listPoliciesFromSharePointMock();
      for (const file of files) {
        const url = await getFileDownloadUrlMock(file.id);
        expect(url).toContain('/samples/sample.');
      }
    });

    it('throws specific error message with the ID', async () => {
      await expect(getFileDownloadUrlMock('fake-id-123')).rejects.toThrow('fake-id-123');
    });
  });
});
