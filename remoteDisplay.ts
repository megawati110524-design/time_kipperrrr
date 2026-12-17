import { useEffect, useState } from 'react';
import { onDisconnect, onValue, push, ref, remove, set } from 'firebase/database';
import { rtdb } from './firebaseClient';

/** Dipakai Remote: tanda hadir + saklar tombol Monitor. */
export function useRemoteDisplay(key: string) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const me = push(ref(rtdb, `presence/${key}`));
    // onDisconnect dijalankan server, jadi tetap bekerja saat HP mati atau sinyal hilang.
    const stopConnected = onValue(ref(rtdb, '.info/connected'), (s) => {
      if (s.val() !== true) return;
      void onDisconnect(me)
        .remove()
        .then(() => set(me, true))
        .catch(() => undefined);
    });
    const stopDisplay = onValue(ref(rtdb, `display/${key}`), (s) => setHidden(s.val() === true), () => undefined);
    return () => {
      stopConnected();
      stopDisplay();
      void remove(me).catch(() => undefined);
    };
  }, [key]);

  const toggle = () => void set(ref(rtdb, `display/${key}`), !hidden).catch(() => undefined);
  return { hidden, toggle };
}

/** Dipakai Monitor: sembunyikan tombol, pulihkan sendiri jika Remote terputus. */
export function useMonitorControls(enabled: boolean, key: string, screen: string) {
  useEffect(() => {
    if (!enabled) return;
    let hidden = false;
    let remotes = 0;
    let lost = 0;
    let resize = 0;
    const apply = (value: boolean) => {
      document.documentElement.toggleAttribute('data-hide-controls', value);
      window.clearTimeout(resize);
      // Setelah animasi selesai, hitung ulang ukuran timer.
      resize = window.setTimeout(() => window.dispatchEvent(new Event('resize')), 350);
    };
    const update = () => {
      window.clearTimeout(lost);
      apply(hidden && remotes > 0);
      if (hidden && remotes === 0) {
        // Toleransi 5 detik agar gangguan singkat tidak membuat panel berkedip.
        lost = window.setTimeout(() => {
          void set(ref(rtdb, `display/${key}`), false).catch(() => undefined);
        }, 5000);
      }
    };
    const stopDisplay = onValue(ref(rtdb, `display/${key}`), (s) => {
      hidden = s.val() === true;
      update();
    }, () => undefined);
    const stopPresence = onValue(ref(rtdb, `presence/${key}`), (s) => {
      remotes = s.size;
      update();
    }, () => undefined);
    return () => {
      stopDisplay();
      stopPresence();
      window.clearTimeout(lost);
      apply(false);
    };
  }, [enabled, key, screen]);
}
