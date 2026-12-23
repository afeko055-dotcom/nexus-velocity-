import { useEffect, useRef } from 'react';
import type { InputState, SportId } from './types';

export const AFK_TIMEOUT_MS = 60_000;

/**
 * Drives realistic, rhythmic AI gameplay inputs for any of the 8 3D sports
 * after the player has been inactive for 60 seconds during an active match.
 */
export function driveAfkAutopilot(sport: SportId, elapsed: number, input: InputState): void {
  const waveX = Math.sin(elapsed * 1.65);
  const waveY = Math.cos(elapsed * 1.15);

  // Reset manual key flags so AI has clean steering
  input.keys = {};
  input.sprintDown = Math.sin(elapsed * 0.9) > 0.35;

  switch (sport) {
    case 'soccer': {
      input.joystickX = waveX * 0.85;
      input.joystickY = Math.sin(elapsed * 0.72) * 0.78;
      const tick = Math.floor(elapsed * 1.5);
      const frac = (elapsed * 1.5) % 1;
      if (tick % 4 === 0 && frac < 0.08) input.actionPressed = true;
      if (tick % 4 === 0 && frac >= 0.08 && frac < 0.25) input.actionDown = true;
      else if (input.actionDown && tick % 4 === 0 && frac >= 0.25 && frac < 0.32) {
        input.actionDown = false;
        input.actionReleased = true;
      }
      if (tick % 3 === 1 && frac < 0.06) input.secondaryPressed = true; // Pass
      if (tick % 5 === 2 && frac < 0.05) input.quinaryPressed = true; // Switch teammate
      break;
    }
    case 'basketball': {
      input.joystickX = Math.sin(elapsed * 1.8) * 0.8;
      input.joystickY = Math.cos(elapsed * 0.95) * 0.75;
      const beat = (elapsed * 0.65) % 1;
      if (beat < 0.08) input.actionPressed = true;
      else if (beat < 0.32) input.actionDown = true;
      else if (beat < 0.38 && input.actionDown) {
        input.actionDown = false;
        input.actionReleased = true;
      }
      if ((elapsed * 0.4) % 1 < 0.04) input.secondaryPressed = true;
      break;
    }
    case 'tennis':
    case 'badminton':
    case 'table_tennis':
    case 'squash': {
      input.joystickX = Math.sin(elapsed * 2.15) * 0.88;
      input.joystickY = Math.cos(elapsed * 1.05) * 0.35;
      const swingBeat = (elapsed * 1.15) % 1;
      if (swingBeat < 0.07) {
        input.actionPressed = true;
        input.actionDown = true;
      } else if (swingBeat >= 0.18 && input.actionDown) {
        input.actionDown = false;
        input.actionReleased = true;
      }
      if ((elapsed * 0.35) % 1 < 0.04) input.secondaryPressed = true;
      break;
    }
    case 'volleyball': {
      input.joystickX = Math.sin(elapsed * 1.7) * 0.8;
      input.joystickY = Math.cos(elapsed * 1.1) * 0.55;
      const vBeat = (elapsed * 0.9) % 1;
      if (vBeat < 0.07) input.actionPressed = true;
      else if (vBeat > 0.5 && vBeat < 0.56) input.secondaryPressed = true;
      break;
    }
    case 'golf': {
      input.joystickX = Math.sin(elapsed * 0.7) * 0.3;
      input.joystickY = 0;
      const gBeat = (elapsed * 0.25) % 1;
      if (gBeat < 0.04) {
        input.actionPressed = true;
        input.actionDown = true;
      } else if (gBeat >= 0.24 && input.actionDown) {
        input.actionDown = false;
        input.actionReleased = true;
      }
      break;
    }
    default: {
      input.joystickX = waveX * 0.6;
      input.joystickY = waveY * 0.5;
    }
  }
}

/**
 * Fires `onAfk` once the player has been inactive for `timeoutMs` (default 60s)
 * while `enabled` is true. Resets immediately on pointer/key/touch activity.
 */
export function useAfkTimer(
  enabled: boolean,
  onAfk: () => void,
  timeoutMs: number = AFK_TIMEOUT_MS,
) {
  const callbackRef = useRef(onAfk);
  callbackRef.current = onAfk;

  useEffect(() => {
    if (!enabled) return;
    let timerId = window.setTimeout(() => callbackRef.current(), timeoutMs);

    const reset = () => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => callbackRef.current(), timeoutMs);
    };

    const events: (keyof WindowEventMap)[] = ['pointerdown', 'pointermove', 'keydown', 'touchstart', 'wheel'];
    events.forEach((ev) => window.addEventListener(ev, reset, { passive: true }));

    return () => {
      window.clearTimeout(timerId);
      events.forEach((ev) => window.removeEventListener(ev, reset));
    };
  }, [enabled, timeoutMs]);
}
