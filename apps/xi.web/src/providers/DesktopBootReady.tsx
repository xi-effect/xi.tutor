import { useEffect } from 'react';

// A split point exercised during local startup, independently of API and auth.
export default function DesktopBootReady() {
  useEffect(() => {
    window.dispatchEvent(new Event('sovlium-web-ready'));
  }, []);
  return null;
}
