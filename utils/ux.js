/**
 * UX Utilities - Toast Notifications, Loading States, Confirmations
 */

// Toast Notification System
const toastContainer = document.createElement('div');
toastContainer.id = 'toastContainer';
toastContainer.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    z-index: 10000;
    display: flex;
    flex-direction: column;
    gap: 10px;
    max-width: 350px;
`;
document.body.appendChild(toastContainer);

/**
 * Show a toast notification
 * @param {string} message - The message to display
 * @param {string} type - 'success' | 'error' | 'warning' | 'info'
 * @param {number} duration - Duration in ms (default 3000)
 */
window.showToast = function (message, type = 'info', duration = 3000) {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;

    const icons = {
        success: 'ph-check-circle',
        error: 'ph-x-circle',
        warning: 'ph-warning',
        info: 'ph-info'
    };

    toast.innerHTML = `
        <i class="ph-bold ${icons[type] || icons.info}"></i>
        <span>${message}</span>
        <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;

    toast.style.cssText = `
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 12px 16px;
        border-radius: 8px;
        color: white;
        font-size: 14px;
        box-shadow: 0 4px 12px rgba(0,0,0,0.3);
        animation: slideIn 0.3s ease;
        background: ${type === 'success' ? 'linear-gradient(135deg, #2ed573, #1e90ff)' :
            type === 'error' ? 'linear-gradient(135deg, #ff4757, #ff6b81)' :
                type === 'warning' ? 'linear-gradient(135deg, #ffa502, #ff7f50)' :
                    'linear-gradient(135deg, #3498db, #9b59b6)'
        };
    `;

    toastContainer.appendChild(toast);

    // Auto remove
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, duration);
};

// Inject toast animations
const toastStyles = document.createElement('style');
toastStyles.textContent = `
    @keyframes slideIn {
        from { transform: translateX(100%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
    }
    @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(100%); opacity: 0; }
    }
    .toast-close {
        background: none;
        border: none;
        color: white;
        font-size: 18px;
        cursor: pointer;
        opacity: 0.7;
        margin-left: auto;
    }
    .toast-close:hover { opacity: 1; }
`;
document.head.appendChild(toastStyles);

/**
 * Show loading overlay on an element
 * @param {HTMLElement|string} element - Element or selector
 * @param {boolean} show - true to show, false to hide
 */
window.setLoading = function (element, show = true) {
    const el = typeof element === 'string' ? document.querySelector(element) : element;
    if (!el) return;

    if (show) {
        el.classList.add('loading');
        el.disabled = true;
        if (!el.dataset.originalText) {
            el.dataset.originalText = el.innerHTML;
        }
        el.innerHTML = '<i class="ph-bold ph-spinner spin"></i> Cargando...';
    } else {
        el.classList.remove('loading');
        el.disabled = false;
        if (el.dataset.originalText) {
            el.innerHTML = el.dataset.originalText;
            delete el.dataset.originalText;
        }
    }
};

// Inject loading styles
const loadingStyles = document.createElement('style');
loadingStyles.textContent = `
    .loading {
        pointer-events: none;
        opacity: 0.7;
    }
    .spin {
        animation: spin 1s linear infinite;
    }
    @keyframes spin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
    }
`;
document.head.appendChild(loadingStyles);

/**
 * Show confirmation dialog (replaces window.confirm)
 * @param {string} message - The confirmation message
 * @param {Object} options - { title, confirmText, cancelText, danger }
 * @returns {Promise<boolean>}
 */
window.showConfirm = function (message, options = {}) {
    return new Promise((resolve) => {
        const { title = 'Confirmar', confirmText = 'Sí', cancelText = 'Cancelar', danger = false } = options;

        const modal = document.createElement('div');
        modal.className = 'confirm-modal-overlay';
        modal.innerHTML = `
            <div class="confirm-modal">
                <h3>${title}</h3>
                <p>${message}</p>
                <div class="confirm-actions">
                    <button class="btn-cancel">${cancelText}</button>
                    <button class="btn-confirm ${danger ? 'danger' : ''}">${confirmText}</button>
                </div>
            </div>
        `;

        modal.style.cssText = `
            position: fixed;
            inset: 0;
            background: rgba(0,0,0,0.6);
            display: flex;
            align-items: center;
            justify-content: center;
            z-index: 10001;
            animation: fadeIn 0.2s ease;
        `;

        const modalContent = modal.querySelector('.confirm-modal');
        modalContent.style.cssText = `
            background: var(--bg-card, #1e1e2e);
            padding: 24px;
            border-radius: 12px;
            max-width: 400px;
            text-align: center;
            box-shadow: 0 10px 40px rgba(0,0,0,0.5);
        `;

        const actions = modal.querySelector('.confirm-actions');
        actions.style.cssText = 'display: flex; gap: 12px; justify-content: center; margin-top: 20px;';

        const btnCancel = modal.querySelector('.btn-cancel');
        btnCancel.style.cssText = 'padding: 10px 20px; border-radius: 8px; border: 1px solid #555; background: transparent; color: white; cursor: pointer;';

        const btnConfirm = modal.querySelector('.btn-confirm');
        btnConfirm.style.cssText = `padding: 10px 20px; border-radius: 8px; border: none; background: ${danger ? '#ff4757' : 'var(--primary, #3498db)'}; color: white; cursor: pointer;`;

        document.body.appendChild(modal);

        btnCancel.onclick = () => { modal.remove(); resolve(false); };
        btnConfirm.onclick = () => { modal.remove(); resolve(true); };
        modal.onclick = (e) => { if (e.target === modal) { modal.remove(); resolve(false); } };
    });
};

console.log('🎨 UX Utilities loaded');

// Compatibility Aliases
window.setButtonLoading = window.setLoading;

// Debounce Helper
window.debounce = (func, wait = 300) => {
    let timeout;
    return (...args) => {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
};
