# Fast PID Line Follower (ESP32 + Delta-Wing Chassis)

Hey! This is my workspace for building a fast, lightweight PID line-following robot. I started by looking at [0xShyamRavi/PID-Line-Follower-Robot](https://github.com/0xShyamRavi/PID-Line-Follower-Robot) and the Technowright's Instructables guide, and then tweaked the hardware plan, pinout, and chassis design so it's cleaner, lighter, and easier to tune.

Still a work in progress — right now the repo has the **browser PID simulator**, the **3D-printable F1 delta-wing chassis** (with an offline 3D viewer), and the **BOM / wiring manifest**. ESP32 firmware is next!

## What's inside

- `simulator/index.html` — Offline browser simulator (500 Hz loop) to mess around with `Kp`, `Ki`, `Kd`, corner slowdown, TB6612FNG active short-braking vs. coasting, sensor look-ahead distance, and even an optional EDF suction fan toggle.
- `chassis/` — Lightweight F1 delta-wing 3D-printable chassis (~13.4 g PLA total, prints flat at `z = 0` with supports off):
  - `chassis/stl/chassis_main_plate.stl`
  - `chassis/stl/f1_rear_wing.stl`
  - `chassis/stl/sensor_shroud_bar.stl` (print in matte black to block room light)
  - `chassis/stl/front_ptfe_skid.stl`
  - `chassis/viewer.html` — Double-click to orbit/zoom the assembled chassis in your browser (also has an exploded view).
  - `chassis/generate_chassis.mjs` & `chassis/chassis.scad` — Parametric scripts if you want to tweak dimensions.
  - `chassis/PRINT_NOTES.txt` — Print settings and assembly order.
- `parts_manifest.json` — Full BOM with rough prices, drop-in part alternatives, power rules, and a conflict-free 30-pin ESP32 pinout.

## Things I changed from the reference build

- **Moved IR sensors to ADC1 (`GPIO 36, 39, 34, 35, 32, 33`)** — avoids ADC2 Wi-Fi conflicts and `GPIO 12` boot-strap issues.
- **3.3 V logic everywhere** — `TB6612FNG VCC` and the IR array run at `3.3 V` so nothing fries the ESP32 pins, and `STBY` gets its own GPIO (`GPIO 21`).
- **Mini360 / MP1584EN 5 V buck** instead of an `LM7805` so it doesn't waste battery as heat, plus a `470 µF` cap across `VM` for motor spikes.
- **Active short-braking** (`IN1 = IN2 = HIGH`) + error-based corner slowdown instead of coasting into turns.
- **Lighter 2S LiPo (450–850 mAh)** + delta-wing chassis with a matte-black IR shroud.

## Quick start

1. **Test PID tuning in your browser:** open `simulator/index.html`.
2. **Inspect the 3D chassis:** open `chassis/viewer.html` or drop the `.stl` files from `chassis/stl/` into OrcaSlicer / PrusaSlicer / Cura.
3. **Regenerate STLs (optional):**
   ```bash
   node chassis/generate_chassis.mjs
   node chassis/build_viewer.mjs
   ```

## Next up (TODO)
- [ ] Write the ESP32 firmware (`ledc` 20 kHz PWM + active braking)
- [ ] Add a phone Wi-Fi web UI for live PID tuning (no re-flashing between runs)
- [ ] Print, wire up, and test on an actual tape track
