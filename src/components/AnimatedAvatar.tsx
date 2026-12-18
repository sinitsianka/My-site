import { useEffect, useRef } from 'react';
import './AnimatedAvatar.css';

const directions = ['left', 'right', 'up', 'down', 'upper-left', 'upper-right'] as const;
type Gaze = typeof directions[number] | 'center';

export default function AnimatedAvatar({ intensity = 1 }: { intensity?: number }) {
  const portrait = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const face = portrait.current!;
    const frame = face.parentElement!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const mobile = matchMedia('(hover: none), (pointer: coarse)');
    const strength = Math.max(0, Math.min(2, intensity));
    const controls = document.querySelectorAll<HTMLElement>(
      '.header .signature, .navigation .about-link, .navigation .telegram, .navigation .button'
    );
    let hovered: HTMLElement | null = null;
    let focused: HTMLElement | null = null;
    let blinkAt = 0;
    let ready = false;
    let visible = false;
    let disposed = false;
    let animation = 0;
    let previous = 0;
    let lastMove = -Infinity;
    let pointerX = 0, pointerY = 0;
    let x = 0, y = 0;
    let gaze: Gaze = 'center';

    function look(direction: Gaze) {
      if (gaze === direction) return;
      gaze = direction;
      face.dataset.gaze = direction;
    }

    function draw(now: number) {
      const elapsed = Math.min(50, now - previous);
      previous = now;
      const idle = mobile.matches;
      const control = idle ? null : hovered ?? focused;
      const tracking = !idle && (!!control || now - lastMove < 1750);
      let targetX = 0, targetY = 0;
      let direction: Gaze = 'center';
      if (tracking) {
        const rect = frame.getBoundingClientRect();
        const button = control?.getBoundingClientRect();
        const dx = (button ? button.left + button.width / 2 : pointerX) - rect.left - rect.width * .43;
        const dy = (button ? button.top + button.height / 2 : pointerY) - rect.top - rect.height * .37;
        const radius = Math.hypot(dx, dy);
        if (radius > rect.width * (gaze === 'center' ? .31 : .22)) {
          // Hysteresis keeps the gaze steady near diagonal boundaries.
          const sideways = gaze === 'left' || gaze === 'right';
          const diagonal = gaze === 'upper-left' || gaze === 'upper-right';
          const upperCorner = dy < -Math.abs(dx) * (diagonal ? .22 : .32)
            && Math.abs(dx) > -dy * (diagonal ? .35 : .5);
          if (control || upperCorner) {
            direction = dx < 0 ? 'upper-left' : 'upper-right';
          } else if (Math.abs(dx) > Math.abs(dy) * (sideways ? .84 : 1.16)) {
            direction = dx < 0 ? 'left' : 'right';
          } else {
            direction = dy < 0 ? 'up' : 'down';
          }
          const scale = strength / Math.max(radius, rect.width * 1.6);
          targetX = dx * scale;
          targetY = dy * scale;
        }
      } else if (idle) {
        targetX = Math.sin(now / 2100) * .16 * strength;
        targetY = Math.sin(now / 1450) * .25 * strength;
      }
      look(direction);
      // Blink only at rest, so the lids always meet the same neutral eye position.
      if (tracking) blinkAt = now + 2300;
      const blinking = now >= blinkAt && now < blinkAt + 115;
      face.toggleAttribute('data-blink', blinking);
      if (now >= blinkAt + 115) blinkAt = now + 3500 + Math.random() * 2500;
      const easing = 1 - Math.exp(-elapsed / (tracking ? 155 : 330));
      x += (targetX - x) * easing;
      y += (targetY - y) * easing;
      const angle = Math.max(-3, Math.min(3, x * 3));
      face.style.transform = `translate3d(${x * 1.45}%, ${y * .95}%, 0) rotate(${angle}deg)`;
      animation = requestAnimationFrame(draw);
    }

    function reset() {
      lastMove = -Infinity;
    }

    function update() {
      cancelAnimationFrame(animation);
      if (ready && visible && !document.hidden && !reduced.matches && strength > 0) {
        previous = performance.now();
        blinkAt = previous + 2800;
        animation = requestAnimationFrame(draw);
      } else {
        reset();
        x = y = 0;
        look('center');
        face.removeAttribute('data-blink');
        face.style.transform = '';
      }
    }

    function track(event: PointerEvent) {
      if (event.pointerType === 'touch' || !visible) return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      lastMove = performance.now();
    }

    const events = new AbortController();
    const options = { signal: events.signal };
    controls.forEach(control => {
      control.addEventListener('pointerenter', () => { hovered = control; }, options);
      control.addEventListener('pointerleave', () => { hovered = null; }, options);
      control.addEventListener('focus', () => {
        if (control.matches(':focus-visible')) focused = control;
      }, options);
      control.addEventListener('blur', () => { focused = null; }, options);
    });

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    observer.observe(frame);
    window.addEventListener('pointermove', track, { passive: true });
    window.addEventListener('blur', reset);
    document.documentElement.addEventListener('pointerleave', reset);
    document.addEventListener('visibilitychange', update);
    reduced.addEventListener('change', update);
    Promise.all(Array.from(face.querySelectorAll('img'), image => image.decode()))
      .then(() => {
        if (disposed) return;
        ready = true;
        update();
      })
      .catch(() => look('center'));

    return () => {
      disposed = true;
      events.abort();
      cancelAnimationFrame(animation);
      observer.disconnect();
      window.removeEventListener('pointermove', track);
      window.removeEventListener('blur', reset);
      document.documentElement.removeEventListener('pointerleave', reset);
      document.removeEventListener('visibilitychange', update);
      reduced.removeEventListener('change', update);
    };
  }, [intensity]);

  return (
    <div className="avatar" data-avatar="">
      <div className="portrait" ref={portrait} data-gaze="center">
        <img src="/assets/gaze/center.webp" width="1270" height="1674" alt="Портрет Ани" fetchPriority="high" />
        {directions.map(direction => (
          <img key={direction} className={`eye-crop ${direction}`} src={`/assets/gaze/${direction}.webp`}
               width="680" height="300" alt="" loading="eager" />
        ))}
        <img className="eye-crop closed" src="/assets/gaze/closed.webp"
             width="680" height="300" alt="" loading="eager" />
      </div>
    </div>
  );
}
