// src/lib/useScrollDirection.ts
import { useState, useEffect, useRef, MutableRefObject } from 'react';

type ScrollDirection = 'up' | 'down' | null;

export function useScrollDirection(
  scrollContainer?: HTMLElement | null,
  threshold = 10
) {
  const [scrollDirection, setScrollDirection] = useState<ScrollDirection>(null);
  const [isVisible, setIsVisible] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    const element = scrollContainer || window;
    let ticking = false;

    const getScrollY = () => {
      if (element === window) {
        return window.scrollY;
      }
      return (element as HTMLElement).scrollTop;
    };

    const updateScrollDirection = () => {
      const scrollY = getScrollY();
      
      if (Math.abs(scrollY - lastScrollY.current) < threshold) {
        ticking = false;
        return;
      }

      const direction = scrollY > lastScrollY.current ? 'down' : 'up';
      setScrollDirection(direction);
      setIsVisible(direction === 'up' || scrollY < 5);
      lastScrollY.current = scrollY > 0 ? scrollY : 0;
      ticking = false;
    };

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(updateScrollDirection);
        ticking = true;
      }
    };

    element.addEventListener('scroll', onScroll, { passive: true });
    
    return () => {
      element.removeEventListener('scroll', onScroll);
    };
  }, [scrollContainer, threshold]);

  return { scrollDirection, isVisible };
}