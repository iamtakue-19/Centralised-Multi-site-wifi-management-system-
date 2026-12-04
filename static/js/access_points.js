let allAPs = [];
let currentFilter = 'all';
let metricsChart = null;

function formatNumber(value, decimals = 1) {
    if (value === null || value === undefined || isNaN(value)) {
        return (0).toFixed(decimals);
    }

    return Number(value).toFixed(decimals);
}

async function loadAccessPoints() {
    try {
        const aps = await fetchAPI('/access-points/');
        allAPs = aps;
        renderAPs();

    } catch (error) {
        console.error('Error loading access points:', error);

        document.getElementById('ap-grid').innerHTML = `
            <div class="col-12 text-center py-5 text-danger">
                Error loading access points
            </div>
        `;
    }
}

function renderAPs() {

    const container = document.getElementById('ap-grid');

    const searchTerm =
        document.getElementById('ap-search')
        .value
        .toLowerCase();

    let filteredAPs = allAPs;

    if (currentFilter !== 'all') {

        filteredAPs = filteredAPs.filter(ap => {

            if (currentFilter === 'offline') {
                return !ap.is_online && ap.status === 'approved';
            }

            return ap.status === currentFilter;
        });
    }

    if (searchTerm) {

        filteredAPs = filteredAPs.filter(ap =>

            (ap.hostname || '')
                .toLowerCase()
                .includes(searchTerm)

            ||

            (ap.mac_address || '')
                .toLowerCase()
                .includes(searchTerm)

            ||

            (ap.ip_address || '')
                .includes(searchTerm)
        );
    }

    if (filteredAPs.length === 0) {

        container.innerHTML = `
            <div class="col-12 text-center py-5 text-muted">
                No access points found
            </div>
        `;

        return;
    }

    container.innerHTML = filteredAPs.map(ap => {

        const isOnline = ap.is_online;

        const iconBg =
            isOnline ? 'bg-success' : 'bg-secondary';

        return `
            <div class="col-md-6 col-xl-4">

                <div class="ap-card"
                     onclick="showAPDetail(${ap.id})">

                    <div class="ap-card-header">

                        <div class="ap-card-icon ${iconBg} text-white">
                            <i class="bi bi-router"></i>
                        </div>

                        ${getStatusBadge(ap.status, isOnline)}

                    </div>

                    <div class="ap-card-title">
                        ${ap.hostname || 'Unnamed AP'}
                    </div>

                    <div class="ap-card-subtitle">
                        ${ap.ip_address || '-'} |
                        ${ap.mac_address || '-'}
                    </div>

                    <div class="d-flex gap-2 mt-2">

                        <span class="badge bg-light text-dark">
                            ${ap.vendor || 'Unknown'}
                        </span>

                        ${ap.policy_name
                            ? `<span class="badge bg-primary">${ap.policy_name}</span>`
                            : ''
                        }

                    </div>

                    <div class="ap-card-stats">

                        <div class="ap-card-stat">
                            <div class="ap-card-stat-value">
                                ${ap.connected_clients || 0}
                            </div>

                            <div class="ap-card-stat-label">
                                Clients
                            </div>
                        </div>

                        <div class="ap-card-stat">
                            <div class="ap-card-stat-value">
                                ${formatNumber(ap.current_throughput, 1)}
                            </div>

                            <div class="ap-card-stat-label">
                                Mbps
                            </div>
                        </div>

                        <div class="ap-card-stat">
                            <div class="ap-card-stat-value">
                                ${formatNumber(ap.cpu_usage, 0)}%
                            </div>

                            <div class="ap-card-stat-label">
                                CPU
                            </div>
                        </div>

                        <div class="ap-card-stat">
                            <div class="ap-card-stat-value">
                                ${formatNumber(ap.memory_usage, 0)}%
                            </div>

                            <div class="ap-card-stat-label">
                                Memory
                            </div>
                        </div>

                    </div>
                </div>
            </div>
        `;
    }).join('');
}

