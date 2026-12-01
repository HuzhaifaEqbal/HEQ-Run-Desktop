import { createRoot } from 'react-dom/client';
import { installDevBridgeIfNeeded } from './devBridge';
import { App } from './App';
import { LiveOverlay } from './live/LiveOverlay';
import { ControlBar } from './live/ControlBar';
import './styles.css';

installDevBridgeIfNeeded();

// The floating live-voice window loads this same page with #live-overlay=<voice>.
const live = location.hash.match(/^#live-overlay(?:=(.+))?$/);
// The stop bar shown while Hajeen controls the mouse and keyboard loads it with #control-bar.
const controlBar = location.hash === '#control-bar';
createRoot(document.getElementById('root')!).render(
  live ? <LiveOverlay voice={decodeURIComponent(live[1] || 'Charon')} /> : controlBar ? <ControlBar /> : <App />
);
