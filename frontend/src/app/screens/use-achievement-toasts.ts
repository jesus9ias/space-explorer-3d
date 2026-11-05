import { useCallback, useEffect, useRef, useState } from 'react';
import type { ToastView } from '../../ui/view-types';

const TOAST_MS = 5000;

/** The toasts on show, each of which goes away by itself. */
export function useAchievementToasts() {
  const [toasts, setToasts] = useState<ToastView[]>([]);
  const nextKey = useRef(0);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  const announce = useCallback((ids: readonly string[]) => {
    for (const id of ids) {
      const key = nextKey.current++;
      setToasts((current) => [...current, { key, id }]);
      const timer = setTimeout(() => {
        timers.current.delete(timer);
        setToasts((current) => current.filter((toast) => toast.key !== key));
      }, TOAST_MS);
      timers.current.add(timer);
    }
  }, []);

  return { toasts, announce };
}
