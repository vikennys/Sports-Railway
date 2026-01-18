/**
 * Security Utility
 * Provides basic sanitization to prevent XSS attacks.
 */

window.sanitize = function (str) {
    if (!str) return '';
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;',
        '/': '&#x2F;',
        '`': '&#x60;',
        '=': '&#x3D;'
    };
    return String(str).replace(/[&<>"'`=\/]/g, function (s) {
        return map[s];
    });
};

// Also prevent common injection patterns in URLs
window.sanitizeUrl = function (url) {
    if (!url) return '';
    const sanitized = String(url).trim();
    if (sanitized.toLowerCase().startsWith('javascript:')) {
        return '';
    }
    return sanitized;
};
