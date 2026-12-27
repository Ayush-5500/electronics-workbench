# Workbench

A virtual electronics workbench for Android. Place parts on a breadboard, wire them, switch the power on and see what happens, before you touch real hardware. Works offline; the app has no internet permission.

<p><img src="docs-images/bench.png" width="240"> <img src="docs-images/part.png" width="240"> <img src="docs-images/tools.png" width="240"></p>

## What it does

- Breadboard with a circuit simulator: LEDs light, meters read, and burn warnings appear before something would fry.
- About 1,700 parts (counting value and size variants), with a picture and pin rows for each.
- Parts I Own and Parts I Want lists.
- Tap a hole to light up everything joined to it; wire colours are picked from what each wire connects, or choose your own.
- Up to six breadboards on one bench, joined with wires.
- Share a circuit as a picture with its parts and connections list, or the list as text.
- Program an ESP32 on the bench with simple blocks: Set pin, Wait, Repeat, If pin, If sensor, Motor and Servo.
- Pretend sensor readings you can change while the program runs: HC-SR04, DHT22, BMP280, MPU-6050, DS18B20 and NEO-6M GPS.
- Copy for AI: your goal, parts, every pin-to-pin connection, power and block program as exact text to paste into an AI chat, plus a picture.
- Five guided lessons that check each step as you build.
- Turn parts half way round on the board.
- A warning when a circuit does not settle in the simulation, so its readings may be wrong.
- Meter for voltage, current and resistance, and a short card on every part with the usual mistake.
- Ready-made starter circuits and saved projects with folders, dates and search.
- Backup to a file, plus an automatic copy in Download/Workbench (Android 10 or newer). Keep your own file backup too: the test for the automatic one does not pass every time.
- Only what you press Save on is kept: each open starts with a fresh bench, unless you choose something else in Tools.
- When a pin order is corrected in an update, saved projects that use that part say so and show which holes to check. Wires are never moved for you.
- "Build it for real": step-by-step wiring of the circuit on the bench.
- Calculators, pin maps and a signal graph.

## Install

Download the latest APK from [Releases](../../releases) and open it on your phone (Android 8 or newer). Allow "install unknown apps" if asked. A newer version installs over an older one and keeps your work.

## Please check before you wire

The part pictures are drawn by hand in code. Where a pin order was checked, the part page names the source. The rest are **not** all verified against datasheets, and many parts are simulated in a simplified way. Always compare with the printing on your real part.

## Build from source

Needs Node.js, a JDK and the Android SDK (no Gradle).

```
cd app
node build.js
node src/test.js
powershell -File android/build.ps1 -VersionCode 11 -VersionName 2.9 -Private <folder with your own workbench.jks and password.txt>
```

The source here is version 2.9.
