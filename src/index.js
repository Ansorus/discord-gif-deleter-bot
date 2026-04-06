/**
 * Welcome to Cloudflare Workers! This is your first worker.
 *
 * - Run `npm run dev` in your terminal to start a development server
 * - Open a browser tab at http://localhost:8787/ to see your worker in action
 * - Run `npm run deploy` to publish your worker
 *
 * Learn more at https://developers.cloudflare.com/workers/
 */
import nacl from 'tweetnacl';
import { PUBLIC_KEY,handleEvent, startCommands, deployCommands } from './discord-bot-manager.js';

// --- DURABLE OBJECT -- //
// export class MyDurableObject extends DurableObject {
// 	constructor(ctx, env) {
// 		// Required, as we're extending the base class.
// 		super(ctx, env)
// 	}
//
// }

export default {
	async fetch(request, env, ctx) {
		const stub = env.MY_DURABLE_OBJECT.getByName(new URL(request.url).pathname);

		const url = new URL(request.url);
		if (url.pathname === '/start') {
			await startCommands()
			return new Response('commands registered to test guild!')
		}
		if (url.pathname === '/deploy') {
			await deployCommands()
			return new Response('commands registered globally!')
		}

		// if path is /endpoint, discord api must be sending POST
		if (url.pathname === '/endpoint') {
			const headers = request.headers
			let body = await request.text();

			// Check Security
			const signature = headers.get('X-Signature-Ed25519');
			const timestamp = headers.get('X-Signature-Timestamp');

			const isValidRequest = verifySignature(body, signature, timestamp)

			if (!isValidRequest) {
				console.log('bad boy')
				return new Response('Bad request signature.', { status: 401 });
			}

			// If discord api is sending 'PING', respond with 'PONG'
			body = JSON.parse(body)
			if (body.type === 1) {
				console.log("here!")
				return Response.json({type: 1}, {status: 200});
			}

			// The rest is handled by discord-bot-manager.js
			return await (handleEvent(body))
		}

		return new Response("Hello!")
	},
};

function verifySignature(body, signature, timestamp) {
	const encoder = new TextEncoder();

	const message = encoder.encode(timestamp + body);

	const signatureBytes = hexToUint8Array(signature);
	const publicKeyBytes = hexToUint8Array(PUBLIC_KEY);

	return nacl.sign.detached.verify(
		message,
		signatureBytes,
		publicKeyBytes
	);
}

function hexToUint8Array(hex) {
	if (hex.length % 2 !== 0) throw new Error("Invalid hex");

	const bytes = new Uint8Array(hex.length / 2);

	for (let i = 0; i < bytes.length; i++) {
		bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
	}

	return bytes;
}
