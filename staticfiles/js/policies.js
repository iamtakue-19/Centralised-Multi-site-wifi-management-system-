let allPolicies = [];

async function loadPolicies() {
    try {
        const policies = await fetchAPI('/policies/');
        allPolicies = policies;
        renderPolicies();
    } catch (error) {
        console.error('Error loading policies:', error);
    }
}

function renderPolicies() {
    const container = document.getElementById('policies-grid');

    if (allPolicies.length === 0) {
        container.innerHTML = `
            <div class="col-12 text-center py-5">
                <i class="bi bi-shield-check display-1 text-muted"></i>
                <h5 class="mt-3">No Policies Created</h5>
                <p class="text-muted">Create your first policy to start managing access points.</p>
                <button class="btn btn-primary"
                        data-bs-toggle="modal"
                        data-bs-target="#policyModal"
                        onclick="openPolicyModal()">
                    <i class="bi bi-plus-lg me-1"></i>Create Policy
                </button>
            </div>
        `;
        return;
    }

    container.innerHTML = allPolicies.map(p => `
        <div class="col-md-6 col-xl-4">
            <div class="policy-card">
                <div class="policy-header">
                    <div>
                        <div class="policy-title">${p.name}</div>
                    </div>

                    <div class="dropdown">
                        <button class="btn btn-sm btn-link" data-bs-toggle="dropdown">
                            <i class="bi bi-three-dots-vertical"></i>
                        </button>

                        <ul class="dropdown-menu dropdown-menu-end">
                            <li>
                                <a class="dropdown-item"
                                   href="#"
                                   onclick="editPolicy(${p.id})">
                                    <i class="bi bi-pencil me-2"></i>Edit
                                </a>
                            </li>

                            <li><hr class="dropdown-divider"></li>

                            <li>
                                <a class="dropdown-item text-danger"
                                   href="#"
                                   onclick="deletePolicy(${p.id})">
                                    <i class="bi bi-trash me-2"></i>Delete
                                </a>
                            </li>
                        </ul>
                    </div>
                </div>

                <p class="text-muted small mb-3">
                    ${p.description || 'No description'}
                </p>

                <div class="mb-3">
                    ${p.bandwidth_limit_enabled
                        ? `
                            <span class="policy-badge ms-1">
                                <i class="bi bi-speedometer2 me-1"></i>
                                ${p.bandwidth_limit_mbps} Mbps
                            </span>
                        `
                        : ''
                    }
                </div>

                <div class="mb-2">
                    <small class="text-muted">SSIDs:</small>

                    <div class="d-flex flex-wrap gap-1 mt-1">
                        ${p.ssids && p.ssids.length > 0
                            ? p.ssids.map(s => `
                                <span class="badge bg-light text-dark">
                                    ${s.ssid_name}
                                </span>
                            `).join('')
                            : '<span class="text-muted">None configured</span>'
                        }
                    </div>
                </div>

                <div class="policy-stats">
                    <div class="policy-stat">
                        <i class="bi bi-router"></i>
                        <span>${p.ap_count || 0} APs</span>
                    </div>

                    <div class="policy-stat">
                        <i class="bi bi-clock"></i>
                        <span>${p.reporting_interval}s interval</span>
                    </div>
                </div>
            </div>
        </div>
    `).join('');
}

function openPolicyModal(policy = null) {

    document.getElementById('policyModalTitle').textContent =
        policy ? 'Edit Policy' : 'Create Policy';

    document.getElementById('policy-id').value =
        policy ? policy.id : '';

    document.getElementById('policy-name').value =
        policy ? policy.name : '';

    document.getElementById('policy-description').value =
        policy ? policy.description : '';

    document.getElementById('policy-bandwidth-enabled').checked =
        policy ? policy.bandwidth_limit_enabled : false;

    document.getElementById('policy-bandwidth-limit').value =
        policy ? policy.bandwidth_limit_mbps : 100;

    document.getElementById('policy-reporting-interval').value =
        policy ? policy.reporting_interval : 30;

    document.getElementById('policy-bandwidth-limit').disabled =
        !(policy?.bandwidth_limit_enabled);

    const ssidContainer = document.getElementById('ssid-configs');

    ssidContainer.innerHTML = '';

    if (policy && policy.ssids && policy.ssids.length > 0) {
        policy.ssids.forEach(s => addSSIDConfig(s));
    } else {
        addSSIDConfig();
    }
}

