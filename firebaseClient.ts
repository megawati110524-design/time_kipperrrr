import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getDatabase, onValue, ref } from 'firebase/database';
import firebaseConfig from '../../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const rtdb = getDatabase(app);

export let isRtdbConnected = false;
onValue(ref(rtdb, '.info/connected'), (s) => {
  isRtdbConnected = s.val() === true;
});

void isSupported()
  .then((ok) => ok && getAnalytics(app))
  .catch(() => undefined);
