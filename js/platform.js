/** What kind of device and browser the app runs in. */

/** Set for a tab in which the person chose to go on without installing. */
const IN_BROWSER = 'iontologger.browser';

/** Whether the app was opened from the Home Screen. */
export function isStandalone() {
  return (
    matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true
  );
}

/** An iPad says it is a Mac, but no Mac has a touch screen. */
export function isIOS() {
  const touchMac =
    navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return touchMac || /iPad|iPhone|iPod/.test(navigator.userAgent);
}

export const isAndroid = () => /Android/i.test(navigator.userAgent);

/** A phone or a tablet. */
export const isMobile = () => isIOS() || isAndroid();

export function staysInBrowser() {
  try {
    return sessionStorage.getItem(IN_BROWSER) === '1';
  } catch {
    return false;
  }
}

export function stayInBrowser() {
  try {
    sessionStorage.setItem(IN_BROWSER, '1');
  } catch {
    // Storage is blocked, so the next start asks again.
  }
}
