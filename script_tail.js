        if (btn && btn.dataset.view === 'album') {
            window.initAlbum();
        }
    });

    // Auto-load if refresh on album
    const currentUrlParams = new URLSearchParams(window.location.search);
    // OR just check hidden state potentially if reload keeps state
    // For now simple check:
    setTimeout(() => {
        if (!getEl('albumView').classList.contains('hidden')) {
            window.initAlbum();
        }
    }, 500);

*/
    // Init Logic
    console.log("Attaching listeners...");
    await syncData();
    updateTeamBranding(); // Initialize header branding
    const last = localStorage.getItem('lastView');
    if (last && getEl(last + 'View')) switchView(last);
    else renderApp();
});

// --- Super Admin Logic (SaaS) ---
document.addEventListener('DOMContentLoaded', () => {
    const saForm = document.getElementById('createTeamForm');

    // Slug preview updater
    const slugInput = document.getElementById('sa_teamSlug');
    const slugPreview = document.getElementById('slugPreview');
    if (slugInput && slugPreview) {
        slugInput.oninput = () => {
            slugPreview.textContent = slugInput.value.toLowerCase() || 'tu-slug';
        };
    }

    if (saForm) {
        saForm.onsubmit = async (e) => {
            e.preventDefault();
            const name = document.getElementById('sa_teamName').value;
            const slug = document.getElementById('sa_teamSlug').value.toLowerCase();
            const password = document.getElementById('sa_adminPass').value;
            const superSecret = document.getElementById('sa_superSecret').value;
            const msg = document.getElementById('sa_message');

            try {
                const res = await fetch('/api/admin/create-team', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ name, slug, password, superSecret })
                });
                const data = await res.json();

                if (data.success) {
                    msg.innerHTML = `<span style="color:#2ecc71">âœ… Equipo creado! Url: <a href="/?equipo=${slug}" style="color:white; text-decoration:underline;">/?equipo=${slug}</a></span>`;
                    msg.classList.remove('hidden');
                    saForm.reset();
                    window.renderSATeamList(); // Refresh team list
                } else {
                    msg.textContent = `âŒ Error: ${data.error}`;
                    msg.style.color = '#ff4757';
                    msg.classList.remove('hidden');
                }
            } catch (err) {
                msg.textContent = `âŒ Error de conexiÃ³n`;
                msg.style.color = '#ff4757';
                msg.classList.remove('hidden');
            }
        };
    }

    // Shortcut: Ctrl + Alt + S opens Super Admin
    document.addEventListener('keydown', (e) => {
        if (e.ctrlKey && e.altKey && e.key.toLowerCase() === 's') {
            window.openSuperAdmin();
        }
    });

    // Ensure Profile Button resets view to self (Fix for "My Profile" not showing self after viewing others)
    const myProfileBtns = document.querySelectorAll('button[data-view="perfil"]');
    myProfileBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            currentProfileUser = null; // Reset to self
        });
    });

});

// Tab switching for Super Admin
window.switchSATab = function (tab) {
    const teamsTab = document.getElementById('saTeamsTab');
    const createTab = document.getElementById('saCreateTab');
    const tabs = document.querySelectorAll('.sa-tab');

    tabs.forEach(t => {
        t.style.color = 'rgba(255,255,255,0.5)';
        t.style.borderBottomColor = 'transparent';
    });

    const activeTab = document.querySelector(`.sa-tab[data-tab="${tab}"]`);
    if (activeTab) {
        activeTab.style.color = 'white';
        activeTab.style.borderBottomColor = 'var(--primary-accent)';
    }

    if (tab === 'teams') {
        teamsTab.classList.remove('hidden');
        createTab.classList.add('hidden');
        window.renderSATeamList();
    } else {
        teamsTab.classList.add('hidden');
        createTab.classList.remove('hidden');
    }
};

// Render team list for Super Admin (fetches from server)
window.renderSATeamList = async function () {
    const list = document.getElementById('saTeamsList');
    const noTeams = document.getElementById('saNoTeams');
    if (!list) return;

    // Show loading
    list.innerHTML = '<div style="text-align: center; padding: 20px; color: var(--text-muted);"><i class="ph-bold ph-spinner" style="animation: spin 1s linear infinite;"></i> Cargando equipos...</div>';

    try {
        const response = await fetch('/api/admin/teams');
        const data = await response.json();

        if (!data.success || !data.teams || data.teams.length === 0) {
            list.innerHTML = '';
            noTeams?.classList.remove('hidden');
            return;
        }

        noTeams?.classList.add('hidden');
        list.innerHTML = '';

        data.teams.forEach(team => {
            const card = document.createElement('div');
            card.style.cssText = 'display: flex; align-items: center; gap: 15px; padding: 15px; background: rgba(0,0,0,0.2); border-radius: 12px; border: 1px solid rgba(255,255,255,0.1); margin-bottom: 10px;';

            const isBuiltIn = team.slug === 'main' || team.slug === 'CDSports';

            card.innerHTML = `
                <div style="width: 45px; height: 45px; border-radius: 10px; background: linear-gradient(135deg, ${isBuiltIn ? 'var(--primary-accent)' : '#7c3aed'}, #0066ff); display: flex; align-items: center; justify-content: center;">
                    <i class="ph-bold ph-${isBuiltIn ? 'shield' : 'users'}" style="font-size: 20px; color: white;"></i>
                </div>
                <div style="flex: 1; min-width: 0;">
                    <div style="font-weight: 600; color: white; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${team.name || team.slug}</div>
                    <div style="font-size: 11px; color: var(--text-muted);">/?equipo=${team.slug}</div>
                </div>
                <div style="display: flex; gap: 6px; flex-shrink: 0;">
                    <button onclick="window.editTeam('${team.slug}', '${team.name || team.slug}')" class="icon-btn" title="Editar" style="width: 32px; height: 32px; background: rgba(255,255,255,0.1); border: none; border-radius: 8px; color: white; cursor: pointer;">
                        <i class="ph-bold ph-pencil"></i>
                    </button>
                    ${!isBuiltIn ? `
                    <button onclick="window.deleteTeam('${team.slug}')" class="icon-btn" title="Eliminar" style="width: 32px; height: 32px; background: rgba(255,71,87,0.2); border: none; border-radius: 8px; color: #ff4757; cursor: pointer;">
                        <i class="ph-bold ph-trash"></i>
                    </button>` : ''}
                    <a href="/?equipo=${team.slug}" class="action-btn secondary small" style="padding: 6px 12px; text-decoration: none;">
                        <i class="ph-bold ph-arrow-right"></i>
                    </a>
                </div>
            `;
            list.appendChild(card);
        });
    } catch (err) {
        console.error('Error loading teams:', err);
        list.innerHTML = '<div style="text-align: center; padding: 20px; color: #ff4757;"><i class="ph-bold ph-warning"></i> Error al cargar equipos</div>';
    }
};

