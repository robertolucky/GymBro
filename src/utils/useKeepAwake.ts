import { useEffect } from 'react';

/**
 * Keeps the screen on while `active` is true, so the phone doesn't dim and lock
 * mid-workout (a locked screen suspends the page and freezes the timer).
 *
 * Two mechanisms run together, because each one fails somewhere:
 *  1. Screen Wake Lock API (Chrome/Edge/Samsung Internet, Safari 16.4+, Firefox 126+).
 *     The browser drops the lock whenever the page is hidden, so it is requested
 *     again each time the page becomes visible.
 *  2. A muted, looping, inline video: while media is playing the browser treats the
 *     page like a stream and keeps the display awake. This covers browsers without
 *     the API and home-screen web apps on older iOS, where the lock is granted but
 *     does not hold.
 */
export function useKeepAwake(active: boolean) {
  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let sentinel: WakeLockSentinel | null = null;
    const video = createKeepAwakeVideo();
    document.body.appendChild(video);

    const requestWakeLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (!('wakeLock' in navigator)) return;
      if (sentinel && !sentinel.released) return;
      try {
        const lock = await navigator.wakeLock.request('screen');
        if (cancelled) {
          void lock.release();
        } else {
          sentinel = lock;
        }
      } catch {
        // Refused (battery saver, permissions policy): the video still runs.
      }
    };

    const playVideo = () => {
      video.play().catch(() => {
        // Autoplay refused: the wake lock is the only mechanism left.
      });
    };

    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      void requestWakeLock();
      playVideo();
    };

    void requestWakeLock();
    playVideo();
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (sentinel && !sentinel.released) void sentinel.release().catch(() => undefined);
      video.pause();
      video.remove();
    };
  }, [active]);
}

function createKeepAwakeVideo(): HTMLVideoElement {
  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;
  // Attributes as well as properties: iOS reads `playsinline`/`muted` from markup.
  video.setAttribute('muted', '');
  video.setAttribute('playsinline', '');
  video.setAttribute('aria-hidden', 'true');
  video.setAttribute('tabindex', '-1');
  Object.assign(video.style, {
    position: 'fixed',
    left: '0',
    bottom: '0',
    width: '1px',
    height: '1px',
    opacity: '0.01',
    pointerEvents: 'none',
  });
  for (const [src, type] of [
    ['/keep-awake.webm', 'video/webm'],
    ['/keep-awake.mp4', 'video/mp4'],
  ]) {
    const source = document.createElement('source');
    source.src = src;
    source.type = type;
    video.appendChild(source);
  }
  return video;
}
