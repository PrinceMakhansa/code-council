import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsapSetup';

export default function MagneticButton({ children, className = '', disabled }) {
  const ref = useRef(null);

  useGSAP((context, contextSafe) => {
    const el = ref.current;
    if (!el || disabled) return;

    const mm = gsap.matchMedia();
    mm.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3' });
      const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3' });
      const clamp = gsap.utils.clamp(-6, 6);

      const onMove = contextSafe((e) => {
        const box = el.getBoundingClientRect();
        xTo(clamp((e.clientX - (box.left + box.width / 2)) * 0.22));
        yTo(clamp((e.clientY - (box.top + box.height / 2)) * 0.22));
      });
      const reset = contextSafe(() => {
        xTo(0);
        yTo(0);
      });

      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', reset);
      return () => {
        el.removeEventListener('pointermove', onMove);
        el.removeEventListener('pointerleave', reset);
      };
    });

    return () => mm.revert();
  }, { scope: ref, dependencies: [disabled] });

  return (
    <span ref={ref} className={className}>
      {children}
    </span>
  );
}
