Kodee 0.2.4 adds DIY effects that follow each light's saved direction.

- My library walks you through saving clockwise/counterclockwise versions in Govee Home, connecting your own API key, importing DIYs and choosing both versions for each light.
- Play on group chooses each light's version using its persistent Forward/Reversed setting. Pairings survive exports, restarts and re-imports when the source/control identity is unchanged. Missing or mismatched versions block playback before any group commands are sent.
- Fixed desktop web-module routing so all shipped app screens load.

H6176's DIY direction control was confirmed by the user. Actual API visibility and playback still need testing on those strips. Edit designs in Govee Home, then import again. This feature selects saved versions; it does not extract animation data or reverse built-in scenes. Internet and your own API key are required. The key stays only for the app session. Native effects may start at different times; seamless group timing is not guaranteed.

Also includes the previous release's GitHub updater:

- Checks for a new stable version once a day when the Android app opens, with an optional automatic-check switch.
- Connections includes Check for updates, Download update and Install update, with plain Android installation instructions.
- Refreshed cyan Kodee lettering and a rounded white/cyan Android icon with the requested dotted-stroke style.
- Downloaded updates must match GitHub's SHA-256 digest, Kodee's package, a higher Android version code and the installed signing certificate.
- Includes the beginner Govee LAN Control guide, saved device directions, groups, photo spaces and the Android startup packaging fix.

Install Kodee-Android.apk over your existing Kodee installation. Saved settings and photos remain in place. Android requires you to confirm installation; Kodee does not install updates silently.

This is a development-signed direct-install release, not a Play Store listing. Physical Android installation and Govee hardware behavior still need on-device testing. Custom moving effects depend on the exact Govee model; basic-LAN devices support power and solid color.
