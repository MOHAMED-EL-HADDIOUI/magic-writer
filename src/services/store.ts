import localforage from 'localforage';
import { v4 as uuidv4 } from 'uuid';
import { z } from 'zod';
import { sanitizeRequiredUserText, sanitizeRouteId, sanitizeSearchTerm, sanitizeUserText } from '../lib/security';

export const DocumentVersionSchema = z.object({
  id: z.string().uuid(),
  content: z.string(),
  timestamp: z.number().int().positive(),
  label: z.string().optional(),
});

export const DocumentSchema = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(200),
  content: z.string(),
  updatedAt: z.number().int().positive(),
  createdAt: z.number().int().positive(),
  versions: z.array(DocumentVersionSchema).optional(),
});

export type Document = z.infer<typeof DocumentSchema>;
export type DocumentVersion = z.infer<typeof DocumentVersionSchema>;

const store = localforage.createInstance({
  name: 'magic-writer-db',
  storeName: 'documents',
});

const MAX_VERSIONS = 10;
const MAX_STORED_CONTENT_LENGTH = 200_000;
const MAX_TITLE_LENGTH = 200;
const MAX_VERSION_LABEL_LENGTH = 120;

function sanitizeDocumentVersion(version: DocumentVersion): DocumentVersion {
  const safeLabel = version.label ? sanitizeRequiredUserText(version.label, MAX_VERSION_LABEL_LENGTH) : '';

  return {
    id: version.id,
    content: sanitizeUserText(version.content, MAX_STORED_CONTENT_LENGTH),
    timestamp: version.timestamp,
    label: safeLabel || undefined,
  };
}

function sanitizeDocumentModel(doc: Document): Document {
  const safeTitle = sanitizeRequiredUserText(doc.title, MAX_TITLE_LENGTH) || 'Untitled Document';
  const safeVersions = (doc.versions ?? []).map(sanitizeDocumentVersion).slice(0, MAX_VERSIONS);

  return {
    ...doc,
    title: safeTitle,
    content: sanitizeUserText(doc.content, MAX_STORED_CONTENT_LENGTH),
    versions: safeVersions,
  };
}

export async function getDocuments(): Promise<Document[]> {
  const docs: Document[] = [];
  await store.iterate((value: unknown) => {
    const parsed = DocumentSchema.safeParse(value);
    if (parsed.success) {
      docs.push(sanitizeDocumentModel(parsed.data));
    }
  });
  return docs.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function getDocument(id: string): Promise<Document | null> {
  const safeId = sanitizeRouteId(id);
  if (!safeId) return null;

  const raw = await store.getItem<unknown>(safeId);
  if (!raw) return null;
  
  const parsed = DocumentSchema.safeParse(raw);
  if (!parsed.success) {
    console.error('Invalid document in store:', parsed.error);
    return null;
  }

  const safeDoc = sanitizeDocumentModel(parsed.data);
  if (JSON.stringify(safeDoc) !== JSON.stringify(parsed.data)) {
    await store.setItem(safeId, safeDoc);
  }

  return safeDoc;
}

export async function saveDocument(doc: Partial<Document> & { content: string }): Promise<Document> {
  const now = Date.now();
  const id = doc.id ? sanitizeRouteId(doc.id) : uuidv4();
  if (!id) {
    throw new Error('Invalid document id');
  }

  const safeContent = sanitizeUserText(doc.content, MAX_STORED_CONTENT_LENGTH);
  
  let title = doc.title ? sanitizeRequiredUserText(doc.title, MAX_TITLE_LENGTH) : '';
  if (!title) {
    const firstLine = safeContent.replace(/<[^>]*>/g, '').split('\n')[0].trim();
    title = firstLine ? (firstLine.length > 40 ? `${firstLine.substring(0, 40)}...` : firstLine) : 'Untitled Document';
  }

  const existing = doc.id ? await getDocument(id) : null;
  
  let versions: DocumentVersion[] = (existing?.versions ?? []).slice(0, MAX_VERSIONS);
  
  if (existing && existing.content !== safeContent) {
    versions.unshift({
      id: uuidv4(),
      content: existing.content,
      timestamp: existing.updatedAt,
    });
    
    if (versions.length > MAX_VERSIONS) {
      versions = versions.slice(0, MAX_VERSIONS);
    }
  }

  const newDoc: Document = {
    id,
    title,
    content: safeContent,
    updatedAt: now,
    createdAt: existing?.createdAt || now,
    versions,
  };

  const parsed = DocumentSchema.safeParse(newDoc);
  if (!parsed.success) {
    throw new Error('Invalid document data: ' + parsed.error.message);
  }

  await store.setItem(id, parsed.data);
  return parsed.data;
}

export async function getDocumentVersion(id: string, versionId: string): Promise<string | null> {
  const safeVersionId = sanitizeRouteId(versionId);
  if (!safeVersionId) return null;

  const doc = await getDocument(id);
  if (!doc) return null;
  
  const version = doc.versions?.find(v => v.id === safeVersionId);
  return version?.content || null;
}

export async function restoreVersion(id: string, versionId: string): Promise<Document | null> {
  const versionContent = await getDocumentVersion(id, versionId);
  if (!versionContent) return null;
  
  return saveDocument({ id, content: versionContent });
}

export async function deleteDocument(id: string): Promise<void> {
  const safeId = sanitizeRouteId(id);
  if (!safeId) return;

  await store.removeItem(safeId);
}

export async function searchDocuments(query: string): Promise<Document[]> {
  const safeQuery = sanitizeSearchTerm(query);
  if (!safeQuery) {
    return [];
  }

  const docs = await getDocuments();
  const lowerQuery = safeQuery.toLowerCase();
  
  return docs.filter(doc => 
    doc.title.toLowerCase().includes(lowerQuery) ||
    doc.content.toLowerCase().includes(lowerQuery)
  );
}
