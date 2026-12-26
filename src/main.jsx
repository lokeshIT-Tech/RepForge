import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './install.jsx';
import { boot } from './store.js';
import '@fontsource/inter/latin-400.css';
import '@fontsource/inter/latin-500.css';
import '@fontsource/inter/latin-600.css';
import '@fontsource/inter/latin-700.css';
import './styles.css';

if (history.state?.rfSheet) history.replaceState(null, '');   // reloaded with a sheet open
boot();
createRoot(document.getElementById('root')).render(<App />);
if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
