import { useEffect } from 'react';

/**
 * Keep the screen on while the game is open, so phones don't sleep (and disconnect) between rounds.
 * - Uses the Screen Wake Lock API where available. It needs HTTPS or localhost.
 * - Otherwise (e.g. plain http:// on your Wi-Fi), plays a tiny silent looping video, which most
 *   phones treat as "media playing" and keep awake. It must start from a tap, so we arm it on the
 *   first touch or click.
 */
export function useKeepAwake(enabled = true) {
  useEffect(() => {
    if (!enabled) return;
    let lock: WakeLockSentinel | null = null;
    let video: HTMLVideoElement | null = null;
    let cancelled = false;
    const hasWakeLock = 'wakeLock' in navigator && window.isSecureContext;

    const requestLock = async () => {
      if (!hasWakeLock || document.visibilityState !== 'visible' || cancelled) return;
      try {
        lock = await navigator.wakeLock.request('screen');
      } catch {
        /* denied (battery saver, etc.) */
      }
    };

    const startVideo = () => {
      if (hasWakeLock || video || cancelled) return;
      video = document.createElement('video');
      video.setAttribute('playsinline', '');
      video.setAttribute('aria-hidden', 'true');
      video.muted = true;
      video.loop = true;
      video.style.cssText = 'position:fixed;left:-100px;top:-100px;width:1px;height:1px;opacity:0;pointer-events:none';
      for (const [src, type] of [['/keep-awake.webm', 'video/webm'], ['/keep-awake.mp4', 'video/mp4']]) {
        const s = document.createElement('source');
        s.src = src;
        s.type = type;
        video.appendChild(s);
      }
      document.body.appendChild(video);
      void video.play().catch(() => {});
    };

    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      void requestLock();
      if (video) void video.play().catch(() => {});
    };
    const arm = () => { startVideo(); void requestLock(); };

    void requestLock();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pointerdown', arm, { once: true });
    window.addEventListener('keydown', arm, { once: true });
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pointerdown', arm);
      window.removeEventListener('keydown', arm);
      void lock?.release().catch(() => {});
      video?.remove();
    };
  }, [enabled]);
}
