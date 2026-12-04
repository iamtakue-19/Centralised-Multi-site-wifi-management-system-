let currentScanId = null;
let scanInterval = null;

async function loadNetworkInfo() {
    try {
        const info = await fetchAPI('/network-info/');
        const container = document.getElementById('network-info');
        
        let html = '<div class="mb-3"><h6>Detected Interfaces</h6>';
        
        if (info.interfaces && info.interfaces.length > 0) {
            info.interfaces.forEach(iface => {
                html += `
                    <div class="d-flex justify-content-between align-items-center py-2 border-bottom">
                        <span><i class="bi bi-ethernet me-2"></i>${iface.name}</span>
                        <span class="text-muted">${iface.ip} / ${iface.netmask}</span>
                    </div>
                `;
            });
        } else {
            html += '<p class="text-muted">No interfaces detected</p>';
        }
        
        html += '</div>';
        
        if (info.suggested_ranges && info.suggested_ranges.length > 0) {
            html += '<h6>Suggested Scan Ranges</h6>';
            html += '<div class="d-flex flex-wrap gap-2">';
            info.suggested_ranges.forEach(range => {
                html += `<button class="btn btn-sm btn-outline-primary suggested-range" data-range="${range}">${range}</button>`;
            });
            html += '</div>';
        }
        
        container.innerHTML = html;
        
        document.querySelectorAll('.suggested-range').forEach(btn => {
            btn.addEventListener('click', () => {
                document.getElementById('network-range').value = btn.dataset.range;
            });
        });
        
        if (info.suggested_ranges && info.suggested_ranges.length > 0) {
            document.getElementById('network-range').value = info.suggested_ranges[0];
        }
    } catch (error) {
        console.error('Error loading network info:', error);
        document.getElementById('network-info').innerHTML = '<p class="text-danger">Error loading network information</p>';
    }
}

async function loadDiscoveredDevices() {
    try {
        const aps = await fetchAPI('/access-points/');
        const tbody = document.getElementById('discovered-devices');
        const countBadge = document.getElementById('discovered-count');
        
        countBadge.textContent = `${aps.length} devices`;
        
        if (aps.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No devices discovered yet. Start a scan to find access points.</td></tr>';
            return;
        }
        
        tbody.innerHTML = aps.map(ap => `
            <tr>
                <td><code>${ap.mac_address}</code></td>
                <td>${ap.ip_address}</td>
                <td>${ap.hostname || '-'}</td>
                <td><span class="badge bg-secondary">${ap.vendor}</span></td>
                <td>${getStatusBadge(ap.status, ap.is_online)}</td>
                <td>
                    ${ap.status === 'pending' ? `
                        <div class="btn-group btn-group-sm">
                            <button class="btn btn-success" onclick="configureAP(${ap.id})" title="Configure & Approve">
                                <i class="bi bi-check-lg"></i>
                            </button>
                            <button class="btn btn-danger" onclick="rejectAP(${ap.id})" title="Reject">
                                <i class="bi bi-x-lg"></i>
                            </button>
                            <button class="btn btn-warning" onclick="markRogue(${ap.id})" title="Mark as Rogue">
                                <i class="bi bi-exclamation-triangle"></i>
                            </button>
                        </div>
                    ` : `
                        <button class="btn btn-sm btn-outline-primary" onclick="viewAP(${ap.id})">
                            <i class="bi bi-eye"></i> View
                        </button>
                    `}
                </td>
            </tr>
        `).join('');
    } catch (error) {
        console.error('Error loading devices:', error);
    }
}

async function loadPolicies() {
    try {
        const policies = await fetchAPI('/policies/');
        const select = document.getElementById('policy-select');
        
        select.innerHTML = '<option value="">-- Select a Policy --</option>';
        policies.forEach(p => {
            select.innerHTML += `<option value="${p.id}">${p.name}${p.is_default ? ' (Default)' : ''}</option>`;
        });
        
        select.addEventListener('change', () => {
            const policy = policies.find(p => p.id === parseInt(select.value));
            const preview = document.getElementById('policy-preview');
            const details = document.getElementById('policy-details');
            
            if (policy) {
                preview.classList.remove('d-none');
                details.innerHTML = `
                    <p><strong>Security:</strong> ${policy.security_mode}</p>
                    <p><strong>SSIDs:</strong> ${policy.ssid_config.map(s => s.name).join(', ') || 'None configured'}</p>
                    <p><strong>VLANs:</strong> ${policy.vlan_ids.join(', ') || 'None'}</p>
                    <p><strong>Reporting Interval:</strong> ${policy.reporting_interval}s</p>
                `;
            } else {
                preview.classList.add('d-none');
            }
        });
    } catch (error) {
        console.error('Error loading policies:', error);
    }
}

