---
name: rtcengine
description: Build websites and web apps with RTCEngine (@proelectriccoder/rtcengine), a single-file WebRTC peer-to-peer library. Use whenever the user wants chat, multiplayer games, live collaboration, file or data sharing, or any direct browser-to-browser connection, or mentions RTCEngine, WebRTC data channels, P2P rooms, host/join, or signaling, even if they never name the library.
---

# Building websites with RTCEngine

RTCEngine is one ES module (`engine.js`, MIT) that connects browsers directly over WebRTC data channels. Pages talk to each other without a server relaying the data; a small signaling step only helps them find each other. It runs in browsers only (it needs `RTCPeerConnection`) and needs HTTPS or localhost.

Read this whole file before writing code. The topology and signaling choices decide what you can build, and the gotchas section prevents the bugs that cost the most time.

## 1. Get the library

Pin a version so the site does not change under you.

```js
// npm + bundler
import { Peer } from '@proelectriccoder/rtcengine';        // '@proelectriccoder/rtcengine/min' for the minified build
// no build step (check the latest tag at github.com/ProElectricCoder/RTCEngine/releases)
import { Peer } from 'https://cdn.jsdelivr.net/gh/ProElectricCoder/RTCEngine@v1.8.0/engine.min.js';
```

TypeScript types ship with the package (`engine.d.ts`). In a plain `<script type="module">` page, import as above; do not use a classic script tag.

## 2. Choose the signaling method first

Signaling is how two peers exchange their connection offers. Ask which fits, or pick from this table and say why.

| Need | Use | Notes |
|---|---|---|
| Two people, no backend at all | `DirectEngine` | Manual copy/paste (or QR/link) of an offer and an answer. One peer only. |
| Rooms with many guests, already using Firebase | `signaling: 'firebase'` | Pass `db: firebase.firestore()`. Needs the Firebase **compat** SDK loaded so the global `firebase` exists. Signals live in `chatRooms/{room}/signals/{guestId}`; write Firestore security rules for them. |
| Rooms with many guests, own server | `signaling: 'cloudflare'` (default) | WebSocket relay. **Pass `signalingUrl` and `token`.** The built-in server only accepts the author's own sites. See "Own signaling server" below. |
| Something else (Supabase, Socket.IO, a custom service) | `createEngine` | Return an object implementing the engine interface; read the `BaseEngine` class in `engine.js` first. |

Never assume the author's server is available to the user's site. If the user has no backend, recommend Firebase (free tier, no server code) or `DirectEngine`.

## 3. The simple API: `Peer`

Topology is a **star**: one host, any number of guests. A guest talks only to the host; the host talks to every guest. Guest-to-guest messaging means either the host forwards it (write that yourself) or the advanced `ChatEngine`/`CloudflareWSEngine` with `relay: true`.

```js
import { Peer } from '...';
const opts = { signaling: 'firebase', db: firebase.firestore() };
// or { signalingUrl: 'wss://yours.example/api/ChatRooms', token: () => user.getIdToken() }

// Host
const host = await Peer.host('room-42', { ...opts, id: 'alice', metadata: { name: 'Alice' } });
host.on('connection', conn => {                       // one Connection per guest
  console.log(conn.peer, conn.metadata);
  conn.on('data', d => handle(conn, d));
  conn.on('close', ({ reason }) => removePlayer(conn.peer));
  conn.send({ type: 'welcome', players: listPlayers() });
});
host.send({ type: 'tick', n: 1 });                    // to every guest
host.sendTo('bob', { type: 'private' });              // to one guest

// Guest (usually another device)
const guest = await Peer.join('room-42', { ...opts, metadata: { name: 'Bob' } });
guest.on('message', ({ data, from }) => handle(data));
guest.send({ type: 'move', x: 3 });                   // goes to the host
```

Key facts:
- A `Peer` is single use. After `destroy()` or a failed join, create a new one.
- `Peer.join` rejects when the host never answers (`error.type === 'timeout'`) or retries run out. Show that to the user as "room not found or host offline".
- Events on `Peer`: `open`, `connection`, `message`, `peer-left`, `reconnecting`, `reconnected`, `disconnected`, `signaling`, `route-change`, `track`, `queue-full`, `error` (with `.type`: `auth`, `signaling`, `timeout`, `connection-lost`, `unavailable`), `close`.
- `Connection`: `peer`, `metadata`, `open`, `relayed` (true when a TURN server carries the link), `send()`, `close()`, events `open`, `data`, `close`, `route`, `reconnecting`, `queue-full`.
- Guests reconnect automatically (`reconnect: { retries: 5, baseMs: 1000, maxMs: 15000 }`, or `false`). A guest's connection emits `open` again after a reconnect, so do not do one-time setup in an `open` handler without a guard.
- `debug: true` logs; `peer.getTrace()` returns the last 200 entries, which is the first thing to read when a connection fails.
- Escape hatches: `conn.channel` (RTCDataChannel), `conn.pc`, `peer.engine`.

## 4. No-server example (`DirectEngine`)

```js
const a = new DirectEngine();
a.onMessage(data => log(data));
a.onPeerConnected(() => a.send({ hi: 1 }));
const offer = await a.createOffer();         // show this text to the other person

const b = new DirectEngine();                // on the other device
b.onMessage(data => log(data));
const answer = await b.createAnswerFor(offer);   // send this text back
await a.setAnswer(answer);
```

