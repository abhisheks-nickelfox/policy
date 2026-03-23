import { z } from 'zod';

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const policyFileSchema = z.object({
  id: z.string().regex(uuidPattern, 'Invalid UUID'),
  sharepointItemId: z.string().min(1),
  name: z.string().min(1),
  fileType: z.enum(['pdf', 'docx', 'pptx', 'other']),
  version: z.string(),
  acknowledged: z.boolean(),
  acknowledgedAt: z.string().nullable(),
});

export type PolicyFile = z.infer<typeof policyFileSchema>;