document.getElementById('scan-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const networkRange = document.getElementById('network-range').value;
    const timeout = parseInt(document.getElementById('scan-timeout').value);
    
    if (!networkRange) {
        showToast('Please enter a network range', 'warning');
        return;
    }
    
    try {
        const result = await fetchAPI('/start-discovery/', {
            method: 'POST',
            body: JSON.stringify({ network_range: networkRange, timeout: timeout })
        });
        
        currentScanId = result.scan_id;
        
        document.getElementById('start-scan-btn').classList.add('d-none');
        document.getElementById('cancel-scan-btn').classList.remove('d-none');
        document.getElementById('scan-progress').classList.remove('d-none');
        
        monitorScan();
        
    } catch (error) {
        console.error('Error starting scan:', error);
        showToast('Failed to start scan', 'danger');
    }
});

document.getElementById('cancel-scan-btn').addEventListener('click', async () => {
    if (currentScanId) {
        try {
            await fetchAPI(`/cancel-scan/${currentScanId}/`, { method: 'POST' });
            stopScanMonitoring();
            showToast('Scan cancelled', 'warning');
        } catch (error) {
            console.error('Error cancelling scan:', error);
        }
    }
});

function monitorScan() {
    let progress = 0;
    const timeout = parseInt(document.getElementById('scan-timeout').value);
    const progressBar = document.getElementById('scan-progress-bar');
    const statusText = document.getElementById('scan-status-text');
    
    scanInterval = setInterval(async () => {
        try {
            const status = await fetchAPI(`/scan-status/${currentScanId}/`);
            
            if (status.status === 'completed') {
                stopScanMonitoring();
                showToast(`Scan completed! Found ${status.devices_found} devices, ${status.new_aps_discovered} new APs.`, 'success');
                loadDiscoveredDevices();
            } else if (status.status === 'failed') {
                stopScanMonitoring();
                showToast(`Scan failed: ${status.error_message}`, 'danger');
            } else if (status.status === 'cancelled') {
                stopScanMonitoring();
            } else {
                progress = Math.min(progress + (100 / (timeout / 2)), 95);
                progressBar.style.width = `${progress}%`;
                statusText.textContent = `Scanning network... (${status.devices_found || 0} devices found)`;
            }
        } catch (error) {
            console.error('Error checking scan status:', error);
        }
    }, 2000);
}

function stopScanMonitoring() {
    if (scanInterval) {
        clearInterval(scanInterval);
        scanInterval = null;
    }
    currentScanId = null;
    
    document.getElementById('start-scan-btn').classList.remove('d-none');
    document.getElementById('cancel-scan-btn').classList.add('d-none');
    document.getElementById('scan-progress').classList.add('d-none');
    document.getElementById('scan-progress-bar').style.width = '0%';
}

async function configureAP(apId) {
    document.getElementById('config-ap-id').value = apId;
    const modal = new bootstrap.Modal(document.getElementById('configureApModal'));
    modal.show();
}

document.getElementById('approve-ap-btn').addEventListener('click', async () => {
    const apId = document.getElementById('config-ap-id').value;
    const policyId = document.getElementById('policy-select').value;
    const location = document.getElementById('config-location').value;
    const notes = document.getElementById('config-notes').value;
    
    try {
        if (location || notes) {
            await fetchAPI(`/access-points/${apId}/`, {
                method: 'PATCH',
                body: JSON.stringify({ location, notes })
            });
        }
        
        if (policyId) {
            await fetchAPI(`/access-points/${apId}/assign_policy/`, {
                method: 'POST',
                body: JSON.stringify({ policy_id: parseInt(policyId) })
            });
        }
        
        await fetchAPI(`/access-points/${apId}/approve/`, { method: 'POST' });
        
        bootstrap.Modal.getInstance(document.getElementById('configureApModal')).hide();
        showToast('Access point approved successfully', 'success');
        loadDiscoveredDevices();
    } catch (error) {
        console.error('Error approving AP:', error);
        showToast('Failed to approve access point', 'danger');
    }
});

async function rejectAP(apId) {
    if (confirm('Are you sure you want to reject this access point?')) {
        try {
            await fetchAPI(`/access-points/${apId}/reject/`, { method: 'POST' });
            showToast('Access point rejected', 'warning');
            loadDiscoveredDevices();
        } catch (error) {
            showToast('Failed to reject access point', 'danger');
        }
    }
}

async function markRogue(apId) {
    if (confirm('Are you sure you want to mark this as a rogue access point?')) {
        try {
            await fetchAPI(`/access-points/${apId}/mark_rogue/`, { method: 'POST' });
            showToast('Access point marked as rogue', 'danger');
            loadDiscoveredDevices();
        } catch (error) {
            showToast('Failed to mark access point as rogue', 'danger');
        }
    }
}

function viewAP(apId) {
    window.location.href = `/access-points/?id=${apId}`;
}

document.addEventListener('DOMContentLoaded', () => {
    loadNetworkInfo();
    loadDiscoveredDevices();
    loadPolicies();
});