Candidate gathering can take up to about six seconds (usually under one) before the text is ready; show a spinner. The offer and answer are JSON strings; a link or QR code makes the exchange easier.

## 5. Designing the app on top

- **Make the host the authority.** For games, shared documents and votes, the host owns the state; guests send intents (`{ type: 'move' }`) and render the state the host broadcasts. This avoids peers disagreeing and makes cheating harder.
- **Use a message envelope.** Send plain objects with a `type` field and handle unknown types by ignoring them. Include a version if the protocol will evolve.
- **Send objects, not `JSON.stringify` output.** The engine serializes for you. A string you send arrives as a string.
- **Binary** (typed arrays, `Blob`s) is sent as binary and arrives as an `ArrayBuffer` only when it is the whole message. Inside an object it becomes a plain JSON object, so send binary as its own message after a small header message. For files, split them into chunks of roughly 16 KB yourself and send a small header (`{ type: 'file', name, size }`) first; there is no built-in chunking, progress or backpressure. Check `conn.channel.bufferedAmount` before sending the next chunk.
- **State for latecomers.** When a guest connects, the host sends a snapshot. Do not assume peers saw earlier messages.
- **Identity.** `id` and `metadata` come from the client, so they can be faked. Never use them for authorization. If trust matters, verify on your own server.
- **Offline users** are not reachable: nothing is stored. For message history or offline delivery add a database (for example Firestore) alongside the data channel.
- **Route awareness.** `route-change` / `conn.relayed` tell you when traffic goes through a TURN relay. Offer a "connection: direct / relayed" indicator and keep bandwidth-heavy features lighter when relayed.
- **Media.** `peer.engine.addLocalStream(peerId, stream)` adds tracks and `track` events deliver remote streams, but there is no call/answer API and no renegotiation. Add tracks before the connection is established, or tell the user that adding video later is not supported. Do not promise full video calling.

## 6. Gotchas that cause real bugs

1. **HTTPS.** WebRTC and `getUserMedia` need a secure context. `file://` pages and plain HTTP (other than localhost) fail.
2. **TURN.** Peers on strict networks (mobile, offices, symmetric NAT) cannot connect directly. The built-in fallback is a shared public relay with public credentials, so it is rate-limited and not for production. Pass `iceServers: [{ urls: 'turn:...', username, credential }]` with the user's own TURN service.
3. **Send queue.** Before a channel is open, and during a guest reconnect, up to 100 messages are queued; more are dropped and `queue-full` fires. Do not blast data right after `connection`.
4. **Message order** is preserved per link. Do not rely on order across different peers.
5. **Hostile peers.** Every message is untrusted input: validate the shape, clamp numbers and sizes, rate-limit, and render text with `textContent` rather than `innerHTML`. Names and chat text from other users must never be put in HTML unescaped.
6. **Tokens.** With Cloudflare signaling the `token` is a Firebase ID token. Pass a function that returns a fresh token (`() => user.getIdToken()`) because it is called again on every reconnect. Never put server secrets in client code.
7. **Close politely.** Call `peer.destroy()` on page leave (`pagehide`) so the other side knows it was intentional and does not wait for a timeout.
8. **Background tabs** throttle timers; the engine counts any inbound frame as a sign of life, but long-lived games should still tolerate pauses.
9. **Do not edit `engine.js` in the user's project.** Use the options and events, or `createEngine`. If a feature seems missing, check the README's known limitations first and tell the user.

## 7. Own signaling server (Cloudflare mode)

The client opens `{signalingUrl}/{roomId}?token={Firebase ID token}` as a WebSocket and exchanges JSON: `offer` and `candidate` from guest to host (with `from`), `answer` and `candidate` from host to guest (with `to`). The server relays messages between the sockets in a room. `server/[roomId].js` in the RTCEngine repo is an example Cloudflare Pages Function that verifies the token and forwards to a Durable Object bound as `ROOM_DO`. **The Durable Object is not included**, so the user must write it, or use Firebase signaling instead. Check the README for the current message table.

## 8. Verify before saying it works

You cannot run WebRTC in Node, so be explicit about what was and was not tested.

1. Syntax check every module (`node --check` on a copy named `.mjs`, or the project's bundler/type check).
2. Test logic that does not need the network (message handlers, state reducers, chunking) in Node.
3. For a real connection test without any server, load two pages in one headless Chromium (Playwright) and connect them with `DirectEngine`, passing the offer and answer between the pages in the test script. This should work in headless Chromium, but treat it as a smoke test.
4. Check the browser console for errors and take a screenshot of the UI.
5. Say plainly if the signaling path (Firebase rules, your Cloudflare worker, TURN) could not be tested here, and give the user the two-device test steps: open the page on two devices, host on one, join on the other, send a message, then toggle airplane mode briefly to see the reconnect.

## 9. Output checklist

- Which signaling method was chosen and what the user must set up (Firebase config and rules, signaling server, TURN credentials).
- The exact files created or changed.
- What was tested and what must be tested on real devices.
- The pinned RTCEngine version used.

Docs and source: https://github.com/ProElectricCoder/RTCEngine · full API reference: https://proelectriccoder.pages.dev/Projects/Chat/