// Edit team
window.editTeam = function (slug, currentName) {
    const newName = prompt('Nuevo nombre del equipo:', currentName);
    if (!newName || newName === currentName) return;

    const newPassword = prompt('Nueva contraseÃ±a (dejar vacÃ­o para mantener actual):');

    const token = sessionStorage.getItem('saToken');

    fetch(`/api/admin/teams/${slug}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, password: newPassword || undefined, token })
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert('âœ… Equipo actualizado');
                window.renderSATeamList();
            } else {
                alert('âŒ Error: ' + (data.error || 'No se pudo actualizar'));
            }
        })
        .catch(err => alert('âŒ Error de conexiÃ³n'));
};

// Delete team
window.deleteTeam = function (slug) {
    if (!confirm(`Â¿EstÃ¡s seguro de eliminar el equipo "${slug}"? Esta acciÃ³n no se puede deshacer.`)) return;

    const token = sessionStorage.getItem('saToken');

    fetch(`/api/admin/teams/${slug}`, {
        method: 'DELETE',
        headers: {
            'Content-Type': 'application/json',
            'x-sa-token': token
        }
    })
        .then(res => res.json())
        .then(data => {
            if (data.success) {
                alert('âœ… Equipo eliminado');
                window.renderSATeamList();
            } else {
                alert('âŒ Error: ' + (data.error || 'No se pudo eliminar'));
            }
        })
        .catch(err => alert('âŒ Error de conexiÃ³n'));
};

// Enhanced open Super Admin
window.openSuperAdmin = function () {
    const panel = document.getElementById('superAdminPanel');
    if (panel) {
        panel.classList.remove('hidden');
        // Reset to login screen (security)
        document.getElementById('saLoginScreen')?.classList.remove('hidden');
        document.getElementById('saMainContent')?.classList.add('hidden');
        document.getElementById('saPasswordInput').value = '';
        document.getElementById('saLoginError')?.classList.add('hidden');
    }
};

// Close Super Admin and reset state
window.closeSuperAdmin = function () {
    const panel = document.getElementById('superAdminPanel');
    if (panel) {
        panel.classList.add('hidden');
        // Reset state for security
        document.getElementById('saLoginScreen')?.classList.remove('hidden');
        document.getElementById('saMainContent')?.classList.add('hidden');
        document.getElementById('saPasswordInput').value = '';
    }
};

// Verify Super Admin Password (Server-Side)
window.verifySuperAdminPass = async function (e) {
    e.preventDefault();
    const inputPass = document.getElementById('saPasswordInput').value;
    const errorDiv = document.getElementById('saLoginError');
    const submitBtn = document.querySelector('#saLoginForm button[type="submit"]');

    // Show loading state
    if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="ph-bold ph-spinner"></i> Verificando...';
    }

    try {
        const response = await fetch('/api/auth/super-admin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password: inputPass })
        });

        const data = await response.json();

        if (data.success) {
            // Authentication successful
            document.getElementById('saLoginScreen')?.classList.add('hidden');
            document.getElementById('saMainContent')?.classList.remove('hidden');
            window.switchSATab('teams');
            errorDiv?.classList.add('hidden');
            // Store token for session (optional for future API calls)
            sessionStorage.setItem('saToken', data.token);
        } else {
            // Wrong password
            errorDiv?.classList.remove('hidden');
            document.getElementById('saPasswordInput').value = '';
            document.getElementById('saPasswordInput').focus();
        }
    } catch (err) {
        console.error('Super Admin auth error:', err);
        errorDiv.innerHTML = '<i class="ph-bold ph-warning"></i> Error de conexiÃ³n';
        errorDiv?.classList.remove('hidden');
    } finally {
        // Reset button
        if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.innerHTML = '<i class="ph-bold ph-sign-in"></i> Acceder';
        }
    }
    return false;
};
});
