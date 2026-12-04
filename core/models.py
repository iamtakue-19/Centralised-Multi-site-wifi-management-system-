from django.db import models
from django.utils import timezone
import json




class WirelessPolicy(models.Model):
    POLICY_TYPES = [
        ('enterprise', 'Enterprise'),
        ('guest', 'Guest'),
        ('iot', 'IoT'),
    ]

    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)

    policy_type = models.CharField(
        max_length=20,
        choices=POLICY_TYPES,
        default='enterprise'
    )

    reporting_interval = models.IntegerField(default=30)

    bandwidth_limit_enabled = models.BooleanField(default=False)
    bandwidth_limit_mbps = models.IntegerField(default=100)

    client_isolation = models.BooleanField(default=False)
    load_balancing = models.BooleanField(default=False)
    rogue_detection = models.BooleanField(default=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name
    
    
    def to_ap_config(self):

        ssids_data = []

        for s in self.ssids.all():

            ssids_data.append({
                "ssid_name": s.ssid_name,
                "vlan_id": s.vlan_id,
                "security_mode": s.security_mode,
                "password": s.password,
                "enabled": s.enabled,
                "hidden": s.hidden,
                "max_clients": s.max_clients
            })

        return {
            "policy_name": self.name,
            "security_mode": "wpa2-psk",
            "reporting_interval": self.reporting_interval,
            "ssids": ssids_data
        }
    
    
    
    
    '''def to_ap_config(self):

        ssid_configs = []

        for ssid in self.ssids.all():

            ssid_configs.append({
                "ssid_name": ssid.ssid_name or "",
                "vlan_id": ssid.vlan_id or 1,
                "security_mode": ssid.security_mode or "wpa2-psk",
                "password": ssid.password or "",
                "hidden": bool(ssid.hidden),
                "enabled": bool(ssid.enabled),
                "max_clients": ssid.max_clients or 100
            })
            
            
            
            
        return {
            "policy_name": self.name,
            "security_mode": "wpa2-psk",
            "reporting_interval": self.reporting_interval,
            "ssids": [
                {
                    "name": ssid.ssid_name,
                    "vlan": ssid.vlan_id,
                    "security_mode": ssid.security_mode,
                    "password": ssid.password
                }
                for ssid in self.ssids.all()
            ]
        }'''
            
            
       
class SSIDProfile(models.Model):
    SECURITY_MODES = [
        ('open', 'Open'),
        ('wpa2-psk', 'WPA2-PSK'),
        ('wpa2-enterprise', 'WPA2-Enterprise'),
    ]

    policy = models.ForeignKey(
        WirelessPolicy,
        related_name='ssids',
        on_delete=models.CASCADE
    )

    ssid_name = models.CharField(max_length=64)

    enabled = models.BooleanField(default=True)
    hidden = models.BooleanField(default=False)

    vlan_id = models.IntegerField(default=1)

    security_mode = models.CharField(
        max_length=30,
        choices=SECURITY_MODES,
        default='wpa2-psk'
    )

    password = models.CharField(
        max_length=128,
        blank=True,
        null=True
    )

    radius_server = models.GenericIPAddressField(
        blank=True,
        null=True
    )

    radius_secret = models.CharField(
        max_length=128,
        blank=True,
        null=True
    )

    max_clients = models.IntegerField(default=100)

    def __str__(self):
        return self.ssid_name
    
class APGroup(models.Model):
    name = models.CharField(max_length=100)
    location = models.CharField(max_length=100, blank=True)

    policy = models.ForeignKey(
        WirelessPolicy,
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    def __str__(self):
        return self.name
    
class AccessPoint(models.Model):
    STATUS_CHOICES = [
        ('pending', 'Pending Approval'),
        ('approved', 'Approved'),
        ('rejected', 'Rejected'),
        ('rogue', 'Rogue Device'),
        ('offline', 'Offline'),
    ]
    
    VENDOR_CHOICES = [
        ('cisco', 'Cisco'),
        ('ubiquiti', 'Ubiquiti'),
        ('aruba', 'Aruba/HPE'),
        ('mikrotik', 'MikroTik'),
        ('ruckus', 'Ruckus'),
        ('tp-link', 'TP-Link'),
        ('netgear', 'Netgear'),
        ('meraki', 'Meraki'),
        ('fortinet', 'Fortinet'),
        ('unknown', 'Unknown'),
    ]
    
    mac_address = models.CharField(max_length=17, unique=True, db_index=True)
    hostname = models.CharField(max_length=255, blank=True)
    ip_address = models.GenericIPAddressField()
    vendor = models.CharField(max_length=50, choices=VENDOR_CHOICES, default='unknown')
    model = models.CharField(max_length=100, blank=True)
    software_version = models.CharField(max_length=50, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='pending')
    
    '''policy = models.ForeignKey('Policy', on_delete=models.SET_NULL, null=True, blank=True, related_name='access_points')'''
    
    last_seen = models.DateTimeField(default=timezone.now)
    first_discovered = models.DateTimeField(auto_now_add=True)
    registered_at = models.DateTimeField(null=True, blank=True)
    
    uptime = models.IntegerField(default=0, help_text="Uptime in seconds")
    cpu_usage = models.FloatField(default=0)
    memory_usage = models.FloatField(default=0)
    connected_clients = models.IntegerField(default=0)
    channel_2g = models.IntegerField(null=True, blank=True)
    channel_5g = models.IntegerField(null=True, blank=True)
    tx_power_2g = models.IntegerField(null=True, blank=True)
    tx_power_5g = models.IntegerField(null=True, blank=True)
    
    total_tx_bytes = models.BigIntegerField(default=0)
    total_rx_bytes = models.BigIntegerField(default=0)
    current_throughput = models.FloatField(default=0, help_text="Current throughput in Mbps")
    
    notes = models.TextField(blank=True)
    location = models.CharField(max_length=255, blank=True)
    
    class Meta:
        ordering = ['-last_seen']
        verbose_name = "Access Point"
        verbose_name_plural = "Access Points"
    
    def __str__(self):
        return f"{self.hostname or self.mac_address} ({self.ip_address})"
    
    @property
    def is_online(self):
        return (timezone.now() - self.last_seen).total_seconds() < 120
    
    
    def get_assigned_config(self):

        if not self.assigned_policy:
            return None

        return self.assigned_policy.to_ap_config()
    
    
    '''def get_assigned_config(self):
        if self.assigned_policy:
            return {
                'policy_name': self.assigned_policy.name,
                'ssids': [
                    {
                        'name': ssid.ssid_name,
                        'vlan': ssid.vlan_id,
                        'security': ssid.security_mode,
                    }
                    for ssid in self.assigned_policy.ssids.all()
                ],
                'reporting_interval': self.assigned_policy.reporting_interval,
            }
        return None
    
    def get_assigned_config(self):

        if not self.assigned_policy:
            return None

        ssids = []

        for ssid in self.assigned_policy.ssids.all():
            ssids.append({
                "name": ssid.ssid_name,
                "vlan": ssid.vlan_id,
                "security": ssid.security_mode,
                "password": ssid.password,
                "hidden": ssid.hidden
            })

        return {
            "policy_name": self.assigned_policy.name,
            "policy_type": self.assigned_policy.policy_type,
            "reporting_interval": self.assigned_policy.reporting_interval,
            "bandwidth_limit": self.assigned_policy.bandwidth_limit_mbps,
            "client_isolation": self.assigned_policy.client_isolation,
            "load_balancing": self.assigned_policy.load_balancing,
            "rogue_detection": self.assigned_policy.rogue_detection,
            "ssids": ssids
        }'''
    
    group = models.ForeignKey(
    APGroup,
    on_delete=models.SET_NULL,
    null=True,
    blank=True
    )

    assigned_policy = models.ForeignKey(
        WirelessPolicy,
        on_delete=models.SET_NULL,
        null=True,
        blank=True
    )

    policy_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('applied', 'Applied'),
            ('failed', 'Failed')
        ],
        default='pending'
    )

    last_config_push = models.DateTimeField(
        null=True,
        blank=True
    )

    last_config_ack = models.DateTimeField(
        null=True,
        blank=True
    )