function addSSIDConfig(ssid = null) {

    const container = document.getElementById('ssid-configs');

    const item = document.createElement('div');

    item.className = 'ssid-config-item card card-body mb-2';

    item.innerHTML = `
        <div class="row">

            <div class="col-md-5">
                <input type="text"
                       class="form-control ssid-name"
                       placeholder="SSID Name"
                       value="${ssid?.ssid_name || ''}">
            </div>

            <div class="col-md-4">
                <input type="number"
                       class="form-control ssid-vlan"
                       placeholder="VLAN ID"
                       value="${ssid?.vlan_id || ''}">
            </div>

            <div class="col-md-3">
                <button type="button"
                        class="btn btn-outline-danger btn-remove-ssid w-100">
                    <i class="bi bi-trash"></i>
                </button>
            </div>

        </div>
    `;

    container.appendChild(item);

    item.querySelector('.btn-remove-ssid').addEventListener('click', () => {

        if (container.children.length > 1) {
            item.remove();
        }
    });
}

document.getElementById('add-ssid-btn')
    .addEventListener('click', () => addSSIDConfig());

document.getElementById('policy-bandwidth-enabled')
    .addEventListener('change', (e) => {

        document.getElementById('policy-bandwidth-limit').disabled =
            !e.target.checked;
    });

document.getElementById('save-policy-btn')
    .addEventListener('click', async () => {

        const id = document.getElementById('policy-id').value;

        const ssids = [];

        document.querySelectorAll('.ssid-config-item').forEach(item => {

            const ssidName =
                item.querySelector('.ssid-name').value.trim();

            if (ssidName) {

                ssids.push({
                    ssid_name: ssidName,
                    vlan_id: parseInt(
                        item.querySelector('.ssid-vlan').value
                    ) || 1,

                    security_mode: 'wpa2-psk',
                    password: 'password123',

                    enabled: true,
                    hidden: false,
                    max_clients: 100
                });
            }
        });

        const data = {

            name: document.getElementById('policy-name').value,

            description:
                document.getElementById('policy-description').value,

            policy_type: 'enterprise',

            reporting_interval:
                parseInt(
                    document.getElementById(
                        'policy-reporting-interval'
                    ).value
                ) || 30,

            bandwidth_limit_enabled:
                document.getElementById(
                    'policy-bandwidth-enabled'
                ).checked,

            bandwidth_limit_mbps:
                parseInt(
                    document.getElementById(
                        'policy-bandwidth-limit'
                    ).value
                ) || 100,

            rogue_detection: true,
            load_balancing: true,
            client_isolation: false,

            ssids: ssids
        };

        try {

            if (id) {

                await fetchAPI(`/policies/${id}/`, {
                    method: 'PUT',
                    body: JSON.stringify(data)
                });

                showToast('Policy updated successfully', 'success');

            } else {

                await fetchAPI('/policies/', {
                    method: 'POST',
                    body: JSON.stringify(data)
                });

                showToast('Policy created successfully', 'success');
            }

            bootstrap.Modal
                .getInstance(document.getElementById('policyModal'))
                .hide();

            loadPolicies();

        } catch (error) {

            console.error('Error saving policy:', error);

            showToast('Failed to save policy', 'danger');
        }
    });

async function editPolicy(id) {

    const policy = allPolicies.find(p => p.id === id);

    if (policy) {

        openPolicyModal(policy);

        new bootstrap.Modal(
            document.getElementById('policyModal')
        ).show();
    }
}

async function deletePolicy(id) {

    if (confirm('Are you sure you want to delete this policy?')) {

        try {

            await fetchAPI(`/policies/${id}/`, {
                method: 'DELETE'
            });

            showToast('Policy deleted', 'success');

            loadPolicies();

        } catch (error) {

            showToast('Failed to delete policy', 'danger');
        }
    }
}

document.addEventListener('DOMContentLoaded', loadPolicies);