/**
 * Mock implementation of the Graph files service.
 * Used when SHAREPOINT_SITE_ID is empty (demo/test mode).
 * Serves sample PDF/DOCX files from public/samples/.
 */

import type { GraphDriveItem } from '@/types/policy';

const MOCK_FILES: GraphDriveItem[] = [
  {
    id: 'mock-pdf-001',
    name: 'Employee Code of Conduct.pdf',
    size: 245000,
    lastModifiedDateTime: '2025-12-01T10:00:00Z',
    eTag: '"v1-code-of-conduct"',
    webUrl: '#',
    file: { mimeType: 'application/pdf' },
  },
  {
    id: 'mock-pdf-002',
    name: 'Data Privacy Policy.pdf',
    size: 180000,
    lastModifiedDateTime: '2025-11-15T09:30:00Z',
    eTag: '"v1-data-privacy"',
    webUrl: '#',
    file: { mimeType: 'application/pdf' },
  },
  {
    id: 'mock-pdf-003',
    name: 'Workplace Safety Guidelines.pdf',
    size: 320000,
    lastModifiedDateTime: '2026-01-10T14:00:00Z',
    eTag: '"v1-safety-guidelines"',
    webUrl: '#',
    file: { mimeType: 'application/pdf' },
  },
  {
    id: 'mock-docx-001',
    name: 'Remote Work Policy.docx',
    size: 95000,
    lastModifiedDateTime: '2026-02-20T11:00:00Z',
    eTag: '"v1-remote-work"',
    webUrl: '#',
    file: {
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    },
  },
  {
    id: 'mock-pdf-004',
    name: 'Anti-Harassment Policy.pdf',
    size: 210000,
    lastModifiedDateTime: '2026-03-01T08:00:00Z',
    eTag: '"v1-anti-harassment"',
    webUrl: '#',
    file: { mimeType: 'application/pdf' },
  },
];

export async function listPoliciesFromSharePointMock(): Promise<GraphDriveItem[]> {
  return MOCK_FILES;
}

export async function getFileDownloadUrlMock(itemId: string): Promise<string> {
  const file = MOCK_FILES.find((f) => f.id === itemId);
  if (!file) throw new Error(`Mock file not found: ${itemId}`);

  // Point to local sample files in public/samples/
  const ext = file.name.split('.').pop()?.toLowerCase();
  return `${process.env.NEXTAUTH_URL ?? 'http://localhost:3000'}/samples/sample.${ext}`;
}

export async function getFileMimeTypeMock(itemId: string): Promise<string> {
  const file = MOCK_FILES.find((f) => f.id === itemId);
  return file?.file?.mimeType ?? 'application/octet-stream';
}
