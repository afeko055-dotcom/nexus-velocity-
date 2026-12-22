import * as THREE from 'three';
import { InputState } from './types';

export interface ThirdPersonCameraRig {
  yaw: number;
  pitch: number;
  distance: number;
  update: (
    dt: number,
    targetPos: THREE.Vector3,
    input: InputState,
    camera: THREE.PerspectiveCamera,
    vehicleHeading?: number | null,
    vehicleSpeed?: number,
  ) => void;
  snap: (targetPos: THREE.Vector3, camera: THREE.PerspectiveCamera) => void;
  reset: () => void;
}

const _desiredPos = new THREE.Vector3();
const _desiredLook = new THREE.Vector3();
const _smoothedLook = new THREE.Vector3(0, 1.55, 8);

export function createThirdPersonCameraRig(): ThirdPersonCameraRig {
  let yaw = 0; // Looking toward -Z
  let pitch = 0.22;
  let distance = 7.4;

  function computeDesired(targetPos: THREE.Vector3, effectiveDistance: number, lookHeight: number) {
    const horizDist = Math.cos(pitch) * effectiveDistance;
    const vertDist = Math.sin(pitch) * effectiveDistance;
    _desiredPos.set(
      targetPos.x + Math.sin(yaw) * horizDist,
      Math.max(0.85, targetPos.y + lookHeight + vertDist),
      targetPos.z + Math.cos(yaw) * horizDist,
    );
    _desiredLook.set(targetPos.x, targetPos.y + lookHeight, targetPos.z);
  }

  return {
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    get distance() {
      return distance;
    },
    snap(targetPos: THREE.Vector3, camera: THREE.PerspectiveCamera) {
      computeDesired(targetPos, distance, 1.55);
      camera.position.copy(_desiredPos);
      _smoothedLook.copy(_desiredLook);
      camera.lookAt(_smoothedLook);
    },
    update(
      dt: number,
      targetPos: THREE.Vector3,
      input: InputState,
      camera: THREE.PerspectiveCamera,
      vehicleHeading: number | null = null,
      vehicleSpeed = 0,
    ) {
      const clampedDt = Math.min(dt, 0.05);

      const userLooking = input.lookDeltaX !== 0 || input.lookDeltaY !== 0;
      if (userLooking) {
        yaw -= input.lookDeltaX * 0.0055;
        pitch = THREE.MathUtils.clamp(pitch + input.lookDeltaY * 0.0045, 0.05, 1.15);
        input.lookDeltaX = 0;
        input.lookDeltaY = 0;
      }

      if (input.keys['KeyQ']) yaw += 1.9 * clampedDt;
      if (input.keys['KeyE']) yaw -= 1.9 * clampedDt;

      // Subtle GTA V-style auto-align chase camera when driving forward
      if (vehicleHeading !== null && !userLooking && !input.keys['KeyQ'] && !input.keys['KeyE'] && Math.abs(vehicleSpeed) > 2.2) {
        const targetYaw = vehicleHeading + Math.PI;
        let diff = targetYaw - yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        yaw += diff * Math.min(1, clampedDt * 2.4);
      }

      if (input.zoomDelta !== 0) {
        distance = THREE.MathUtils.clamp(distance + input.zoomDelta * 0.005, 4.0, 14.0);
        input.zoomDelta = 0;
      }

      const isDriving = vehicleHeading !== null;
      const effectiveDist = isDriving ? Math.max(distance, 8.6) : distance;
      const lookHeight = isDriving ? 1.35 : 1.55;

      computeDesired(targetPos, effectiveDist, lookHeight);

      camera.position.x = THREE.MathUtils.damp(camera.position.x, _desiredPos.x, isDriving ? 10 : 12, clampedDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _desiredPos.y, isDriving ? 10 : 12, clampedDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _desiredPos.z, isDriving ? 10 : 12, clampedDt);

      _smoothedLook.x = THREE.MathUtils.damp(_smoothedLook.x, _desiredLook.x, 16, clampedDt);
      _smoothedLook.y = THREE.MathUtils.damp(_smoothedLook.y, _desiredLook.y, 16, clampedDt);
      _smoothedLook.z = THREE.MathUtils.damp(_smoothedLook.z, _desiredLook.z, 16, clampedDt);

      camera.lookAt(_smoothedLook);
    },
    reset() {
      yaw = 0;
      pitch = 0.22;
      distance = 7.4;
      _smoothedLook.set(0, 1.55, 8);
    },
  };
}