async function showAPDetail(apId) {

    try {

        const ap =
            await fetchAPI(`/access-points/${apId}/`);

        console.log('AP DETAILS:', ap);

        document.getElementById('ap-info').innerHTML = `

            <table class="table table-sm mb-0">

                <tr>
                    <th>Hostname</th>
                    <td>${ap.hostname || '-'}</td>
                </tr>

                <tr>
                    <th>MAC Address</th>
                    <td><code>${ap.mac_address || '-'}</code></td>
                </tr>

                <tr>
                    <th>IP Address</th>
                    <td>${ap.ip_address || '-'}</td>
                </tr>

                <tr>
                    <th>Vendor</th>
                    <td>${ap.vendor || '-'}</td>
                </tr>

                <tr>
                    <th>Model</th>
                    <td>${ap.model || '-'}</td>
                </tr>

                <tr>
                    <th>Software</th>
                    <td>${ap.software_version || '-'}</td>
                </tr>

                <tr>
                    <th>Location</th>
                    <td>${ap.location || '-'}</td>
                </tr>

                <tr>
                    <th>Uptime</th>
                    <td>${formatUptime(ap.uptime)}</td>
                </tr>

                <tr>
                    <th>Last Seen</th>
                    <td>${timeAgo(ap.last_seen)}</td>
                </tr>

            </table>
        `;

        document.getElementById('metric-cpu').textContent =
            `${formatNumber(ap.cpu_usage, 1)}%`;

        document.getElementById('metric-memory').textContent =
            `${formatNumber(ap.memory_usage, 1)}%`;

        document.getElementById('metric-throughput').textContent =
            `${formatNumber(ap.current_throughput, 1)} Mbps`;

        document.getElementById('metric-clients').textContent =
            ap.connected_clients || 0;

        document.getElementById('ap-actions').innerHTML = `

            <div class="d-grid gap-2">

                ${ap.status === 'pending'
                    ? `
                        <button class="btn btn-success"
                                onclick="approveAP(${ap.id})">

                            <i class="bi bi-check-lg me-1"></i>
                            Approve
                        </button>
                    `
                    : ''
                }

                <button class="btn btn-outline-primary"
                        onclick="openAssignPolicyModal(${ap.id})">

                    <i class="bi bi-shield-check me-1"></i>
                    Assign Policy
                </button>

                ${ap.status !== 'rogue'
                    ? `
                        <button class="btn btn-outline-danger"
                                onclick="markAPRogue(${ap.id})">

                            <i class="bi bi-exclamation-triangle me-1"></i>
                            Mark as Rogue
                        </button>
                    `
                    : ''
                }

            </div>
        `;

        if (
            ap.clients &&
            Array.isArray(ap.clients) &&
            ap.clients.length > 0
        ) {

            document.getElementById('ap-clients-list').innerHTML =
                ap.clients.map(c => `

                    <tr>

                        <td>
                            <code>${c.mac_address || '-'}</code>
                        </td>

                        <td>
                            ${c.ip_address || '-'}
                        </td>

                        <td>
                            ${c.hostname || '-'}
                        </td>

                        <td>
                            ${c.ssid || '-'}
                        </td>

                        <td>
                            ${getSignalIndicator(c.signal_strength)}
                            ${c.signal_strength}dBm
                        </td>

                        <td>
                            ${formatNumber(c.current_bandwidth, 1)} Mbps
                        </td>

                    </tr>

                `).join('');

        } else {

            document.getElementById('ap-clients-list').innerHTML = `
                <tr>
                    <td colspan="6"
                        class="text-center text-muted">

                        No clients connected
                    </td>
                </tr>
            `;
        }

        /*
        ===============================
        POLICY CONFIG SECTION
        ===============================
        */

        if (ap.policy_config) {

            console.log('Policy Config:', ap.policy_config);

            const ssids =
                Array.isArray(ap.policy_config.ssids)
                    ? ap.policy_config.ssids
                    : [];

            let ssidHtml = '';

            if (ssids.length > 0) {

                ssidHtml = ssids.map(s => `

                    <li>
                        ${s.ssid_name || 'Unnamed SSID'}
                        (VLAN ${s.vlan_id || 1})
                    </li>

                `).join('');

            } else {

                ssidHtml = `
                    <li>No SSIDs configured</li>
                `;
            }

            document.getElementById('ap-config-info').innerHTML = `

                <div class="card card-body bg-light">

                    <h6>
                        ${ap.policy_config.policy_name || 'Unnamed Policy'}
                    </h6>

                    <p class="mb-2">
                        <strong>Security:</strong>
                        ${ap.policy_config.security_mode || 'N/A'}
                    </p>

                    <p class="mb-2">
                        <strong>SSIDs:</strong>
                    </p>

                    <ul>
                        ${ssidHtml}
                    </ul>

                    <p class="mb-0">
                        <strong>Reporting Interval:</strong>
                        ${ap.policy_config.reporting_interval || 30}s
                    </p>

                </div>
            `;

        } else {

            document.getElementById('ap-config-info').innerHTML = `
                <p class="text-muted">
                    No policy assigned
                </p>
            `;
        }

        await loadAPMetrics(apId);

        const modal = new bootstrap.Modal(
            document.getElementById('apDetailModal')
        );

        modal.show();

    } catch (error) {

        console.error('Error loading AP details:', error);

        showToast(
            'Failed to load AP details',
            'danger'
        );
    }
}