'''class Policy(models.Model):
    SECURITY_MODES = [
        ('open', 'Open'),
        ('wpa2-personal', 'WPA2-Personal'),
        ('wpa2-enterprise', 'WPA2-Enterprise'),
        ('wpa3-personal', 'WPA3-Personal'),
        ('wpa3-enterprise', 'WPA3-Enterprise'),
    ]
    
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)
    is_default = models.BooleanField(default=False)
    
    ssid_config = models.JSONField(default=list, help_text="List of SSID configurations")
    vlan_ids = models.JSONField(default=list, help_text="List of VLAN IDs")
    security_mode = models.CharField(max_length=30, choices=SECURITY_MODES, default='wpa2-enterprise')
    
    bandwidth_limit_enabled = models.BooleanField(default=False)
    bandwidth_limit_mbps = models.IntegerField(default=100, help_text="Per-client bandwidth limit in Mbps")
    
    reporting_interval = models.IntegerField(default=30, help_text="Heartbeat interval in seconds")
    
    radius_enabled = models.BooleanField(default=False)
    radius_server = models.CharField(max_length=255, blank=True)
    radius_port = models.IntegerField(default=1812)
    radius_secret = models.CharField(max_length=255, blank=True)
    
    guest_network_enabled = models.BooleanField(default=False)
    captive_portal_enabled = models.BooleanField(default=False)
    
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['name']
        verbose_name = "Policy"
        verbose_name_plural = "Policies"
    
    def __str__(self):
        return self.name
    
    @property
    def ssid_names(self):
        return [s.get('name', '') for s in self.ssid_config if isinstance(s, dict)]
    
    def to_ap_config(self):
        return {
            'policy_id': self.id,
            'policy_name': self.name,
            'ssid_config': self.ssid_config,
            'vlan_ids': self.vlan_ids,
            'security_mode': self.security_mode,
            'reporting_interval': self.reporting_interval,
            'bandwidth_limit': {
                'enabled': self.bandwidth_limit_enabled,
                'limit_mbps': self.bandwidth_limit_mbps,
            },
            'radius': {
                'enabled': self.radius_enabled,
                'server': self.radius_server,
                'port': self.radius_port,
            } if self.radius_enabled else None,
        }'''


