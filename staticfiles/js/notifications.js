let allNotifications = [];
let currentTypeFilter = 'all';
let showUnreadOnly = false;

async function loadNotifications() {
    try {
        const notifications = await fetchAPI('/notifications/');
        allNotifications = notifications;
        renderNotifications();
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

function renderNotifications() {
    const container = document.getElementById('notifications-list');
    
    let filtered = allNotifications;
    
    if (currentTypeFilter !== 'all') {
        filtered = filtered.filter(n => n.notification_type === currentTypeFilter);
    }
    
    if (showUnreadOnly) {
        filtered = filtered.filter(n => !n.is_read);
    }
    
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="text-center py-5">
                <i class="bi bi-bell-slash display-1 text-muted"></i>
                <h5 class="mt-3">No Notifications</h5>
                <p class="text-muted">You're all caught up!</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filtered.map(n => {
        const icon = getNotificationIcon(n.notification_type);
        return `
            <div class="notification-page-item ${n.is_read ? '' : 'unread'}">
                <div class="notification-icon ${icon.color} text-white">
                    <i class="${icon.icon}"></i>
                </div>
                <div class="notification-body">
                    <div class="notification-header">
                        <span class="notification-title">${n.title}</span>
                        <span class="notification-time">${timeAgo(n.created_at)}</span>
                    </div>
                    <p class="notification-message">${n.message}</p>
                    <div class="notification-actions">
                        ${!n.is_read ? `<button class="btn btn-sm btn-outline-primary" onclick="markRead(${n.id})">Mark as Read</button>` : ''}
                        ${n.notification_type === 'new_ap' && n.access_point && !n.action_taken ? `
                            <button class="btn btn-sm btn-success" onclick="approveAP(${n.access_point})">Approve AP</button>
                            <button class="btn btn-sm btn-danger" onclick="rejectAP(${n.access_point})">Reject</button>
                        ` : ''}
                        ${n.action_taken ? `<span class="badge bg-secondary">Action: ${n.action_taken}</span>` : ''}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function markRead(id) {
    try {
        await fetchAPI(`/notifications/${id}/mark_read/`, { method: 'POST' });
        const notification = allNotifications.find(n => n.id === id);
        if (notification) notification.is_read = true;
        renderNotifications();
        updateNotificationBadge();
    } catch (error) {
        showToast('Failed to mark notification as read', 'danger');
    }
}

async function markAllRead() {
    try {
        await fetchAPI('/notifications/mark_all_read/', { method: 'POST' });
        allNotifications.forEach(n => n.is_read = true);
        renderNotifications();
        updateNotificationBadge();
        showToast('All notifications marked as read', 'success');
    } catch (error) {
        showToast('Failed to mark all as read', 'danger');
    }
}

async function approveAP(apId) {
    try {
        await fetchAPI(`/access-points/${apId}/approve/`, { method: 'POST' });
        showToast('Access point approved', 'success');
        loadNotifications();
    } catch (error) {
        showToast('Failed to approve access point', 'danger');
    }
}

async function rejectAP(apId) {
    try {
        await fetchAPI(`/access-points/${apId}/reject/`, { method: 'POST' });
        showToast('Access point rejected', 'warning');
        loadNotifications();
    } catch (error) {
        showToast('Failed to reject access point', 'danger');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadNotifications();
    
    document.querySelectorAll('[data-filter]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-filter]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            currentTypeFilter = btn.dataset.filter;
            renderNotifications();
        });
    });
    
    document.getElementById('filter-unread').addEventListener('change', (e) => {
        showUnreadOnly = e.target.value === 'unread';
        renderNotifications();
    });
    
    document.getElementById('mark-all-read-btn').addEventListener('click', markAllRead);
    
    setInterval(loadNotifications, 30000);
});
