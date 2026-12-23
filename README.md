# Kodee

A standalone local Govee light studio for your neighbor, previously named Soffit Flow. No Home Assistant, MQTT broker or hub is required. The cyan Kodee vector wordmark uses rounded lettering, angled e crossbars and a dotted K inspired by the supplied branding reference. Kodee is an independent app and is not affiliated with Govee.

**Project status:** Automatic reversal and seamless joining of original Govee premade effects on H6176 are not implemented. Current releases provide supporting UI, basic controls and an optional DIY pairing workaround. That workaround does not satisfy the requested one-light experience. [The primary requirement and physical acceptance test](PRODUCT_REQUIREMENTS.md) govern further work.

## Android

[Download the latest Android release](https://github.com/droptopgokart/kodee/releases/latest). Kodee checks for stable GitHub releases once a day when opened. Use **Connections > Keep Kodee up to date** to check manually, download and open Android's update installer. Settings and photos are preserved by an in-place update.

Install **Kodee-Android.apk** from the distribution ZIP (or **artifacts/Kodee-Android.apk** in this workspace) on an Android 8.0+ phone with a current Android System WebView/Chrome. This is a development-signed APK for direct installation, not a Google Play listing. Kodee runs on the phone: no Node.js, PC, Home Assistant or hub is required. See [ANDROID.md](ANDROID.md) for installation, permissions, backups and build instructions.

## Run on a computer

Install **Node.js 22 or newer**, then double-click **Start Soffit Flow.cmd** on Windows. Open **http://127.0.0.1:3210**. On Windows, macOS or Linux you can also run `npm start` from this folder. There are no npm dependencies to install.

For the desktop version, the computer must stay on while it streams a custom effect and the server binds to localhost only. The Android APK instead runs its own native discovery, storage and playback on the phone. Closing the desktop browser does not stop playback; use **Stop playback** before closing the launcher. A graceful server shutdown releases DreamView streaming mode. If the process is force-closed, use Govee Home to select a color or scene again.

## Saved lights and control selection

In Light studio, choose a saved individual light or a group using the selector at the top. Power, solid color and brightness controls send to that selection. Saved lights survive restarts and are excluded from new-device results; known LAN addresses refresh on opening. Moving patterns remain explicitly marked as previews until compatible streaming is verified.

Connections combines LAN, account inventory (own API key), and optional Android Bluetooth discovery. New lighting model families are shown. Account/Bluetooth-only discoveries can be saved for photo layouts with direct local controls disabled until connected. This broadens coverage; it does not guarantee every model or identify hidden/non-advertising/offline devices.

## What is built

- Persistent reverse setting per physical light, inherited by every Studio effect and group.
- Groups with ordered strips, different segment counts and continuous, center-out, edges-in or repeated layouts.
- 16 patterns, 8 palette presets, custom colors, speed, brightness, size and effect direction.
- Named custom presets.
- **My spaces:** up to 12 photos for outside, inside and other locations. Draw light paths through up to 40 corners, drag placement points, select lights on the photo and reverse their direction there. A device's direction is shared across photos and groups.
- Animated photo preview using the same mapped segment colors sent to hardware.
- Local LAN discovery, connection checks, on/off and solid group colors.
- First-launch guided setup with Govee Home shortcuts, illustrated LAN Control steps, missing-setting help, discovery and friendly naming. Progress is saved when switching apps.
- GitHub release updates with optional daily checks, verified downloads and Android-confirmed installation.
- Guided pairing of two Govee DIY versions per light. Group playback selects the forward or reversed version from that light's persistent direction setting. Edit pairings in Kodee; edit the actual DIY design in Govee Home.
- Optional Govee Platform API device linking and import/playback of available scene and DIY references.
- Export/restore of the complete setup, including photos. API keys are excluded.

## Your center-fed soffit

1. Follow the first-launch guide, enable LAN Control using its Govee Home instructions, and choose the two discovered strips. No IP address entry is needed.
2. Use **Blink this light** to identify each side. Choose **My two strips start in the middle** and **Swap left and right** if needed. This names and groups the strips, with the left reversed and the right forward for a continuous left-to-right canvas.
3. Power and solid color are ready for basic-LAN lights. Custom motion additionally needs model-specific, physically verified streaming and the correct addressable segment count under advanced device settings. Segments are controllable zones, not necessarily individual LEDs.
4. In **My spaces**, upload a photo. For each light, draw from the controller connection toward the far end, adding points at corners. Choose **Save path**. Use **Reverse flow** beside the photo to change the permanent device setting.
5. Choose continuous or center-out flow in **Light studio**. Photo paths describe physical wiring order; group member order describes the combined effect canvas. Check both with a slow comet pattern.

## Physical Govee support: important limits

The shipped setup uses two **preview lights**, and no network scan or physical lighting change happens automatically.

**Basic LAN:** Govee's public local commands support power, brightness and whole-strip color. Those controls are implemented. They cannot create an independently moving or reversed segment effect.

**Experimental DreamView V1:** Real custom patterns need addressable segment streaming. This app implements the community-used `razer`/DreamView V1 LAN frame format, with one final orientation mapping applied to all patterns. Enable only after confirming the particular model supports this stream protocol. Being present in LAN discovery is insufficient. The integration preflights group reachability and rejects a mixed group with unsupported basic-LAN lights before changing the lights. Status replies demonstrate reachability, not support for a given stream format. UDP delivery and visible output are not acknowledged.

**No outdoor Govee model has been physically verified with this app yet.** Some outdoor models do not expose compatible streaming, and newer devices can use a different protocol. Model numbers and a physical test at your neighbor's home are needed before claiming the original reversal problem is solved on their lights. No controller replacement or Bluetooth protocol work has been performed.

**Govee DIY/scene import:** In **My library > Set up a DIY effect**, follow the guide to save clockwise and counterclockwise versions in Govee Home for each light, connect your own API key, import the saved versions and assign Forward/Reversed versions. H6176's DIY direction controls were confirmed by the user; actual cloud visibility/playback has not yet been tested with those strips. Kodee saves the pairings and selects each light's version at play time using its persistent direction. Re-importing preserves a pairing when its source device and control value are unchanged, including renamed DIYs. Deleted or relinked versions require a new selection before the group can play. Original native scenes remain blocked on reversed lights; they are not automatically converted. Edit colors, timing and motion in Govee Home. Native effects may start at different times and are not one continuous group canvas. Internet and a Govee API key are required for this feature. Keys remain in session memory; reconnect after restarting the app. LAN power/color does not need a key. Advanced scene import is also available in Connections. Scene imports do not overwrite light directions.

No cloud credentials were used during development and no real lights were controlled in testing.

## Data and backups

Settings live in `data/config.json`, with the previous successful configuration in `data/config.backup.json`. Photos live in `data/photos/`. Browser photo import resizes to a 1600-pixel maximum edge and re-encodes JPEG to omit embedded location metadata. Photos remain on the app computer and in any full exports you create; no photo hosting service is involved. Removing a photo removes its configuration reference; old image files are retained on disk so existing backups remain recoverable.

Use **My library → Export setup** to move the app's complete configuration and photos to another computer. Restore there after copying this source folder and installing Node.js. For a full manual backup, copy `data/` while the app is stopped. Do not copy another person's API key.

Optional environment variables: `PORT` (default `3210`), `FLOW_DATA_DIR` (alternate settings folder), `GOVEE_API_KEY` (optional cloud API key). No automatic lighting resume occurs on startup.

## Validation

Run `npm test`. Tests cover persistent reversal across every pattern, group ordering, layout mapping, invalid imports, photo backup/restore, stream preflight/stop, packet framing, cloud rate limiting and localhost request protections. Hardware behavior still requires the model-specific physical test described above.

See [REFERENCES.md](REFERENCES.md) for API and protocol sources.
