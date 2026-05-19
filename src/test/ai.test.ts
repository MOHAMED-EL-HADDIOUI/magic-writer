import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

global.fetch = vi.fn();

describe('AI Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('generateDraft', () => {
    it('should call API with correct payload', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ text: 'Generated draft content' })
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponse);

      const { generateDraft } = await import('../services/ai');
      const result = await generateDraft('Write about AI');

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ai/generate-draft',
        expect.objectContaining({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            prompt: 'Write about AI',
            files: []
          })
        })
      );
      expect(result).toBe('Generated draft content');
    });

    it('should handle API errors', async () => {
      const mockResponse = {
        ok: false,
        json: vi.fn().mockResolvedValue({ error: 'API error' })
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponse);

      const { generateDraft } = await import('../services/ai');
      
      await expect(generateDraft('test')).rejects.toThrow('API error');
    });
  });

  describe('rewriteText', () => {
    it('should call rewrite API', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ text: 'Rewritten text' })
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponse);

      const { rewriteText } = await import('../services/ai');
      const result = await rewriteText('original', 'make it better', 'context', 'Professional');

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ai/rewrite',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            text: 'original',
            instruction: 'make it better',
            context: 'context',
            tone: 'Professional'
          })
        })
      );
      expect(result).toBe('Rewritten text');
    });
  });

  describe('continueWriting', () => {
    it('should call continue API', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ text: ' continued content' })
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponse);

      const { continueWriting } = await import('../services/ai');
      const result = await continueWriting('existing content', 'Professional');

      expect(global.fetch).toHaveBeenCalledWith(
        '/api/ai/continue',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            context: 'existing content',
            tone: 'Professional'
          })
        })
      );
      expect(result).toBe('continued content');
    });

    it('should return empty string for empty response', async () => {
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ text: '' })
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponse);

      const { continueWriting } = await import('../services/ai');
      const result = await continueWriting('content');

      expect(result).toBe('');
    });
  });

  describe('getSuggestions', () => {
    it('should return empty array for short text', async () => {
      const { getSuggestions } = await import('../services/ai');
      const result = await getSuggestions('short');

      expect(global.fetch).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });

    it('should return suggestions for valid text', async () => {
      const mockSuggestions = [
        { id: '1', originalText: 'bad', suggestedText: 'good', reason: 'better word' }
      ];
      const mockResponse = {
        ok: true,
        json: vi.fn().mockResolvedValue({ suggestions: mockSuggestions })
      };
      (global.fetch as ReturnType<typeof vi.fn>).mockResolvedValue(mockResponse);

      const { getSuggestions } = await import('../services/ai');
      const result = await getSuggestions('This is a significantly longer text that definitely exceeds fifty characters and needs suggestions.');

      expect(result).toEqual(mockSuggestions);
    });
  });

  describe('checkGrammar', () => {
    it('should return empty array for very short text', async () => {
      const { checkGrammar } = await import('../services/ai');
      const result = await checkGrammar('short');

      expect(global.fetch).not.toHaveBeenCalled();
      expect(result).toEqual([]);
    });
  });
});
