import { useRef } from 'react';
import { gsap, useGSAP } from '../lib/gsapSetup';

export default function MagneticButton({ children, className = '', disabled, type = 'button', ...props }) {
  const ref = useRef(null);

  useGSAP((context, contextSafe) => {
    const btn = ref.current;
    if (!btn || disabled) return;

    const mm = gsap.matchMedia();
    mm.add('(pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      const xTo = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3' });
      const yTo = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3' });
      const clamp = gsap.utils.clamp(-6, 6);

      const onMove = contextSafe((e) => {
        const box = btn.getBoundingClientRect();
        xTo(clamp((e.clientX - (box.left + box.width / 2)) * 0.22));
        yTo(clamp((e.clientY - (box.top + box.height / 2)) * 0.22));
      });
      const reset = contextSafe(() => {
        xTo(0);
        yTo(0);
      });

      btn.addEventListener('pointermove', onMove);
      btn.addEventListener('pointerleave', reset);
      return () => {
        btn.removeEventListener('pointermove', onMove);
        btn.removeEventListener('pointerleave', reset);
      };
    });

    return () => mm.revert();
  }, { scope: ref, dependencies: [disabled] });

  return (
    <button ref={ref} type={type} className={className} disabled={disabled} {...props}>
      <span className="btn-inner">{children}</span>
    </button>
  );
}
