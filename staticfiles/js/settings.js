let allThresholds = [];
let allPoliciesForThreshold = [];

async function loadThresholds() {
    try {
        const thresholds = await fetchAPI('/bandwidth-thresholds/');
        allThresholds = thresholds;
        renderThresholds();
    } catch (error) {
        console.error('Error loading thresholds:', error);
    }
}

async function loadPoliciesForThreshold() {
    try {
        const policies = await fetchAPI('/policies/');
        allPoliciesForThreshold = policies;
        
        const select = document.getElementById('threshold-policy');
        select.innerHTML = '<option value="">All Policies</option>';
        policies.forEach(p => {
            select.innerHTML += `<option value="${p.id}">${p.name}</option>`;
        });
    } catch (error) {
        console.error('Error loading policies:', error);
    }
}

function renderThresholds() {
    const tbody = document.getElementById('thresholds-table');
    
    if (allThresholds.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-muted">No bandwidth thresholds configured</td></tr>';
        return;
    }
    
    tbody.innerHTML = allThresholds.map(t => `
        <tr>
            <td>${t.name}</td>
            <td>${t.threshold_mbps} Mbps</td>
            <td><span class="badge ${t.action === 'limit' ? 'bg-warning' : t.action === 'disconnect' ? 'bg-danger' : 'bg-info'}">${t.action}</span></td>
            <td>${t.action === 'limit' && t.limit_to_mbps ? t.limit_to_mbps + ' Mbps' : '-'}</td>
            <td>${t.policy_name || 'All'}</td>
            <td>
                <span class="badge ${t.is_active ? 'bg-success' : 'bg-secondary'}">${t.is_active ? 'Active' : 'Inactive'}</span>
            </td>
            <td>
                <button class="btn btn-sm btn-outline-danger" onclick="deleteThreshold(${t.id})">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

document.getElementById('threshold-action').addEventListener('change', (e) => {
    const limitGroup = document.getElementById('limit-to-group');
    limitGroup.style.display = e.target.value === 'limit' ? 'block' : 'none';
});

document.getElementById('save-threshold-btn').addEventListener('click', async () => {
    const data = {
        name: document.getElementById('threshold-name').value,
        threshold_mbps: parseInt(document.getElementById('threshold-value').value),
        action: document.getElementById('threshold-action').value,
        limit_to_mbps: document.getElementById('threshold-action').value === 'limit' ? 
            parseInt(document.getElementById('threshold-limit-to').value) : null,
        applies_to_policy: document.getElementById('threshold-policy').value || null,
        is_active: true
    };
    
    try {
        await fetchAPI('/bandwidth-thresholds/', {
            method: 'POST',
            body: JSON.stringify(data)
        });
        
        bootstrap.Modal.getInstance(document.getElementById('thresholdModal')).hide();
        showToast('Threshold created successfully', 'success');
        loadThresholds();
        
        document.getElementById('threshold-form').reset();
    } catch (error) {
        console.error('Error creating threshold:', error);
        showToast('Failed to create threshold', 'danger');
    }
});

async function deleteThreshold(id) {
    if (confirm('Delete this bandwidth threshold?')) {
        try {
            await fetchAPI(`/bandwidth-thresholds/${id}/`, { method: 'DELETE' });
            showToast('Threshold deleted', 'success');
            loadThresholds();
        } catch (error) {
            showToast('Failed to delete threshold', 'danger');
        }
    }
}

document.addEventListener('DOMContentLoaded', () => {
    loadThresholds();
    loadPoliciesForThreshold();
});
