const API_BASE = '/api';

async function fetchAPI(endpoint, options = {}) {
    const url = `${API_BASE}${endpoint}`;
    const defaultOptions = {
        headers: {
            'Content-Type': 'application/json',
        },
    };
    
    const response = await fetch(url, { ...defaultOptions, ...options });
    if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
    }
    return response.json();
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast align-items-center text-white bg-${type} border-0`;
    toast.setAttribute('role', 'alert');
    toast.innerHTML = `
        <div class="d-flex">
            <div class="toast-body">${message}</div>
            <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
        </div>
    `;
    container.appendChild(toast);
    const bsToast = new bootstrap.Toast(toast);
    bsToast.show();
    toast.addEventListener('hidden.bs.toast', () => toast.remove());
}

function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatUptime(seconds) {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    
    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    return `${minutes}m`;
}

function timeAgo(date) {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    
    if (seconds < 60) return 'Just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
}

function getStatusBadge(status, isOnline) {
    if (status === 'approved' && !isOnline) {
        return '<span class="status-badge offline">Offline</span>';
    }
    
    const badges = {
        'pending': '<span class="status-badge pending">Pending</span>',
        'approved': '<span class="status-badge online">Online</span>',
        'rejected': '<span class="status-badge offline">Rejected</span>',
        'rogue': '<span class="status-badge rogue">Rogue</span>',
        'offline': '<span class="status-badge offline">Offline</span>',
    };
    return badges[status] || badges['offline'];
}

function getSignalIndicator(rssi) {
    const strength = rssi >= -50 ? 5 : rssi >= -60 ? 4 : rssi >= -70 ? 3 : rssi >= -80 ? 2 : 1;
    let html = '<span class="signal-indicator">';
    for (let i = 1; i <= 5; i++) {
        html += `<span class="signal-bar ${i <= strength ? 'active' : ''}"></span>`;
    }
    html += '</span>';
    return html;
}

function getNotificationIcon(type) {
    const icons = {
        'new_ap': { icon: 'bi-router', color: 'bg-info' },
        'ap_offline': { icon: 'bi-wifi-off', color: 'bg-danger' },
        'ap_online': { icon: 'bi-wifi', color: 'bg-success' },
        'high_bandwidth': { icon: 'bi-speedometer2', color: 'bg-warning' },
        'rogue_ap': { icon: 'bi-exclamation-triangle', color: 'bg-danger' },
        'auth_failure': { icon: 'bi-shield-x', color: 'bg-danger' },
        'config_change': { icon: 'bi-gear', color: 'bg-primary' },
        'system': { icon: 'bi-info-circle', color: 'bg-secondary' },
    };
    return icons[type] || icons['system'];
}

async function updateNotificationBadge() {
    try {
        const stats = await fetchAPI('/dashboard-stats/');
        const badge = document.getElementById('notification-badge');
        const headerBadge = document.getElementById('header-notification-badge');
        
        if (stats.unread_notifications > 0) {
            if (badge) {
                badge.textContent = stats.unread_notifications;
                badge.classList.remove('d-none');
            }
            if (headerBadge) {
                headerBadge.textContent = stats.unread_notifications;
                headerBadge.classList.remove('d-none');
            }
        } else {
            if (badge) badge.classList.add('d-none');
            if (headerBadge) headerBadge.classList.add('d-none');
        }
    } catch (error) {
        console.error('Error updating notification badge:', error);
    }
}

async function loadRecentNotifications() {
    try {
        const notifications = await fetchAPI('/notifications/?unread=true');
        const list = document.getElementById('notification-list');
        
        if (notifications.length === 0) {
            list.innerHTML = '<p class="text-muted text-center p-3">No new notifications</p>';
            return;
        }
        
        list.innerHTML = notifications.slice(0, 5).map(n => {
            const icon = getNotificationIcon(n.notification_type);
            return `
                <div class="notification-item">
                    <div class="notification-icon ${icon.color} text-white" style="width: 32px; height: 32px; border-radius: 6px; display: flex; align-items: center; justify-content: center; margin-right: 10px;">
                        <i class="${icon.icon}"></i>
                    </div>
                    <div style="flex: 1;">
                        <div style="font-weight: 500; font-size: 0.875rem;">${n.title}</div>
                        <div style="font-size: 0.75rem; color: #64748b;">${timeAgo(n.created_at)}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const sidebar = document.getElementById('sidebar');
    
    if (sidebarToggle && sidebar) {
        sidebarToggle.addEventListener('click', () => {
            sidebar.classList.toggle('show');
        });
        
        document.addEventListener('click', (e) => {
            if (window.innerWidth < 992 && sidebar.classList.contains('show')) {
                if (!sidebar.contains(e.target) && !sidebarToggle.contains(e.target)) {
                    sidebar.classList.remove('show');
                }
            }
        });
    }
    
    updateNotificationBadge();
    loadRecentNotifications();
    
    setInterval(updateNotificationBadge, 30000);
});
