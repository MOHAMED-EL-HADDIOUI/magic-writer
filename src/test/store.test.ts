import { describe, it, expect, beforeEach } from 'vitest';
import localforage from 'localforage';
import { getDocuments, saveDocument, getDocument, deleteDocument, DocumentSchema } from '../services/store';

const VALID_UUID = '550e8400-e29b-41d4-a716-446655440000';
const VALID_UUID_2 = '550e8400-e29b-41d4-a716-446655440001';
const rawStore = localforage.createInstance({
  name: 'magic-writer-db',
  storeName: 'documents',
});

function versionUuid(index: number): string {
  return `00000000-0000-4000-8000-${index.toString(16).padStart(12, '0')}`;
}

describe('Store Service', () => {
  beforeEach(async () => {
    localStorage.clear();
    await rawStore.clear();
  });

  describe('DocumentSchema', () => {
    it('validates correct document', () => {
      const doc = {
        id: VALID_UUID,
        title: 'Test Document',
        content: 'Test content',
        updatedAt: Date.now(),
        createdAt: Date.now(),
      };
      expect(DocumentSchema.safeParse(doc).success).toBe(true);
    });

    it('rejects document without id', () => {
      const doc = {
        title: 'Test Document',
        content: 'Test content',
        updatedAt: Date.now(),
        createdAt: Date.now(),
      };
      expect(DocumentSchema.safeParse(doc).success).toBe(false);
    });

    it('rejects document without title', () => {
      const doc = {
        id: VALID_UUID,
        content: 'Test content',
        updatedAt: Date.now(),
        createdAt: Date.now(),
      };
      expect(DocumentSchema.safeParse(doc).success).toBe(false);
    });
  });

  describe('saveDocument', () => {
    it('creates a new document', async () => {
      const doc = await saveDocument({ content: 'Hello World' });
      
      expect(doc.id).toBeDefined();
      expect(doc.title).toBe('Hello World');
      expect(doc.content).toBe('Hello World');
      expect(doc.createdAt).toBeDefined();
      expect(doc.updatedAt).toBeDefined();
    });

    it('extracts title from first line', async () => {
      const doc = await saveDocument({ content: 'My Title\n\nSome content here' });
      expect(doc.title).toBe('My Title');
    });

    it('truncates long titles', async () => {
      const longTitle = 'A'.repeat(100);
      const doc = await saveDocument({ content: longTitle });
      expect(doc.title.length).toBeLessThanOrEqual(43);
    });

    it('rejects invalid explicit document id', async () => {
      await expect(saveDocument({ id: '../not-uuid', content: 'Invalid id test' })).rejects.toThrow('Invalid document id');
    });

    it('sanitizes control characters in content', async () => {
      const doc = await saveDocument({ content: 'Hello\u0000\u0008World' });
      expect(doc.content).toBe('HelloWorld');
    });
  });

  describe('getDocument', () => {
    it('retrieves saved document', async () => {
      const saved = await saveDocument({ content: 'Test content' });
      const retrieved = await getDocument(saved.id);
      
      expect(retrieved).toBeDefined();
      expect(retrieved?.content).toBe('Test content');
    });

    it('returns null for non-existent document', async () => {
      const doc = await getDocument('00000000-0000-4000-8000-000000000000');
      expect(doc).toBeNull();
    });

    it('returns null for invalid id format', async () => {
      const doc = await getDocument('../../../etc/passwd');
      expect(doc).toBeNull();
    });

    it('sanitizes and migrates legacy stored document payloads', async () => {
      const now = Date.now();
      await rawStore.setItem(VALID_UUID, {
        id: VALID_UUID,
        title: '  Legacy\u0000 Title  ',
        content: 'Bad\u0008Content',
        updatedAt: now,
        createdAt: now,
        versions: [
          {
            id: VALID_UUID_2,
            content: 'Old\u0000Version',
            timestamp: now,
            label: '  v1\u0000 ',
          },
        ],
      });

      const doc = await getDocument(VALID_UUID);
      expect(doc?.title).toBe('Legacy Title');
      expect(doc?.content).toBe('BadContent');
      expect(doc?.versions?.[0]?.content).toBe('OldVersion');
      expect(doc?.versions?.[0]?.label).toBe('v1');

      const persisted = await rawStore.getItem(VALID_UUID);
      expect(JSON.stringify(persisted)).toContain('BadContent');
      expect(JSON.stringify(persisted)).not.toContain('\\u0000');
    });
  });

  describe('deleteDocument', () => {
    it('removes document', async () => {
      const saved = await saveDocument({ content: 'To delete' });
      await deleteDocument(saved.id);
      
      const doc = await getDocument(saved.id);
      expect(doc).toBeNull();
    });

    it('ignores invalid delete id without throwing', async () => {
      await expect(deleteDocument('not-a-uuid')).resolves.toBeUndefined();
    });
  });

  describe('getDocuments', () => {
    it('truncates oversized legacy version history to max versions', async () => {
      const now = Date.now();
      await rawStore.setItem(VALID_UUID, {
        id: VALID_UUID,
        title: 'Legacy doc',
        content: 'content',
        updatedAt: now,
        createdAt: now,
        versions: Array.from({ length: 15 }, (_, index) => ({
          id: versionUuid(index + 1),
          content: `v${index}`,
          timestamp: now - index,
        })),
      });

      const docs = await getDocuments();
      expect(docs).toHaveLength(1);
      expect(docs[0]?.versions?.length).toBe(10);
    });
  });
});
