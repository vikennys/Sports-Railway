/**
 * StatsEngine.js
 * Handles calculation of player statistics independent of UI.
 */

export function calculatePlayerTotalStats(playerName, matchesData, manualStatsData) {
    let totals = { g: 0, a: 0, cs: 0, pj: 0 };

    // 1. Sum from individual matches
    if (matchesData && matchesData.length) {
        matchesData.forEach(m => {
            // Support both legacy and new field names
            const pStats = m.playerStats || m.stats_log || {};
            const stats = pStats[playerName];

            // Determine if played: Was in lineup OR has logged stats
            const inLineup = m.lineup && Array.isArray(m.lineup) && m.lineup.some(lp => lp.name === playerName);

            if (inLineup || stats) {
                totals.pj++;
            }

            if (stats) {
                totals.g += (parseInt(stats.g) || 0);
                totals.a += (parseInt(stats.a) || 0);
                totals.cs += (parseInt(stats.cs) || 0);
            }
        });
    }

    // 2. Add manual stats (legacy/adjustments)
    const manual = manualStatsData[playerName] || {};
    totals.g += (parseInt(manual.g) || 0);
    totals.a += (parseInt(manual.a) || 0);
    totals.cs += (parseInt(manual.cs) || 0);

    return totals;
}
