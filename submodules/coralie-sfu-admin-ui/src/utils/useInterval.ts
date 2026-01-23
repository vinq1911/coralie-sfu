// Purpose: React hook for polling/interval operations.
// If you are an AI agent: Always cleanup intervals on unmount. Use refs to avoid stale closures.

import { useEffect, useRef } from 'react';

/**
 * Hook to run a callback at a fixed interval.
 * 
 * @param callback - Function to call on each interval
 * @param delay - Interval delay in milliseconds (null to disable)
 */
export function useInterval(callback: () => void, delay: number | null) {
  const savedCallback = useRef<() => void>();

  // Remember the latest callback
  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  // Set up the interval
  useEffect(() => {
    function tick() {
      savedCallback.current?.();
    }

    if (delay !== null) {
      const id = setInterval(tick, delay);
      return () => clearInterval(id);
    }
  }, [delay]);
}
