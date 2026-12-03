import { Vector3 } from '../vendor/three.module.js';

export const callAt = 3;
export const callEndsAt = callAt + 5;

export function createMaryaCall(camera, clip) {
  const bubble = document.createElement('div');
  bubble.className = 'marya-call';
  bubble.setAttribute('role', 'status');
  bubble.setAttribute('aria-label', 'Марья');
  bubble.textContent = 'Роботы идут к кристаллу! Помогите мне их сдержать!';
  bubble.hidden = true;
  const anchor = new Vector3();
  let speaking = false, needsPlayback = true;

  function pause() {
    if (!speaking) return;
    needsPlayback = true;
    clip.pause();
    bubble.hidden = true;
  }

  function update(pilot, age) {
    if (age < callAt || age >= callEndsAt) return;
    if (!speaking) {
      speaking = true;
      document.body.append(bubble);
    }
    if (needsPlayback && clip.readyState >= 1) {
      const offset = age - callAt;
      needsPlayback = false;
      if (offset < clip.duration) {
        clip.currentTime = offset;
        clip.play().catch(() => {});
      }
    }
    camera.updateMatrixWorld();
    pilot.localToWorld(anchor.set(0, 1.98, 0)).project(camera);
    bubble.hidden = Math.abs(anchor.x) > 1 || Math.abs(anchor.y) > 1 || Math.abs(anchor.z) > 1;
    if (bubble.hidden) return;
    bubble.style.setProperty('--anchor-x', ((anchor.x + 1) * 50) + 'vw');
    const top = (1 - anchor.y) * innerHeight / 2;
    bubble.classList.toggle('below', top < bubble.offsetHeight + 12);
    bubble.style.top = top + 'px';
  }

  function stop() {
    if (!speaking) return;
    speaking = false;
    clip.pause();
    bubble.remove();
  }
  return {update, pause, stop};
}
