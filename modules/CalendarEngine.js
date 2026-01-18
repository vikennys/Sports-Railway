/**
 * CalendarEngine.js
 * Handles calendar event filtering, sorting, and grouping.
 */

export const MONTH_NAMES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
export const DAY_NAMES = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
export const FULL_DAY_NAMES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

/**
 * Filter events for a specific month and year, sorted by date.
 * @param {Array} events - List of all events
 * @param {number} year - The year (e.g. 2025)
 * @param {number} month - The month index (0-11)
 * @returns {Array} Sorted events for that month
 */
export function getEventsForMonth(events, year, month) {
    if (!events || !Array.isArray(events)) return [];

    return events.filter(e => {
        const eDate = new Date(e.date);
        return eDate.getMonth() === month && eDate.getFullYear() === year;
    }).sort((a, b) => new Date(a.date) - new Date(b.date));
}

/**
 * Group events by day of the month.
 * @param {Array} events - Sorted events list
 * @returns {Object} { "1": [event, ...], "15": [event] }
 */
export function groupEventsByDay(events) {
    const grouped = {};
    if (!events) return grouped;

    events.forEach(event => {
        const eDate = new Date(event.date);
        const day = eDate.getDate(); // 1-31
        if (!grouped[day]) grouped[day] = [];
        grouped[day].push(event);
    });

    return grouped;
}
