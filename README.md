# Workbench

A virtual electronics workbench for Android. Place parts on a breadboard, wire them, switch the power on and see what happens, before you touch real hardware. Works offline; the app has no internet permission.

<p><img src="docs-images/bench.png" width="240"> <img src="docs-images/part.png" width="240"> <img src="docs-images/tools.png" width="240"></p>

## What it does

- Breadboard with a circuit simulator: LEDs light, meters read, and burn warnings appear before something would fry.
- About 1,700 parts (counting value and size variants), with a picture and pin rows for each.
- Parts I Own and Parts I Want lists.
- Ready-made starter circuits, saved projects, and backup to a file.
- "Build it for real": step-by-step wiring of the circuit on the bench.
- Calculators, pin maps and a signal graph.

## Install

Download the latest APK from [Releases](../../releases) and open it on your phone (Android 8 or newer). Allow "install unknown apps" if asked. A newer version installs over an older one and keeps your work.

## Please check before you wire

The part pictures are drawn by hand in code. They and the pin orders are **not** all verified against datasheets, and many parts are simulated in a simplified way. Always compare with the printing on your real part.

## Build from source

Needs Node.js, a JDK and the Android SDK (no Gradle).

```
cd app
node build.js
node src/test.js
powershell -File android/build.ps1 -VersionCode 3 -VersionName 2.1 -Private <folder with your own workbench.jks and password.txt>
```

The source here is version 2.1.
