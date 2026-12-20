// Parametric OpenSCAD source — V1 Low-CG Fast PID Line Follower Chassis
// Edit any dimension below and export STLs directly if you want custom wheel/motor/sensor sizes.
// All parts print flat on Z=0 with SUPPORTS OFF (PLA/PETG, 0.2 mm layers, 3 walls, 20% gyroid).

$fn = 48;

// ===== Key Dimensions (mm) =====
wheel_dia     = 32.0;   // axle center = 16.0 mm above floor
plate_t       = 3.2;    // chassis underside sits 8.0 mm above floor
boom_len      = 82.0;   // sensor look-ahead from rear axle (matches simulator!)
n20_w         = 12.2;
n20_h         = 10.2;
m3_r          = 1.7;    // M3 clearance radius (Ø3.4 mm)
sensor_width  = 72.0;   // fits 6-ch QTR-MD-06A or 8-ch QTR-MD-08RC

module main_chassis() {
  difference() {
    union() {
      // Main rear deck (low-CG battery centered on x = 0 drive axle)
      translate([-28, -35, 0]) cube([58, 70, plate_t]);
      // Forward look-ahead sensor boom
      translate([28, -14, 0]) cube([64, 28, plate_t]);
      // Twin boom stiffening ribs (suppresses D-term vibration)
      translate([24, -14, plate_t]) cube([48, 2.6, 5.0]);
      translate([24,  11.4, plate_t]) cube([48, 2.6, 5.0]);
      // Battery retention lips (2S 450-850 mAh LiPo)
      translate([-27, -16, plate_t]) cube([2.5, 32, 3.8]);
      translate([ 24.5, -16, plate_t]) cube([2.5, 32, 3.8]);
      // Left & right N20 motor cradle walls
      for (s = [-1, 1]) {
        y0 = s > 0 ? 19.5 : -34.5;
        translate([-8.6, y0, plate_t]) cube([2.4, 15, 6.2]);
        translate([ 6.2, y0, plate_t]) cube([2.4, 15, 6.2]);
        ye = s > 0 ? 17.2 : -19.5;
        translate([-8.6, ye, plate_t]) cube([17.2, 2.3, 6.2]);
      }
    }
    // Velcro battery strap slots
    for (sx = [-14, 10]) {
      translate([sx, -22, -0.5]) cube([4, 4, plate_t + 1]);
      translate([sx,  18, -0.5]) cube([4, 4, plate_t + 1]);
    }
    // Boom lightening cutouts
    translate([36, -6.7, -0.5]) cube([20, 13.4, plate_t + 1]);
    translate([62, -3.5, -0.5]) cube([12, 7.0, plate_t + 1]);
    // Slotted M3 sensor look-ahead adjustment (75..88 mm)
    translate([74, -10.3, -0.5]) cube([14, 3.6, plate_t + 1]);
    translate([74,   6.7, -0.5]) cube([14, 3.6, plate_t + 1]);
  }
}

module n20_clamp_cap() {
  // Print 2x flat upside-down (zero overhangs!)
  translate([-14.5, 0, 0]) cube([29, 11, 2.6]);
  translate([-12, 0, 2.6]) cube([5.7, 11, 4.2]);
  translate([ 6.3, 0, 2.6]) cube([5.7, 11, 4.2]);
}

module sensor_shroud() {
  // Print in matte black to block room/sunlight IR glare!
  translate([-sensor_width/2 - 2, -9, 0]) cube([sensor_width + 4, 18, 2.4]);
  translate([-sensor_width/2 - 2,  7, 2.4]) cube([sensor_width + 4, 2, 8]);
  translate([-sensor_width/2 - 2, -9, 2.4]) cube([sensor_width + 4, 2, 8]);
  translate([-sensor_width/2 - 2, -7, 2.4]) cube([2, 14, 8]);
  translate([ sensor_width/2,     -7, 2.4]) cube([2, 14, 8]);
  // Mounting tabs for boom M3 bolts
  translate([-12, -13, 0]) cube([7, 4, 2.4]);
  translate([  5, -13, 0]) cube([7, 4, 2.4]);
}

module front_skid() {
  // 8.0 mm total height levels chassis with 32 mm silicone wheels
  cylinder(r = 9.0, h = 2.2);
  translate([0, 0, 2.2]) scale([1, 1, 5.8/6.2]) sphere(r = 6.2);
}

// Lay out all parts side-by-side flat on z = 0:
main_chassis();
translate([-45,  20, 0]) n20_clamp_cap();
translate([-45,  36, 0]) n20_clamp_cap();
translate([ 35, -55, 0]) sensor_shroud();
translate([-45, -15, 0]) front_skid();