async function loadAPMetrics(apId) {

    try {

        const metrics =
            await fetchAPI(`/access-points/${apId}/metrics/?hours=6`);

        const canvas =
            document.getElementById('ap-metrics-chart');

        if (metricsChart) {
            metricsChart.destroy();
        }

        if (!metrics || metrics.length === 0) {
            return;
        }

        metricsChart = new Chart(canvas, {

            type: 'line',

            data: {

                labels: metrics.map(m =>
                    new Date(m.timestamp)
                    .toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit'
                    })
                ),

                datasets: [

                    {
                        label: 'CPU %',
                        data: metrics.map(m => m.cpu_usage),
                        borderColor: '#4f46e5',
                        tension: 0.4,
                        fill: false
                    },

                    {
                        label: 'Memory %',
                        data: metrics.map(m => m.memory_usage),
                        borderColor: '#10b981',
                        tension: 0.4,
                        fill: false
                    },

                    {
                        label: 'Throughput (Mbps)',
                        data: metrics.map(m => m.throughput_mbps),
                        borderColor: '#f59e0b',
                        tension: 0.4,
                        fill: false
                    }
                ]
            },

            options: {

                responsive: true,

                maintainAspectRatio: false,

                plugins: {
                    legend: {
                        position: 'top'
                    }
                },

                scales: {
                    y: {
                        beginAtZero: true
                    }
                }
            }
        });

    } catch (error) {

        console.error(
            'Error loading metrics:',
            error
        );
    }
}

async function approveAP(apId) {

    try {

        await fetchAPI(
            `/access-points/${apId}/approve/`,
            { method: 'POST' }
        );

        showToast(
            'Access point approved',
            'success'
        );

        bootstrap.Modal
            .getInstance(
                document.getElementById('apDetailModal')
            )
            .hide();

        loadAccessPoints();

    } catch (error) {

        showToast(
            'Failed to approve AP',
            'danger'
        );
    }
}

async function markAPRogue(apId) {

    if (
        confirm(
            'Mark this access point as rogue?'
        )
    ) {

        try {

            await fetchAPI(
                `/access-points/${apId}/mark_rogue/`,
                { method: 'POST' }
            );

            showToast(
                'Access point marked as rogue',
                'warning'
            );

            bootstrap.Modal
                .getInstance(
                    document.getElementById('apDetailModal')
                )
                .hide();

            loadAccessPoints();

        } catch (error) {

            showToast(
                'Failed to mark AP as rogue',
                'danger'
            );
        }
    }
}

document.addEventListener(
    'DOMContentLoaded',
    () => {

        loadAccessPoints();

        document
            .querySelectorAll('[data-filter]')
            .forEach(btn => {

                btn.addEventListener('click', () => {

                    document
                        .querySelectorAll('[data-filter]')
                        .forEach(b =>
                            b.classList.remove('active')
                        );

                    btn.classList.add('active');

                    currentFilter =
                        btn.dataset.filter;

                    renderAPs();
                });
            });

        document
            .getElementById('ap-search')
            .addEventListener(
                'input',
                renderAPs
            );

        setInterval(
            loadAccessPoints,
            30000
        );
    }
);

let selectedAPId = null;

async function openAssignPolicyModal(apId) {

    selectedAPId = apId;

    try {

        const policies =
            await fetchAPI('/policies/');

        const select =
            document.getElementById('policySelect');

        if (!policies.length) {

            select.innerHTML =
                '<option>No policies available</option>';

            return;
        }

        select.innerHTML = policies.map(p => `
            <option value="${p.id}">
                ${p.name}
            </option>
        `).join('');

        const modal = new bootstrap.Modal(
            document.getElementById('assignPolicyModal')
        );

        modal.show();

    } catch (error) {

        console.error(error);

        showToast(
            'Failed to load policies',
            'danger'
        );
    }
}

async function submitAssignPolicy() {

    const policyId =
        document.getElementById('policySelect').value;

    if (!policyId) {

        showToast(
            'Please select a policy',
            'warning'
        );

        return;
    }

    try {

        await fetchAPI(
            `/access-points/${selectedAPId}/assign_policy/`,
            {
                method: 'POST',
                body: JSON.stringify({
                    policy_id: policyId
                })
            }
        );

        showToast(
            'Policy assigned successfully',
            'success'
        );

        bootstrap.Modal
            .getInstance(
                document.getElementById('assignPolicyModal')
            )
            .hide();

        bootstrap.Modal
            .getInstance(
                document.getElementById('apDetailModal')
            )
            .hide();

        loadAccessPoints();

    } catch (error) {

        console.error(error);

        showToast(
            'Failed to assign policy',
            'danger'
        );
    }
}