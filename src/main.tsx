import { createRoot } from 'react-dom/client';
import { installDevBridgeIfNeeded } from './devBridge';
import { App } from './App';
import { LiveOverlay } from './live/LiveOverlay';
import './styles.css';

installDevBridgeIfNeeded();

// The floating live-voice window loads this same page with #live-overlay=<voice>.
const live = location.hash.match(/^#live-overlay(?:=(.+))?$/);
createRoot(document.getElementById('root')!).render(live ? <LiveOverlay voice={decodeURIComponent(live[1] || 'Charon')} /> : <App />);
