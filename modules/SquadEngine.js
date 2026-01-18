/**
 * SquadEngine.js
 * Handles squad sorting, filtering, and data processing.
 */

export function sortSquad(squad) {
    if (!squad || !Array.isArray(squad)) return [];
    // Sort by dorsal logic (parsing strings to int, fallback to 99)
    return [...squad].sort((a, b) => {
        const numA = parseInt(a.number !== undefined ? a.number : a.dorsal) || 99;
        const numB = parseInt(b.number !== undefined ? b.number : b.dorsal) || 99;
        return numA - numB;
    });
}

export function getVisibleSquad(squad, limit = 5, showAll = false) {
    if (!squad) return [];
    if (showAll) return squad;
    return squad.slice(0, limit);
}

export function translatePosition(pos) {
    const map = {
        'GK': 'Portero',
        'LB': 'Lat. Izquierdo',
        'RB': 'Lat. Derecho',
        'CB': 'Central',
        'CDM': 'Med. Defensivo',
        'CM': 'Mediocentro',
        'CAM': 'Med. Ofensivo',
        'LW': 'Ext. Izquierdo',
        'RW': 'Ext. Derecho',
        'ST': 'Delantero'
    };
    return map[pos] || pos || '-';
}
