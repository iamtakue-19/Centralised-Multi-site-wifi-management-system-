let allClients = [];
let clientBandwidthChart = null;

async function loadClients() {
    try {
        const clients = await fetchAPI('/clients/');
        allClients = clients;
        renderClients();
        await loadAPsForFilter();
    } catch (error) {
        console.error('Error loading clients:', error);
    }
}

async function loadAPsForFilter() {
    try {
        const aps = await fetchAPI('/access-points/');
        const select = document.getElementById('filter-ap');
        select.innerHTML = '<option value="">All Access Points</option>';
        aps.forEach(ap => {
            select.innerHTML += `<option value="${ap.id}">${ap.hostname || ap.mac_address}</option>`;
        });
    } catch (error) {
        console.error('Error loading APs for filter:', error);
    }
}

function renderClients() {
    const tbody = document.getElementById('clients-table');
    const countBadge = document.getElementById('client-count');
    const searchTerm = document.getElementById('client-search').value.toLowerCase();
    const filterAP = document.getElementById('filter-ap').value;
    
    let filteredClients = allClients;
    
    if (searchTerm) {
        filteredClients = filteredClients.filter(c =>
            c.mac_address.toLowerCase().includes(searchTerm) ||
            (c.ip_address && c.ip_address.includes(searchTerm)) ||
            c.hostname.toLowerCase().includes(searchTerm)
        );
    }
    
    if (filterAP) {
        filteredClients = filteredClients.filter(c => c.access_point === parseInt(filterAP));
    }
    
    countBadge.textContent = `${filteredClients.length} clients connected`;
    
    if (filteredClients.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="text-center py-4 text-muted">No clients found</td></tr>';
        return;
    }
    
    tbody.innerHTML = filteredClients.map(c => `
        <tr>
            <td><code>${c.mac_address}</code></td>
            <td>${c.ip_address || '-'}</td>
            <td>${c.hostname || '-'}</td>
            <td>${c.access_point_name || 'AP ' + c.access_point}</td>
            <td>${c.ssid || '-'}</td>
            <td>${getSignalIndicator(c.signal_strength)} ${c.signal_strength}dBm</td>
            <td>
                <span class="${c.current_bandwidth > 50 ? 'text-warning fw-bold' : ''}">${c.current_bandwidth.toFixed(1)} Mbps</span>
            </td>
            <td>
                ${c.bandwidth_limited ? 
                    `<span class="badge bg-warning">Limited (${c.bandwidth_limit_mbps} Mbps)</span>` : 
                    '<span class="badge bg-success">Normal</span>'}
            </td>
            <td>
                <button class="btn btn-sm btn-outline-primary" onclick="showClientDetail(${c.id})">
                    <i class="bi bi-eye"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

async function showClientDetail(clientId) {
    try {
        const client = await fetchAPI(`/clients/${clientId}/`);
        
        document.getElementById('client-info').innerHTML = `
            <tr><th>MAC Address</th><td><code>${client.mac_address}</code></td></tr>
            <tr><th>IP Address</th><td>${client.ip_address || '-'}</td></tr>
            <tr><th>Hostname</th><td>${client.hostname || '-'}</td></tr>
            <tr><th>SSID</th><td>${client.ssid}</td></tr>
            <tr><th>Band</th><td>${client.band || '-'}</td></tr>
            <tr><th>Signal</th><td>${getSignalIndicator(client.signal_strength)} ${client.signal_strength} dBm</td></tr>
            <tr><th>Connected</th><td>${timeAgo(client.connected_at)}</td></tr>
            <tr><th>Last Activity</th><td>${timeAgo(client.last_activity)}</td></tr>
            <tr><th>Data TX</th><td>${formatBytes(client.tx_bytes)}</td></tr>
            <tr><th>Data RX</th><td>${formatBytes(client.rx_bytes)}</td></tr>
            ${client.username ? `<tr><th>Username</th><td>${client.username}</td></tr>` : ''}
        `;
        
        document.getElementById('client-limit-enabled').checked = client.bandwidth_limited;
        document.getElementById('client-limit-value').value = client.bandwidth_limit_mbps || '';
        
        document.getElementById('apply-limit-btn').onclick = () => applyBandwidthLimit(clientId);
        
        if (client.applications && client.applications.length > 0) {
            document.getElementById('client-apps').innerHTML = client.applications.map(app => `
                <tr>
                    <td>${app.application_name}</td>
                    <td>${app.category || '-'}</td>
                    <td>${app.current_bandwidth.toFixed(1)} Mbps</td>
                    <td>${formatBytes(app.bytes_sent + app.bytes_received)}</td>
                </tr>
            `).join('');
        } else {
            document.getElementById('client-apps').innerHTML = '<tr><td colspan="4" class="text-center text-muted">No application data</td></tr>';
        }
        
        renderClientBandwidthChart(client);
        
        const modal = new bootstrap.Modal(document.getElementById('clientDetailModal'));
        modal.show();
    } catch (error) {
        console.error('Error loading client details:', error);
        showToast('Failed to load client details', 'danger');
    }
}

function renderClientBandwidthChart(client) {
    const canvas = document.getElementById('client-bandwidth-chart');
    
    if (clientBandwidthChart) {
        clientBandwidthChart.destroy();
    }
    
    if (!client.applications || client.applications.length === 0) {
        return;
    }
    
    const topApps = client.applications.slice(0, 5);
    
    clientBandwidthChart = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: topApps.map(a => a.application_name),
            datasets: [{
                label: 'Bandwidth (Mbps)',
                data: topApps.map(a => a.current_bandwidth),
                backgroundColor: ['#4f46e5', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'],
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}

async function applyBandwidthLimit(clientId) {
    const enabled = document.getElementById('client-limit-enabled').checked;
    const limitValue = document.getElementById('client-limit-value').value;
    
    try {
        if (enabled && limitValue) {
            await fetchAPI(`/clients/${clientId}/limit_bandwidth/`, {
                method: 'POST',
                body: JSON.stringify({ limit_mbps: parseInt(limitValue) })
            });
            showToast('Bandwidth limit applied', 'success');
        } else {
            await fetchAPI(`/clients/${clientId}/remove_limit/`, { method: 'POST' });
            showToast('Bandwidth limit removed', 'success');
        }
        
        bootstrap.Modal.getInstance(document.getElementById('clientDetailModal')).hide();
        loadClients();
    } catch (error) {
        showToast('Failed to update bandwidth limit', 'danger');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadClients();
    
    document.getElementById('client-search').addEventListener('input', renderClients);
    document.getElementById('filter-ap').addEventListener('change', renderClients);
    
    setInterval(loadClients, 30000);
});
