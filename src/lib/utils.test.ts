import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('cn utility', () => {
  it('merges class names and ignores falsy', () => {
    const result = cn('a', false && 'x', undefined, 'b', 0 && 'y', null, 'c');
    expect(result).toContain('a');
    expect(result).toContain('b');
    expect(result).toContain('c');
    expect(result).not.toContain('x');
    expect(result).not.toContain('y');
  });
});
