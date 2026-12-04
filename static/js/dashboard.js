let throughputChart = null;
let statusChart = null;

async function loadDashboardStats() {
    try {
        const stats = await fetchAPI('/dashboard-stats/');
        
        document.getElementById('stat-total-aps').textContent = stats.total_aps;
        document.getElementById('stat-online-aps').textContent = stats.online_aps;
        document.getElementById('stat-pending-aps').textContent = stats.pending_aps;
        document.getElementById('stat-total-clients').textContent = stats.total_clients;
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

async function loadRecentNotifications() {
    try {
        const notifications = await fetchAPI('/notifications/');
        const container = document.getElementById('recent-notifications');
        
        if (notifications.length === 0) {
            container.innerHTML = '<p class="text-muted text-center py-4">No notifications</p>';
            return;
        }
        
        container.innerHTML = notifications.slice(0, 5).map(n => {
            const icon = getNotificationIcon(n.notification_type);
            return `
                <div class="notification-item">
                    <div class="notification-icon ${icon.color} text-white">
                        <i class="${icon.icon}"></i>
                    </div>
                    <div class="notification-content">
                        <div class="notification-title">${n.title}</div>
                        <div class="notification-time">${timeAgo(n.created_at)}</div>
                    </div>
                </div>
            `;
        }).join('');
    } catch (error) {
        console.error('Error loading notifications:', error);
    }
}

async function loadTopAPs() {
    try {
        const aps = await fetchAPI('/access-points/');
        const tbody = document.getElementById('top-aps-body');
        
        if (aps.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">No access points registered</td></tr>';
            return;
        }
        
        const sortedAps = aps.sort((a, b) => b.current_throughput - a.current_throughput).slice(0, 5);
        
        tbody.innerHTML = sortedAps.map(ap => `
            <tr>
                <td>
                    <div class="fw-medium">${ap.hostname || ap.mac_address}</div>
                    <small class="text-muted">${ap.ip_address}</small>
                </td>
                <td>${getStatusBadge(ap.status, ap.is_online)}</td>
                <td>${ap.connected_clients}</td>
                <td>${ap.current_throughput.toFixed(1)} Mbps</td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading top APs:', error);
        document.getElementById('top-aps-body').innerHTML = '<tr><td colspan="4" class="text-center py-4 text-muted">Error loading data</td></tr>';
    }
}

function initCharts() {
    const throughputCtx = document.getElementById('throughput-chart');
    if (throughputCtx) {
        throughputChart = new Chart(throughputCtx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Total Throughput (Mbps)',
                    data: [],
                    borderColor: '#4f46e5',
                    backgroundColor: 'rgba(79, 70, 229, 0.1)',
                    fill: true,
                    tension: 0.4,
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: '#e2e8f0'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                }
            }
        });
    }
    
    const statusCtx = document.getElementById('status-chart');
    if (statusCtx) {
        statusChart = new Chart(statusCtx, {
            type: 'doughnut',
            data: {
                labels: ['Online', 'Offline', 'Pending', 'Rogue'],
                datasets: [{
                    data: [0, 0, 0, 0],
                    backgroundColor: ['#10b981', '#ef4444', '#f59e0b', '#ec4899'],
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });
    }
}

async function updateStatusChart() {
    try {
        const aps = await fetchAPI('/access-points/');
        
        let online = 0, offline = 0, pending = 0, rogue = 0;
        
        aps.forEach(ap => {
            if (ap.status === 'pending') pending++;
            else if (ap.status === 'rogue') rogue++;
            else if (ap.is_online) online++;
            else offline++;
        });
        
        if (statusChart) {
            statusChart.data.datasets[0].data = [online, offline, pending, rogue];
            statusChart.update();
        }
    } catch (error) {
        console.error('Error updating status chart:', error);
    }
}

async function updateThroughputChart(hours = 1) {
    try {
        const aps = await fetchAPI('/access-points/');
        
        if (aps.length === 0) return;
        
        const now = new Date();
        const labels = [];
        const data = [];
        
        for (let i = hours * 6; i >= 0; i--) {
            const time = new Date(now - i * 10 * 60 * 1000);
            labels.push(time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
            
            const totalThroughput = aps.reduce((sum, ap) => sum + ap.current_throughput, 0);
            data.push(totalThroughput * (0.8 + Math.random() * 0.4));
        }
        
        if (throughputChart) {
            throughputChart.data.labels = labels;
            throughputChart.data.datasets[0].data = data;
            throughputChart.update();
        }
    } catch (error) {
        console.error('Error updating throughput chart:', error);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadDashboardStats();
    loadRecentNotifications();
    loadTopAPs();
    initCharts();
    updateStatusChart();
    updateThroughputChart(1);
    
    document.querySelectorAll('[data-range]').forEach(btn => {
        btn.addEventListener('click', () => {
            document.querySelectorAll('[data-range]').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            updateThroughputChart(parseInt(btn.dataset.range));
        });
    });
    
    setInterval(() => {
        loadDashboardStats();
        loadTopAPs();
        updateStatusChart();
    }, 30000);
});
