# Kodee's primary requirement

User clarification, 2026-12-22: place two physical Govee H6176 strips on a photo, reverse one light's saved orientation, and link them into one logical light. Applying a premade effect once must produce uninterrupted flow across both strips, so the boundary between controllers is not visible. The person must not create, duplicate or pair clockwise/counterclockwise DIY versions in Govee Home.

## Required experience

1. A neighbor uses an Android app without Home Assistant, a PC server, a hub, or technical configuration.
2. Discovery aims to show all reachable Govee lights across available LAN, account and Android Bluetooth sources, including new model families. Saved lights persist, reconnect without repeated setup, and are not listed as new again. Guided steps explain LAN Control and permissions where needed. Discovery/control capabilities must be distinguished.
3. Multiple named photos cover indoor and outdoor spaces. Place each strip along its actual path, mark its orientation, and link the paths in the desired continuous order.
4. Studio must clearly select any saved individual light or group, remember that selection, and send supported controls only to that target. The linked paths become a single named virtual light. Every applicable effect is selected and customized once for that virtual light.
5. Each light's orientation is persistent and applied automatically. Choosing another effect, restarting, changing photos or editing a group must not require direction setup again.
6. Existing premade Govee effects are within the requested scope. A Kodee recreation must be labeled as a recreation; it must not be described as an imported original.
7. Native Android updates come from the existing GitHub release channel while preserving user data.

## Physical acceptance test

Use two real H6176 controllers with strips wired in opposite directions. Link them on a photo and save the necessary reversal for one device. Play a moving highlight or color band across the virtual run. Verify that it passes across the controller boundary with the expected position, direction, width and speed, without an extra restart, duplicate animation or visible phase jump. Repeat with multiple premade effects, after restart, and after reordering/reversing the virtual path. Verify that independent timing drift does not reintroduce a visible seam over time. Software preview, successful UDP writes and cloud command acceptance do not establish this result.

## Control needed

One logical animation must determine colors along the full run using a common timeline. Output is then divided among the physical strips, with saved per-device orientation applied to each portion. A native-device alternative is acceptable only if it demonstrably supplies equivalent direction, position/phase and timing control across controllers for the requested effects.

For original Govee premade effects, Kodee additionally needs usable effect definitions/frame data or a supported native transformation mechanism. An opaque scene ID is insufficient to compute a reversed, cropped or offset portion of that animation. Manually paired native DIY scenes do not establish a shared timeline or a continuous canvas.

## Current implementation and unresolved gap

As of v0.2.4, Kodee has saved orientation, groups, photo paths, a renderer for its own premade patterns, basic LAN controls, Android packaging/updating, and an optional native DIY pairing feature. These are supporting components. Automatic reversal and seamless stitching of original Govee premade effects on H6176 are not implemented or physically verified.

Govee's documented LAN API lists H6176 and exposes power, brightness, status and whole-device color/temperature. Its documented scene API returns names and control IDs, not an animation recipe or frame sequence. No universal direction/phase/cropping control for native scenes has been established. Compatible real-time segment streaming on H6176 has also not been verified. LAN discovery, cloud segment-color capability and a DIY direction setting must not be treated as proof of the required control.

The next engineering work must establish a supported, physically verified way to control the required animation data on H6176. Until that is established, do not ship additional UI or a DIY workaround as fulfillment of the primary request. Do not claim universal impossibility beyond the verified limits of the documented interfaces, or claim success from simulations alone.

## Evidence

- Govee LAN API: https://app-h5.govee.com/user-manual/wlan-guide
- Govee native and DIY scene query/control: https://developer.govee.com/reference/get-light-scene
- User confirmed H6176 provides clockwise/counterclockwise controls in DIY only. The user explicitly rejected manually saving both directions as the required workflow.
