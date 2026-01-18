/**
 * MatchesEngine.js
 * Handles match filtering, stats calculation, and date formatting.
 */

export function formatMatchDate(dateStr) {
    if (!dateStr) return '';
    try {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return dateStr;
        const day = d.getDate();
        const months = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
        const month = months[d.getMonth()];
        const year = d.getFullYear();
        return `${day} ${month} ${year}`;
    } catch (e) {
        return dateStr;
    }
}

export function calculateTeamStats(matchesList) {
    const stats = {
        wins: 0,
        draws: 0,
        losses: 0,
        gf: 0,
        gc: 0
    };

    if (!matchesList || !Array.isArray(matchesList)) return stats;

    stats.wins = matchesList.filter(m => m.status === 'win').length;
    stats.draws = matchesList.filter(m => m.status === 'draw').length;
    stats.losses = matchesList.filter(m => m.status === 'loss').length;

    stats.gf = matchesList.reduce((sum, m) => sum + (parseInt(m.myScore) || 0), 0);
    stats.gc = matchesList.reduce((sum, m) => sum + (parseInt(m.opponentScore) || 0), 0);

    return stats;
}

export function filterVisibleMatches(matchesList, limit) {
    if (!matchesList) return [];
    return matchesList.slice(0, limit);
}
