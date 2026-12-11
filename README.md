# RTCEngine

WebRTC P2P engine in one file, with Firebase or Cloudflare signaling, or no signaling server at all. MIT licensed, no build step.

## Install

```sh
npm install @proelectriccoder/rtcengine
```

```js
import { Peer } from '@proelectriccoder/rtcengine';       // or '@proelectriccoder/rtcengine/min'
```

Without npm, download `engine.js` from [Releases](https://github.com/ProElectricCoder/RTCEngine/releases), or pin a version from jsDelivr:

```js
import { Peer } from 'https://cdn.jsdelivr.net/gh/ProElectricCoder/RTCEngine@v1.8.0/engine.min.js';
```

Both `engine.js` and the minified `engine.min.js` are in every release. RTCEngine runs in browsers only, because it needs WebRTC.

## Quick start

```js
const opts = {
  signalingUrl: 'wss://your-site.example/api/ChatRooms',
  token: () => firebase.auth().currentUser.getIdToken(),
};

const host = await Peer.host('room-1', opts);
host.on('connection', conn => conn.on('data', d => console.log(conn.peer, d)));

const guest = await Peer.join('room-1', opts);   // usually on another device
guest.send({ hello: 'world' });
```

With Firestore signaling instead: `Peer.host('room-1', { signaling: 'firebase', db: firebase.firestore() })`.
Load the Firebase compat SDK first, so that the global `firebase` exists.

## Your own STUN/TURN servers

```js
await Peer.host('room-1', { ...opts, iceServers: [{ urls: 'turn:turn.example.com:3478', username: 'u', credential: 'p' }] });
```

The engines accept the same `iceServers` option. TypeScript types are included.

## What is in it

| Export | Use |
|---|---|
| `Peer`, `Connection` | Simple API: host or join, reconnect, send queue (100 messages, then `'queue-full'`), events |
| `ChatEngine` | Firestore signaling |
| `CloudflareWSEngine` | WebSocket signaling |
| `DirectEngine` | Manual copy and paste of offer and answer |
| `getIceConfig`, `detectRoute`, `monitorPC` | ICE and route helpers |

Topology is a star: one host, many guests. Full API reference: <https://proelectriccoder.pages.dev/Projects/Chat/>

## Signaling server

`signalingUrl` is required unless the page runs on the author's own origins or localhost. The author's server only accepts its own users, so host your own.

The client opens `{signalingUrl}/{roomId}?token={Firebase ID token}` as a WebSocket and exchanges JSON:

| Direction | Message |
|---|---|
| guest to host | `{ "type": "offer", "sdp": "…", "from": "<guestId>" }` |
| guest to host | `{ "type": "candidate", "candidate": {…}, "from": "<guestId>" }` |
| host to guest | `{ "type": "answer", "sdp": "…", "to": "<guestId>" }` |
| host to guest | `{ "type": "candidate", "candidate": {…}, "to": "<guestId>" }` |

The server relays each message to the other sockets in the same room.

[`server/[roomId].js`](server/%5BroomId%5D.js) is an example Cloudflare Pages Function that checks the token. Set `FIREBASE_PROJECT_ID`, install `jose`, and bind a Durable Object as `ROOM_DO`. **The Durable Object that relays the messages is not included**, so you need to write it using the table above.

## Use with Claude

[`skills/rtcengine/SKILL.md`](skills/rtcengine/SKILL.md) is a skill that teaches Claude to build websites with RTCEngine: choosing signaling, the host/guest design, and the common pitfalls. Copy the `skills/rtcengine` folder into your skills directory (for Claude Code, `~/.claude/skills/` or `.claude/skills/` in your project), or add it where your Claude app manages skills.

## Known limitations

- Typed arrays and `Blob`s arrive as `ArrayBuffer`.
- Objects with `type: "__ping"` or `"__pong"`, or (with `Peer`) a string `__peer` field, are reserved.
- No large message chunking and no media call API.
- The built-in TURN fallback is a shared public relay. Use your own for production (`iceServers` option).
