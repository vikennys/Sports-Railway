/**
 * SyncEngine.js
 * Handles real-time data synchronization via polling.
 * Detects changes in data and notifies subscribers to update UI.
 */

const POLL_INTERVAL = 60000; // 60 seconds (Drastically Reduced for DB Optimization)
let intervalId = null;
let subscribers = {}; // { 'matches': [cb1, cb2], 'players': ... }
let lastState = {};   // { 'matches': "json_string", ... }

export function subscribe(key, callback) {
    if (!subscribers[key]) subscribers[key] = [];
    subscribers[key].push(callback);
}

export function start(clubId) {
    if (intervalId) clearInterval(intervalId);
    if (!clubId) return console.warn("SyncEngine: No Club ID provided");

    console.log("🔄 SyncEngine Started for Club:", clubId);

    intervalId = setInterval(async () => {
        try {
            await checkUpdates(clubId);
        } catch (e) {
            console.error("SyncEngine Error:", e);
        }
    }, POLL_INTERVAL);
}

export function stop() {
    if (intervalId) clearInterval(intervalId);
    intervalId = null;
    console.log("⏹ SyncEngine Stopped");
}

// { 'matches': timestamp, 'players': timestamp }
let lastVersions = { matches: 0, players: 0 };

async function checkUpdates(clubId) {
    try {
        // 1. Lightweight Check: Get Sync Status (Timestamps)
        const statusRes = await fetch(`/api/club/${clubId}/sync/status`);
        if (!statusRes.ok) return;
        const serverVersions = await statusRes.json(); // { matches: 12345, players: 67890 }

        // 2. Conditional Fetch
        const types = ['matches', 'players', 'attendance'];

        for (const type of types) {
            const serverTs = serverVersions[type] || 0;
            const localTs = lastVersions[type] || 0;

            if (serverTs > localTs) {
                // Determine URL
                const url = `/api/club/${clubId}/${type}`;

                // Fetch Actua Data
                const dataRes = await fetch(url);
                if (dataRes.ok) {
                    const data = await dataRes.json();

                    // console.log(`⚡ SyncEngine: Update detected in [${type}]`);
                    notify(type, data);

                    // Update local timestamp
                    lastVersions[type] = serverTs;
                }
            }
        }

    } catch (e) {
        // Silent fail
        console.warn("Sync Check Error:", e);
    }
}

function notify(key, data) {
    if (subscribers[key]) {
        subscribers[key].forEach(cb => cb(data));
    }
}

// Manually update local state hash to prevent self-triggering updates when we save our own data
export function notifyLocalChange(key, data) {
    lastState[key] = JSON.stringify(data);
}
