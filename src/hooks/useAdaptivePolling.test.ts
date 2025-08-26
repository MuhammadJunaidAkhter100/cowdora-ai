import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useAdaptivePolling } from '@/hooks/useAdaptivePolling';

vi.useFakeTimers();

describe('useAdaptivePolling', () => {
  beforeEach(() => {
    vi.setSystemTime(new Date('2024-01-01T00:00:00Z'));
  });

  it('returns initial interval and adapts over time', () => {
    const { result } = renderHook(() => useAdaptivePolling(5000, 20000));
    expect(result.current.intervalMs).toBeGreaterThanOrEqual(5000);
    expect(result.current.intervalMs).toBeLessThanOrEqual(20000);

    act(() => {
      vi.advanceTimersByTime(60_000);
    });

    expect(result.current.intervalMs).toBeLessThanOrEqual(20000);
  });
});
