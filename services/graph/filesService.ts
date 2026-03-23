import { env } from '@/lib/env';
import { getGraphClient } from './graphClient';
import {
  listPoliciesFromSharePointMock,
  getFileDownloadUrlMock,
  getFileMimeTypeMock,
} from './mockFilesService';
import type { GraphDriveItem } from '@/types/policy';

const { SHAREPOINT_SITE_ID, SHAREPOINT_DRIVE_ID, SHAREPOINT_FOLDER_ID } = env;

/** True when SharePoint IDs are not configured — uses mock data instead */
const isDemoMode = !SHAREPOINT_SITE_ID || !SHAREPOINT_DRIVE_ID || !SHAREPOINT_FOLDER_ID;

/**
 * Lists all files (not folders) inside the configured SharePoint folder.
 * Falls back to mock data when SharePoint IDs are empty.
 */
export async function listPoliciesFromSharePoint(): Promise<GraphDriveItem[]> {
  if (isDemoMode) return listPoliciesFromSharePointMock();

  const client = await getGraphClient();

  const response = await client
    .api(
      `/sites/${SHAREPOINT_SITE_ID}/drives/${SHAREPOINT_DRIVE_ID}/items/${SHAREPOINT_FOLDER_ID}/children`
    )
    .select('id,name,file,size,lastModifiedDateTime,eTag,webUrl')
    .filter('file ne null')
    .get();

  return (response.value ?? []) as GraphDriveItem[];
}

/**
 * Returns a short-lived pre-authenticated download URL for a file.
 * Never cache this URL — fetch fresh on every request.
 */
export async function getFileDownloadUrl(itemId: string): Promise<string> {
  if (isDemoMode) return getFileDownloadUrlMock(itemId);

  const client = await getGraphClient();

  const item = await client
    .api(`/sites/${SHAREPOINT_SITE_ID}/drives/${SHAREPOINT_DRIVE_ID}/items/${itemId}`)
    .select('id,name,file,@microsoft.graph.downloadUrl')
    .get();

  const downloadUrl = item['@microsoft.graph.downloadUrl'];

  if (!downloadUrl) {
    throw new Error(`No download URL returned for item ${itemId}`);
  }

  return downloadUrl as string;
}

/**
 * Returns the MIME type for a given SharePoint item.
 */
export async function getFileMimeType(itemId: string): Promise<string> {
  if (isDemoMode) return getFileMimeTypeMock(itemId);

  const client = await getGraphClient();

  const item = await client
    .api(`/sites/${SHAREPOINT_SITE_ID}/drives/${SHAREPOINT_DRIVE_ID}/items/${itemId}`)
    .select('file')
    .get();

  return (item.file?.mimeType as string) ?? 'application/octet-stream';
}
