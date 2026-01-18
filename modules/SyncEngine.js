/**
 * SyncEngine.js
 * Handles real-time data synchronization via polling.
 * Detects changes in data and notifies subscribers to update UI.
 */

const POLL_INTERVAL = 5000; // 5 seconds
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

async function checkUpdates(clubId) {
    // We run checks in parallel for main data points
    const checks = [
        { key: 'matches', url: `/api/club/${clubId}/matches` },
        { key: 'players', url: `/api/club/${clubId}/players` },
        // Calendar is usually inside config, but for now we might skip it or add specific endpoint if widely used
        // Adding config poll could be heavy, maybe later.
    ];

    const promises = checks.map(async (check) => {
        try {
            const res = await fetch(check.url);
            if (!res.ok) return;
            const data = await res.json();

            // Deep Compare (Simplified via JSON stringify for speed on small datasets)
            // Ideally we should use a specialized hash or deep-equal lib, but this is vanilla JS
            // We order keys or assume server output is consistent enough for this level.
            const currentHash = JSON.stringify(data);

            if (lastState[check.key] !== currentHash) {
                // Change Detected!
                if (lastState[check.key]) { // Only notify if we had previous state (skip first load spam)
                    console.log(`⚡ SyncEngine: Update detected in [${check.key}]`);
                    notify(check.key, data);
                }
                lastState[check.key] = currentHash;
            }
        } catch (e) {
            // Silent fail on network blip
        }
    });

    await Promise.all(promises);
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
