import React, { useEffect } from 'react';
import './live.css';

// The bar at the top of the screen while Hajeen uses the mouse and keyboard: it says so, and stops him at once.
export function ControlBar() {
  useEffect(() => {
    document.documentElement.classList.add('live-overlay-page');
  }, []);
  return (
    <div className="cbar" dir="rtl">
      <span className="cbar-dot" aria-hidden="true" />
      <span className="cbar-text">هجين عم يتحكم بجهازك</span>
      <button type="button" className="cbar-stop" onClick={() => void window.heq.abort?.()} title="أوقف هجين الآن">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 6h12v12H6z" /></svg>
        إيقاف
      </button>
    </div>
  );
}
