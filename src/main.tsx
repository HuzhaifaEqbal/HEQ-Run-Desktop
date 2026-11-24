import { createRoot } from 'react-dom/client';
import { installDevBridgeIfNeeded } from './devBridge';
import { App } from './App';
import './styles.css';

installDevBridgeIfNeeded();

createRoot(document.getElementById('root')!).render(<App />);
