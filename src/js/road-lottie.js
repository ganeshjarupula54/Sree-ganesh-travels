import lottie from 'lottie-web/build/player/lottie_light';
import redCarData from './red-car-lottie.json';

let carAnim = null;

window.__sgtRoadLottie = {
  play(host) {
    if (!host) return;
    if (!carAnim) {
      carAnim = lottie.loadAnimation({
        container: host,
        renderer: 'svg',
        loop: true,
        autoplay: true,
        animationData: redCarData,
        rendererSettings: { preserveAspectRatio: 'xMidYMid meet' }
      });
      carAnim.setSpeed(1.25);
    } else {
      try { carAnim.goToAndPlay(0, true); } catch (_) {}
    }
  },
  pause() {
    if (carAnim) {
      try { carAnim.pause(); } catch (_) {}
    }
  }
};
