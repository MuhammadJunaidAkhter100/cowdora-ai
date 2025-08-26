import { describe, it, expect } from 'vitest';
import { clamp, sentimentToColor, sentimentEmoji } from '@/pages/ext/sentiment-utils';

describe('sentiment-utils', () => {
  it('clamp bounds', () => {
    expect(clamp( 2)).toBe(1);
    expect(clamp(-2)).toBe(-1);
    expect(clamp( 0.2)).toBeCloseTo(0.2);
  });

  it('sentimentToColor thresholds', () => {
    expect(sentimentToColor(0.3)).toBe('text-success');
    expect(sentimentToColor(-0.3)).toBe('text-destructive');
    expect(sentimentToColor(0.0)).toBe('text-foreground');
  });

  it('sentimentEmoji mapping', () => {
    expect(sentimentEmoji(null)).toBe('–');
    expect(sentimentEmoji( 0.6)).toBe('😊');
    expect(sentimentEmoji( 0.2)).toBe('🙂');
    expect(sentimentEmoji(-0.6)).toBe('😡');
    expect(sentimentEmoji(-0.2)).toBe('🙁');
    expect(sentimentEmoji( 0.0)).toBe('😐');
  });
});
