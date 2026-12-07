# Stage 02 Android Device Evidence Record

> This template is not evidence until a named physical device has completed every applicable check.

## Build Evidence

- Candidate:
- Candidate commit / workflow run:
- APK/AAB file name:
- SHA-256:
- APK size:
- Android target API:
- Build tool versions:
- Godot / Capacitor versions:
- CI runner:

## Device Evidence

- Device model:
- Android OS / API:
- ARM architecture:
- GPU / SoC:
- RAM:
- APK install result:
- Launch cold boot time:
- Airplane Mode launch:
- Landscape orientation lock:
- Touch joystick result:
- Jump / movement result:
- Camera / look result:
- Context pause/resume result:
- Stability soak duration:
- Thermal observation:
- Memory/RSS observation:
- Average / minimum FPS:
- Known defects:

## Acceptance

- `PASS` only if install, launch, offline startup, touch input, stability and orientation checks are confirmed on the physical device.
- `NOT TESTED` if no device evidence exists.
- `BLOCKED` if the APK is missing or the candidate cannot package.
