import { useEffect } from 'react';

/**
 * Toggles document body scroll lock cleanly without leaking styles across unmounts.
 */
export function useScrollLock(locked: boolean): void {
  useEffect(() => {
    document.body.classList.toggle('scroll-locked', locked);
    return () => {
      document.body.classList.remove('scroll-locked');
    };
  }, [locked]);
}
