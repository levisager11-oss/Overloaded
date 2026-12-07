# Overloaded relay

The small server behind "Race friends". One Cloudflare Worker with a Durable Object per room
(free plan). It only passes messages between the couriers of a room.

Deploy (needs a Cloudflare API token with "Workers Scripts: Edit"):

    cd relay && npx wrangler deploy

The game talks to it at the address in `src/net/client.js` (`RELAY`).
