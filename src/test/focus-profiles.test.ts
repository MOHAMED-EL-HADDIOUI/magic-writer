import { describe, expect, it } from 'vitest';
import {
  buildFocusedPrompt,
  getFocusProfile,
  focusProfiles,
} from '../data/focusProfiles';

describe('focus profiles', () => {
  it('returns fallback general profile for unknown id', () => {
    const profile = getFocusProfile('unknown-id');
    expect(profile.id).toBe('general');
  });

  it('returns configured profile for known id', () => {
    const profile = getFocusProfile('seo');
    expect(profile.name).toBe('SEO Content');
  });

  it('builds focused prompt when user prompt exists', () => {
    const profile = getFocusProfile('career');
    const result = buildFocusedPrompt(profile, 'Write a cover letter for a PM role.');
    expect(result).toContain(profile.promptInstruction);
    expect(result).toContain('USER INPUT:');
  });

  it('uses fallback prompt when user prompt is empty', () => {
    const profile = getFocusProfile('academic');
    const result = buildFocusedPrompt(profile, '   ');
    expect(result).toBe(profile.emptyPromptFallback);
  });

  it('keeps profile ids unique', () => {
    const ids = focusProfiles.map((profile) => profile.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
