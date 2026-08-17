import { gsap, useGSAP } from '../lib/gsapSetup';

export function useSpotlight(containerRef, deps = []) {
  useGSAP((context, contextSafe) => {
    const root = containerRef.current;
    if (!root) return;

    const onMove = contextSafe((e) => {
      root.querySelectorAll('[data-spotlight]').forEach((card) => {
        const box = card.getBoundingClientRect();
        const x = gsap.utils.clamp(0, 100, gsap.utils.normalize(box.left, box.right, e.clientX) * 100);
        const y = gsap.utils.clamp(0, 100, gsap.utils.normalize(box.top, box.bottom, e.clientY) * 100);
        card.style.setProperty('--mx', `${x}%`);
        card.style.setProperty('--my', `${y}%`);
      });
    });

    root.addEventListener('pointermove', onMove);
    return () => root.removeEventListener('pointermove', onMove);
  }, { scope: containerRef, dependencies: deps });
}
