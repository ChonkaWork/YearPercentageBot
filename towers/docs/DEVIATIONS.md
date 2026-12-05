# Deviations from PLAN.md

- WS2 (3D board): light intensities are the plan's numbers times pi (three.js r155+ lights are physical, the plan's values were written for the legacy scale); one-finger inertia speed is capped at 0.08 rad/frame; measured in headless Chromium with SwiftShader (no phone at hand): full board 20 draw calls and 3,770 triangles (shadow pass included), JS frame cost 0.5 ms (2.9 ms at 4x CPU throttle), 22-25 fps while orbiting at 4x throttle (software rasteriser bound), 0 frames when idle; Board3D chunk 137 kB gzip.
