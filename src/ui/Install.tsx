import React, { useEffect, useState } from 'react';

type PromptEvent = Event & { prompt: () => Promise<void> };

// The browser may fire this before React mounts, so listen as soon as the bundle loads.
let deferred: PromptEvent | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferred = e as PromptEvent;
});

const installed = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function InstallButton() {
  const [help, setHelp] = useState(false);
  const [done, setDone] = useState(installed);

  useEffect(() => {
    const onInstalled = () => setDone(true);
    window.addEventListener('appinstalled', onInstalled);
    return () => window.removeEventListener('appinstalled', onInstalled);
  }, []);

  // Only the deployed site has a manifest; a single-file preview cannot be installed.
  if (done || !document.querySelector('link[rel="manifest"]')) return null;

  const install = async () => {
    if (!deferred) return setHelp(!help);
    const event = deferred;
    deferred = null; // a prompt can only be used once
    await event.prompt();
  };
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  return (
    <div className="install">
      <button onClick={install}>ติดตั้งเกม</button>
      {help && (
        <p role="status">
          {ios
            ? 'เปิดใน Safari กดปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”'
            : 'กดเมนู ⋮ ของเบราว์เซอร์ แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มลงในหน้าจอหลัก”'}
        </p>
      )}
    </div>
  );
}
