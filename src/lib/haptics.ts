/**
 * Short haptic feedback on phones.
 * - Android & most browsers: the Vibration API.
 * - iPhone (Safari has no Vibration API): iOS 18+ plays a system haptic when a native
 *   <input type="checkbox" switch> is toggled, so we toggle a hidden one. This only fires
 *   inside a tap, so on iPhone the buzz accompanies button presses, not background events.
 */
let iosSwitch: HTMLLabelElement | null = null;

function iosTick() {
  if (!iosSwitch) {
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    input.tabIndex = -1;
    label.appendChild(input);
    document.body.appendChild(label);
    iosSwitch = label;
  }
  iosSwitch.click();
}

const isIOS = typeof navigator !== 'undefined' &&
  (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

export function haptic(pattern: number | number[] = 30) {
  try {
    if (typeof navigator.vibrate === 'function' && !isIOS) {
      navigator.vibrate(pattern);
      return;
    }
    if (isIOS) {
      const pulses = Array.isArray(pattern) ? Math.ceil(pattern.length / 2) : 1;
      for (let i = 0; i < pulses; i++) setTimeout(iosTick, i * 120);
    }
  } catch {
    /* haptics are a nice-to-have */
  }
}
