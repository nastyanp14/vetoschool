import { useCallback, useEffect, useRef, useState } from 'react';

/** Request only assets on screen or in the next small scroll area. */
export function useAssetVisibility(eager = false) {
  const element = useRef<HTMLElement | null>(null);
  const [visible, setVisible] = useState(eager || typeof IntersectionObserver === 'undefined');
  const ref = useCallback((node: HTMLElement | null) => { element.current = node; }, []);
  useEffect(() => {
    if (eager) { setVisible(true); return; }
    if (visible || !element.current) return;
    const node = element.current;
    // A fallback emoji uses display:contents to preserve its original layout.
    const target = node.dataset.assetFallback ? node.parentElement || node : node;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: '200px' });
    observer.observe(target);
    return () => observer.disconnect();
  }, [eager, visible]);
  return { ref, visible };
}
