import { useEffect, type RefObject } from 'react';
import { t } from '@/shared/lib/i18n';

export function useLandingPageMotion(rootRef: RefObject<HTMLElement | null>): void {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }

    document.documentElement.dataset.landingHome = 'true';
    const previousTitle = document.title;
    document.title = t('landing.meta.title');
    const description = document.querySelector('meta[name="description"]');
    const previousDescription = description?.getAttribute('content');
    description?.setAttribute('content', t('landing.meta.description'));

    const stops = root.querySelectorAll<HTMLElement>('[data-stop]');
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-active', 'true');
          }
        }
      },
      { threshold: 0.32 }
    );
    stops.forEach((stop) => {
      observer.observe(stop);
    });

    const track = root.querySelector<HTMLElement>('[data-course-track]');
    const railFill = root.querySelector<HTMLElement>('[data-rail-fill]');
    const header = root.querySelector<HTMLElement>('[data-site-header]');

    const updateRail = (): void => {
      if (!track || !railFill) {
        return;
      }
      const rect = track.getBoundingClientRect();
      const total = rect.height;
      const progressed = Math.max(0, Math.min(window.innerHeight * 0.75 - rect.top, total));
      const percent = total > 0 ? (progressed / total) * 100 : 0;
      railFill.style.height = `${percent}%`;
    };

    const updateHeader = (): void => {
      if (!header) {
        return;
      }
      header.toggleAttribute('data-scrolled', window.scrollY > 40);
    };

    window.addEventListener('scroll', updateRail, { passive: true });
    window.addEventListener('resize', updateRail);
    window.addEventListener('scroll', updateHeader, { passive: true });
    updateRail();
    updateHeader();

    const cursor = mountCursor(root);

    return () => {
      delete document.documentElement.dataset.landingHome;
      document.title = previousTitle;
      if (previousDescription != null) {
        description?.setAttribute('content', previousDescription);
      }
      observer.disconnect();
      window.removeEventListener('scroll', updateRail);
      window.removeEventListener('resize', updateRail);
      window.removeEventListener('scroll', updateHeader);
      cursor.destroy();
    };
  }, [rootRef]);
}

function mountCursor(root: HTMLElement): { destroy: () => void } {
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!finePointer || reduceMotion) {
    return { destroy: () => undefined };
  }

  const dot = document.createElement('div');
  dot.className = 'landing-cursor-dot';
  document.body.appendChild(dot);
  document.body.classList.add('landing-cursor-active');

  let mouseX = 0;
  let mouseY = 0;
  let currentX = 0;
  let currentY = 0;
  let hasStarted = false;
  let frameId = 0;

  const onMove = (event: MouseEvent): void => {
    mouseX = event.clientX;
    mouseY = event.clientY;
    if (!hasStarted) {
      currentX = mouseX;
      currentY = mouseY;
      hasStarted = true;
      dot.classList.add('is-active');
    }
  };

  const tick = (): void => {
    currentX += (mouseX - currentX) * 0.22;
    currentY += (mouseY - currentY) * 0.22;
    dot.style.transform = `translate(${currentX}px, ${currentY}px) translate(-50%, -50%)`;
    frameId = window.requestAnimationFrame(tick);
  };

  const interactive = root.querySelectorAll('a, button');
  const onEnter = (): void => {
    dot.classList.add('is-hovering');
  };
  const onLeave = (): void => {
    dot.classList.remove('is-hovering');
  };

  window.addEventListener('mousemove', onMove);
  interactive.forEach((element) => {
    element.addEventListener('mouseenter', onEnter);
    element.addEventListener('mouseleave', onLeave);
  });
  frameId = window.requestAnimationFrame(tick);

  return {
    destroy: () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('mousemove', onMove);
      interactive.forEach((element) => {
        element.removeEventListener('mouseenter', onEnter);
        element.removeEventListener('mouseleave', onLeave);
      });
      dot.remove();
      document.body.classList.remove('landing-cursor-active');
    }
  };
}
