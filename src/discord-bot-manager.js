import {env} from "cloudflare:workers"

// --- VARIABLES: ---
const TOKEN = env.TOKEN
const APPLICATION_ID = env.APPLICATION_ID
export const PUBLIC_KEY = env.PUBLIC_KEY

// --- COMMANDS ---
const commandBinds = {}

const PING_COMMAND = {name: 'ping', description: 'replies with Pong!'}
// Command bind must be in all lowercase for some reason
commandBinds['ping'] = async (body) => {
	console.log(body)
	return Response.json({type: 4, data: {content: "Pong!"}})
}

const MEDIA_DELETE_COMMAND = {
	name: 'delete_media',
	description: 'Deletes last 5 media',
	default_member_permissions: `8192`,
	options: [
		{
			name: 'messages',
			description: 'Choose how many messages to delete that have media',
			type: 4

		}
	]
}
commandBinds['delete_media'] = async (body) => {

	// Before doing following command, check if user is admin first


	const result_response = await fetchBot(
		'GET',
		`/channels/${body.channel.id}/messages`,
		{'limit': 100}
	)
	const result = await result_response.json()

	const max = body.data.options[0].value
	let i = 0
	for (const message of result) {
		// check if message has embed
		if (message.embeds.length > 0) {
			// delete message
			await fetchBot('DELETE', `/channels/${body.channel.id}/messages/${message.id}`)
			i += 1
			// if max messages deleted, stop
			if (i >= max) break
		}
	}

	return Response.json({type: 4, data: {content: `Success! deleted ${i} messages`}})
}

const commands = [PING_COMMAND, MEDIA_DELETE_COMMAND]


// -- EVENT HANDLERS --
// returns Response when called by index.js
export async function handleEvent(body) {
	if (body.type === 2) {
		// type 2 is Application command
		const data = body.data
		if (data.name in commandBinds) {
			console.log(body)
			return await commandBinds[data.name](body);
		}
		else { // Delete command if does not have function
			await fetchBot(
				'DELETE',
				`applications/${body.application_id}/commands/${body.data.id}`)
			return Response.json({type: 4, data: {content: "Does not exist, deleted!"}})
		}
	}
	// Return type do-nothing
	return Response.json({type: 5})
}

// This code should only run once every new command (use /start)
export async function startCommands(){
	// This code works don't change it
	await fetchBot('PUT', `applications/${APPLICATION_ID}/guilds/706343869859758081/commands`, commands)
}

// This code should run every deployment (use /deploy)
export async function deployCommands(){
	// This code works don't change it
	await fetchBot('PUT', `applications/${APPLICATION_ID}/commands`, commands)
}

const base_url = 'https://discord.com/api/v10'
const header = {'Content-Type': 'application/json', 'Authorization': 'Bot ' + TOKEN}
// Calls discord API through http. Flexible but requires discord API documentation
async function fetchBot(method, path, body={}) {
	const url = `${base_url}/${path}`

	const init = {method: method, headers: header}

	if (method === 'GET' || method === 'HEAD') {
		init.params = body
	}
	else {
		init.body = JSON.stringify(body)
	}

	return await fetch(url, init)
}
