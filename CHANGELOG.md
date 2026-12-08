# Changelog

All released changes to RTCEngine, newest first.

## v1.8.0

relay hosts (relay: true) stamp every forwarded object with the sender's connection id as `_src` and drop any `_src` a member sent itself, so receivers can tell who a relayed message really came from; engine.min.js rebuilt

## v1.7.1

app data can no longer be swallowed as a heartbeat or control frame: messages that merely look like internal frames are delivered to onMessage; engine.min.js rebuilt

## v1.7.0

iceServers option on every engine and Peer (tried before the built-in servers); Connection and Peer emit 'queue-full' when a message is dropped because the 100-message send queue is full; TypeScript types

## v1.6.2

packaging only: minified engine.min.js and npm metadata; no code changes

## v1.6.1

strings now arrive as strings ("123" no longer turns into a number); typed arrays and DataViews are sent as binary and arrive as ArrayBuffer. Works with older receivers. Note: `send(JSON.stringify(x))` now arrives as a string, so pass x itself to get an object.

## v1.6.0

signalingUrl option for CloudflareWSEngine and Peer, so you can use your own signaling server. The built-in CF_WS_URL is now the default only on the author's own origins (and localhost); elsewhere signalingUrl is required. wsUrl is still ignored.

## v1.5.0

Peer / Connection simple API; engines gain sendTo(), hasOpenChannel(), openPeerIds(), closePeer(), onError(), configurable heartbeat/grace timings, send() returns the number of channels written, CloudflareWSEngine gains onSignaling() + reconnectSignaling(); any inbound frame now counts as "peer is alive" (a backgrounded tab with throttled timers is no longer dropped by its own heartbeat)

## v1.4.0

STUN + free TURN fallback (getIceConfig), route detection direct vs TURN relay (onRoute), 8s grace before a "disconnected" peer is dropped, incremental ICE trickle (Firebase + WS), WS signaling outbox / reconnect / per-guest answer routing, CloudflareWSEngine pinned to CF_WS_URL, shared BaseEngine for ChatEngine and CloudflareWSEngine

## v1.3.0

Heartbeat (fixes stuck Connected state), Smart relay targeting