class ConnectedClient(models.Model):
    access_point = models.ForeignKey(AccessPoint, on_delete=models.CASCADE, related_name='clients')
    mac_address = models.CharField(max_length=17, db_index=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    hostname = models.CharField(max_length=255, blank=True)
    
    ssid = models.CharField(max_length=64, blank=True)
    band = models.CharField(max_length=10, blank=True, help_text="2.4GHz or 5GHz")
    signal_strength = models.IntegerField(default=0, help_text="RSSI in dBm")
    
    tx_bytes = models.BigIntegerField(default=0)
    rx_bytes = models.BigIntegerField(default=0)
    current_bandwidth = models.FloatField(default=0, help_text="Current bandwidth in Mbps")
    
    bandwidth_limited = models.BooleanField(default=False)
    bandwidth_limit_mbps = models.IntegerField(null=True, blank=True)
    
    connected_at = models.DateTimeField(default=timezone.now)
    last_activity = models.DateTimeField(default=timezone.now)
    
    username = models.CharField(max_length=255, blank=True, help_text="RADIUS username if authenticated")
    
    class Meta:
        ordering = ['-last_activity']
        unique_together = ['access_point', 'mac_address']
    
    def __str__(self):
        return f"{self.mac_address} on {self.access_point}"


class ClientApplication(models.Model):
    client = models.ForeignKey(ConnectedClient, on_delete=models.CASCADE, related_name='applications')
    application_name = models.CharField(max_length=100)
    category = models.CharField(max_length=50, blank=True)
    
    bytes_sent = models.BigIntegerField(default=0)
    bytes_received = models.BigIntegerField(default=0)
    current_bandwidth = models.FloatField(default=0)
    
    first_seen = models.DateTimeField(auto_now_add=True)
    last_seen = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['-current_bandwidth']
        unique_together = ['client', 'application_name']
    
    def __str__(self):
        return f"{self.application_name} - {self.client.mac_address}"


class Notification(models.Model):
    TYPE_CHOICES = [
        ('new_ap', 'New AP Discovered'),
        ('ap_offline', 'AP Went Offline'),
        ('ap_online', 'AP Came Online'),
        ('high_bandwidth', 'High Bandwidth Usage'),
        ('rogue_ap', 'Rogue AP Detected'),
        ('auth_failure', 'Authentication Failure'),
        ('config_change', 'Configuration Changed'),
        ('system', 'System Notification'),
    ]
    
    SEVERITY_CHOICES = [
        ('info', 'Info'),
        ('warning', 'Warning'),
        ('critical', 'Critical'),
    ]
    
    notification_type = models.CharField(max_length=30, choices=TYPE_CHOICES)
    severity = models.CharField(max_length=20, choices=SEVERITY_CHOICES, default='info')
    title = models.CharField(max_length=255)
    message = models.TextField()
    
    access_point = models.ForeignKey(AccessPoint, on_delete=models.CASCADE, null=True, blank=True, related_name='notifications')
    
    is_read = models.BooleanField(default=False)
    is_dismissed = models.BooleanField(default=False)
    
    action_taken = models.CharField(max_length=50, blank=True)
    action_taken_at = models.DateTimeField(null=True, blank=True)
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['-created_at']
    
    def __str__(self):
        return f"{self.notification_type}: {self.title}"


class BandwidthThreshold(models.Model):
    name = models.CharField(max_length=100)
    threshold_mbps = models.IntegerField(help_text="Bandwidth threshold in Mbps")
    action = models.CharField(max_length=50, choices=[
        ('notify', 'Notify Only'),
        ('limit', 'Limit Bandwidth'),
        ('disconnect', 'Disconnect Client'),
    ], default='notify')
    limit_to_mbps = models.IntegerField(null=True, blank=True, help_text="Limit bandwidth to this value when exceeded")
    is_active = models.BooleanField(default=True)
    
    #changes made here
    applies_to_policy = models.ForeignKey(WirelessPolicy, on_delete=models.CASCADE, null=True, blank=True, related_name='bandwidth_thresholds')
    
    created_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        ordering = ['threshold_mbps']
    
    def __str__(self):
        return f"{self.name} ({self.threshold_mbps} Mbps)"


class DiscoveryScan(models.Model):
    STATUS_CHOICES = [
        ('running', 'Running'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
        ('cancelled', 'Cancelled'),
    ]
    
    network_range = models.CharField(max_length=50, help_text="CIDR notation e.g., 192.168.1.0/24")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='running')
    
    started_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    timeout_seconds = models.IntegerField(default=60)
    
    devices_found = models.IntegerField(default=0)
    new_aps_discovered = models.IntegerField(default=0)
    
    error_message = models.TextField(blank=True)
    
    class Meta:
        ordering = ['-started_at']
    
    def __str__(self):
        return f"Scan {self.network_range} - {self.status}"


class APMetricHistory(models.Model):
    access_point = models.ForeignKey(AccessPoint, on_delete=models.CASCADE, related_name='metric_history')
    timestamp = models.DateTimeField(default=timezone.now)
    
    cpu_usage = models.FloatField(default=0)
    memory_usage = models.FloatField(default=0)
    connected_clients = models.IntegerField(default=0)
    throughput_mbps = models.FloatField(default=0)
    tx_bytes = models.BigIntegerField(default=0)
    rx_bytes = models.BigIntegerField(default=0)
    
    class Meta:
        ordering = ['-timestamp']
        indexes = [
            models.Index(fields=['access_point', 'timestamp']),
        ]
    
    def __str__(self):
        return f"{self.access_point} at {self.timestamp}"
