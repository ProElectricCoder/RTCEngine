export const CF_WS_URL: string;
export const ENGINE_VERSION: string;

export interface RouteInfo { relayed: boolean; local: string | null; remote: string | null }
export interface PeerRouteInfo extends RouteInfo { peerId: string }
export type Token = string | (() => string | Promise<string>);

export function getIceConfig(extra?: RTCIceServer[]): RTCConfiguration;
export function detectRoute(pc: RTCPeerConnection, tries?: number): Promise<RouteInfo | null>;
export function monitorPC(pc: RTCPeerConnection, opts: { onRoute?: (info: RouteInfo) => void; onDead: () => void; graceMs?: number }): void;

export interface EngineOptions {
	relay?: boolean;
	heartbeatMs?: number;
	timeoutMs?: number;
	graceMs?: number;
	iceServers?: RTCIceServer[];
}

declare class BaseEngine {
	constructor(opts?: EngineOptions);
	roomId: string | null;
	peers: Map<string, { pc: RTCPeerConnection; channel: RTCDataChannel | null }>;
	send(data: unknown): number;
	sendTo(peerId: string, data: unknown): boolean;
	hasOpenChannel(): boolean;
	openPeerIds(): string[];
	closePeer(peerId: string): void;
	disconnect(): void;
	addLocalStream(peerId: string, stream: MediaStream): void;
	onMessage(cb: (data: any, peerId: string) => void): void;
	onPeerConnected(cb: (peerId: string) => void): void;
	onPeerDisconnected(cb: (peerId: string) => void): void;
	onTrack(cb: (stream: MediaStream, peerId: string) => void): void;
	onRoute(cb: (info: PeerRouteInfo) => void): void;
	onError(cb: (e: { code: string; error: unknown }) => void): void;
}

export class ChatEngine extends BaseEngine {
	/** db: a Firebase compat Firestore instance */
	init(db: unknown): void;
	createRoom(roomId: string): Promise<string>;
	joinRoom(roomId: string): Promise<void>;
}

export type SignalingState = 'connecting' | 'open' | 'reconnecting' | 'failed' | 'closed';

export class CloudflareWSEngine extends BaseEngine {
	constructor(opts?: EngineOptions & { signalingUrl?: string });
	wsUrl: string | null;
	isHost: boolean;
	init(): void;
	createRoom(roomId: string, token: Token): Promise<string>;
	joinRoom(roomId: string, token: Token): Promise<void>;
	onSignaling(cb: (state: SignalingState, info?: { attempt?: number; delayMs?: number; attempts?: number }) => void): void;
	reconnectSignaling(): boolean;
}

export class DirectEngine {
	constructor(opts?: Omit<EngineOptions, 'relay'>);
	pc: RTCPeerConnection | null;
	channel: RTCDataChannel | null;
	createOffer(): Promise<string>;
	createAnswerFor(offerJson: string): Promise<string>;
	setAnswer(answerJson: string): Promise<void>;
	send(data: unknown): boolean;
	sendTo(peerId: string, data: unknown): boolean;
	hasOpenChannel(): boolean;
	openPeerIds(): string[];
	closePeer(): void;
	disconnect(): void;
	addLocalStream(stream: MediaStream): void;
	onMessage(cb: (data: any, peerId: string) => void): void;
	onPeerConnected(cb: (peerId: string) => void): void;
	onPeerDisconnected(cb: (peerId: string) => void): void;
	onTrack(cb: (stream: MediaStream, peerId: string) => void): void;
	onRoute(cb: (info: PeerRouteInfo) => void): void;
	onError(cb: (e: { code: string; error: unknown }) => void): void;
}

declare class Emitter<E> {
	on<K extends keyof E>(event: K, fn: (...args: E[K] extends unknown[] ? E[K] : never) => void): this;
	once<K extends keyof E>(event: K, fn: (...args: E[K] extends unknown[] ? E[K] : never) => void): this;
	off<K extends keyof E>(event: K, fn: (...args: E[K] extends unknown[] ? E[K] : never) => void): this;
	removeAllListeners(event?: keyof E): this;
	emit<K extends keyof E>(event: K, ...args: E[K] extends unknown[] ? E[K] : never): boolean;
}

export interface ReconnectInfo { attempt: number; delayMs: number; reason: string }

export interface ConnectionEvents {
	open: [];
	data: [data: any];
	close: [info: { reason: string }];
	route: [info: RouteInfo];
	reconnecting: [info: ReconnectInfo];
	'queue-full': [data: unknown];
}

export class Connection extends Emitter<ConnectionEvents> {
	private constructor();
	peer: string;
	gid: string;
	metadata: any;
	open: boolean;
	closed: boolean;
	relayed: boolean | null;
	route: { local: string | null; remote: string | null } | null;
	readonly channel: RTCDataChannel | null;
	readonly pc: RTCPeerConnection | null;
	send(data: unknown): boolean;
	close(): void;
}

export interface PeerOptions {
	signaling?: 'cloudflare' | 'firebase';
	signalingUrl?: string;
	token?: Token;
	db?: unknown;
	id?: string;
	metadata?: unknown;
	reconnect?: false | { retries?: number; baseMs?: number; maxMs?: number };
	connectTimeoutMs?: number;
	helloTimeoutMs?: number;
	heartbeatMs?: number;
	timeoutMs?: number;
	graceMs?: number;
	iceServers?: RTCIceServer[];
	debug?: boolean | ((entry: { t: number; msg: string }) => void);
	createEngine?: (opts: EngineOptions) => any;
}

export interface PeerEvents {
	open: [id: string];
	connection: [conn: Connection];
	message: [msg: { from: string; data: any; connection: Connection }];
	'peer-left': [conn: Connection];
	'route-change': [info: RouteInfo & { peer: string; connection: Connection }];
	reconnecting: [info: ReconnectInfo];
	reconnected: [];
	disconnected: [];
	signaling: [state: SignalingState, info?: { attempt?: number; delayMs?: number; attempts?: number }];
	track: [info: { stream: MediaStream; from: string; connection: Connection | null }];
	'queue-full': [info: { data: unknown; connection: Connection }];
	error: [error: Error & { type: 'auth' | 'signaling' | 'timeout' | 'connection-lost' | 'unavailable' }];
	close: [info: { reason: string }];
}

export class Peer extends Emitter<PeerEvents> {
	constructor(opts?: PeerOptions);
	static host(room: string, opts?: PeerOptions): Promise<Peer>;
	static join(room: string, opts?: PeerOptions): Promise<Peer>;
	static makeId(): string;
	id: string;
	metadata: any;
	room: string | null;
	role: 'host' | 'guest' | null;
	open: boolean;
	destroyed: boolean;
	readonly connections: Connection[];
	readonly connection: Connection | null;
	readonly engine: any;
	host(room: string): Promise<this>;
	join(room: string): Promise<this>;
	send(data: unknown): number;
	sendTo(peerId: string, data: unknown): boolean;
	getConnection(peerId: string): Connection | null;
	getTrace(): { t: number; msg: string }[];
	disconnect(): void;
	destroy(): void;
}
