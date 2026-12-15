import { useEffect, useState } from 'react';

export interface MobileViewportInfo {
  isMobile: boolean;
  isPortrait: boolean;
  width: number;
  height: number;
}

function readViewport(): MobileViewportInfo {
  if (typeof window === 'undefined') {
    return { isMobile: false, isPortrait: false, width: 1440, height: 900 };
  }
  const width = window.innerWidth;
  const height = window.innerHeight;
  return {
    isMobile: width < 768 || (width <= 1100 && height > width),
    isPortrait: height > width,
    width,
    height,
  };
}

export function useMobileViewport(): MobileViewportInfo {
  const [info, setInfo] = useState<MobileViewportInfo>(readViewport);

  useEffect(() => {
    const onResize = () => {
      setInfo((prev) => {
        const next = readViewport();
        if (
          prev.isMobile === next.isMobile &&
          prev.isPortrait === next.isPortrait &&
          Math.abs(prev.width - next.width) < 16 &&
          Math.abs(prev.height - next.height) < 16
        ) {
          return prev;
        }
        return next;
      });
    };
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return info;
}
