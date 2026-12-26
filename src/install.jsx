// "Install app": uses the browser's own prompt when it offers one, otherwise shows how to do it by hand.
import { useState, useSyncExternalStore } from 'react';
import { Icon, Sheet } from './ui.jsx';

let prompt = null, installed = false;
const subs = new Set(), emit = () => subs.forEach(f => f());
addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; emit(); });
addEventListener('appinstalled', () => { installed = true; prompt = null; emit(); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function InstallButton({ className = 'btn full' }) {
  const hidden = useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => installed || standalone());
  const [help, setHelp] = useState(false);
  if (hidden) return null;
  const install = async () => {
    if (!prompt) return setHelp(true);
    const p = prompt; prompt = null;
    p.prompt(); await p.userChoice;
  };
  return (
    <>
      <button className={className} onClick={install}><Icon n="download" /> Install app</button>
      {help && (
        <Sheet title="Install RepForge" onClose={() => setHelp(false)}>
          {() => (
            <>
              <p><b>Android (Chrome):</b> open the ⋮ menu, then tap <b>Install app</b> or <b>Add to Home screen</b>.</p>
              <p><b>iPhone / iPad (Safari):</b> tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>
              <p><b>Computer (Chrome or Edge):</b> click the install icon at the right of the address bar.</p>
            </>
          )}
        </Sheet>
      )}
    </>
  );
}
