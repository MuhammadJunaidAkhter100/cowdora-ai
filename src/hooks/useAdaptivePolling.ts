import { useEffect, useMemo, useState } from "react";

/**
 * useAdaptivePolling
 * Returns a polling interval (ms) adapted to network quality and page visibility.
 * - Uses Network Information API when available
 * - Respects Data Saver mode
 * - Slows down when the tab is hidden
 */
export function useAdaptivePolling(baseFast = 5000, baseSlow = 20000) {
  const [intervalMs, setIntervalMs] = useState<number>(baseFast);

  useEffect(() => {
    const nav = navigator as any;
    const connection = nav?.connection || nav?.mozConnection || nav?.webkitConnection;

    const compute = () => {
      let interval = baseFast;

      const hidden = typeof document !== 'undefined' && document.hidden;
      if (hidden) {
        setIntervalMs(Math.max(baseSlow * 2, baseFast));
        return;
      }

      const saveData = !!connection?.saveData;
      const effectiveType = String(connection?.effectiveType || '').toLowerCase();
      const downlink = Number(connection?.downlink || 0);

      if (saveData) interval = baseSlow * 2;
      else if (effectiveType.includes('2g') || downlink > 0 && downlink < 0.8) interval = baseSlow;
      else if (effectiveType === '3g') interval = Math.round((baseFast + baseSlow) / 2);
      else interval = baseFast;

      setIntervalMs(interval);
    };

    compute();

    const visibilityHandler = () => compute();
    document.addEventListener('visibilitychange', visibilityHandler);

    const connectionHandler = () => compute();
    if (connection && typeof connection.addEventListener === 'function') {
      connection.addEventListener('change', connectionHandler);
    }

    window.addEventListener('focus', compute);
    window.addEventListener('blur', compute);

    return () => {
      document.removeEventListener('visibilitychange', visibilityHandler);
      if (connection && typeof connection.removeEventListener === 'function') {
        connection.removeEventListener('change', connectionHandler);
      }
      window.removeEventListener('focus', compute);
      window.removeEventListener('blur', compute);
    };
  }, [baseFast, baseSlow]);

  const value = useMemo(() => ({ intervalMs }), [intervalMs]);
  return value;
}
