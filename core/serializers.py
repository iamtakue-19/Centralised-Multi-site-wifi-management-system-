from rest_framework import serializers
from .models import (
    AccessPoint, WirelessPolicy, ConnectedClient, ClientApplication,
    Notification, BandwidthThreshold, DiscoveryScan, APMetricHistory, SSIDProfile
)

class SSIDProfileSerializer(serializers.ModelSerializer):

    class Meta:
        model = SSIDProfile

        fields = [
            'id',
            'ssid_name',
            'enabled',
            'hidden',
            'vlan_id',
            'security_mode',
            'password',
            'radius_server',
            'radius_secret',
            'max_clients'
        ]


class WirelessPolicySerializer(serializers.ModelSerializer):
    ssids = SSIDProfileSerializer(many=True)

    class Meta:
        model = WirelessPolicy
        fields = '__all__'

    def create(self, validated_data):
        ssids_data = validated_data.pop('ssids', [])

        policy = WirelessPolicy.objects.create(**validated_data)

        for ssid_data in ssids_data:
            SSIDProfile.objects.create(
                policy=policy,
                **ssid_data
            )

        return policy

    def update(self, instance, validated_data):
        ssids_data = validated_data.pop('ssids', [])

        for attr, value in validated_data.items():
            setattr(instance, attr, value)

        instance.save()

        instance.ssids.all().delete()

        for ssid_data in ssids_data:
            SSIDProfile.objects.create(
                policy=instance,
                **ssid_data
            )

        return instance

'''class WirelessPolicySerializer(serializers.ModelSerializer):
    ap_count = serializers.SerializerMethodField()
    
    class Meta:
        model = WirelessPolicy
        fields = '__all__'
    
    def get_ap_count(self, obj):
        return obj.access_points.count()'''


class ConnectedClientSerializer(serializers.ModelSerializer):
    applications = serializers.SerializerMethodField()
    
    class Meta:
        model = ConnectedClient
        fields = '__all__'
    
    def get_applications(self, obj):
        return ClientApplicationSerializer(obj.applications.all()[:10], many=True).data


class ClientApplicationSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClientApplication
        fields = '__all__'


class AccessPointSerializer(serializers.ModelSerializer):
    policy_name = serializers.CharField(
        source='assigned_policy.name',
        read_only=True,
        allow_null=True
    )
    is_online = serializers.BooleanField(read_only=True)
    client_count = serializers.SerializerMethodField()
    
    class Meta:
        model = AccessPoint
        fields = '__all__'
    
    def get_client_count(self, obj):
        return obj.clients.count()


class AccessPointDetailSerializer(AccessPointSerializer):

    clients = ConnectedClientSerializer(
        many=True,
        read_only=True
    )

    policy_config = serializers.SerializerMethodField()

    class Meta:
        model = AccessPoint
        fields = '__all__'
        
        
    def get_policy_config(self, obj):

        if not obj.assigned_policy:
            return None

        policy = obj.assigned_policy

        return {
            "policy_name": policy.name,
            "security_mode": "wpa2-psk",
            "reporting_interval": policy.reporting_interval,
            "ssids": [
                {
                    "ssid_name": ssid.ssid_name,
                    "vlan_id": ssid.vlan_id,
                    "security_mode": ssid.security_mode,
                }
                for ssid in policy.ssids.all()
            ]
        }

    '''def get_policy_config(self, obj):

        if obj.assigned_policy:
            return obj.assigned_policy.to_ap_config()

        return None'''


class NotificationSerializer(serializers.ModelSerializer):
    ap_hostname = serializers.CharField(source='access_point.hostname', read_only=True, allow_null=True)
    ap_ip = serializers.CharField(source='access_point.ip_address', read_only=True, allow_null=True)
    
    class Meta:
        model = Notification
        fields = '__all__'


class BandwidthThresholdSerializer(serializers.ModelSerializer):
    policy_name = serializers.CharField(source='applies_to_policy.name', read_only=True, allow_null=True)
    
    class Meta:
        model = BandwidthThreshold
        fields = '__all__'


class DiscoveryScanSerializer(serializers.ModelSerializer):
    class Meta:
        model = DiscoveryScan
        fields = '__all__'


class APMetricHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = APMetricHistory
        fields = '__all__'


class APRegistrationSerializer(serializers.Serializer):
    mac_address = serializers.CharField(max_length=17)
    hostname = serializers.CharField(max_length=255, required=False, allow_blank=True)
    ip_address = serializers.IPAddressField()
    vendor = serializers.CharField(max_length=50, required=False, default='unknown')
    model = serializers.CharField(max_length=100, required=False, allow_blank=True)
    software_version = serializers.CharField(max_length=50, required=False, allow_blank=True)


class APHeartbeatSerializer(serializers.Serializer):
    mac_address = serializers.CharField(max_length=17)
    uptime = serializers.IntegerField(required=False, default=0)
    cpu_usage = serializers.FloatField(required=False, default=0)
    memory_usage = serializers.FloatField(required=False, default=0)
    connected_clients = serializers.IntegerField(required=False, default=0)
    tx_bytes = serializers.IntegerField(required=False, default=0)
    rx_bytes = serializers.IntegerField(required=False, default=0)
    throughput_mbps = serializers.FloatField(required=False, default=0)
    clients = serializers.ListField(child=serializers.DictField(), required=False, default=list)


class DashboardStatsSerializer(serializers.Serializer):
    total_aps = serializers.IntegerField()
    online_aps = serializers.IntegerField()
    pending_aps = serializers.IntegerField()
    total_clients = serializers.IntegerField()
    total_bandwidth = serializers.FloatField()
    unread_notifications = serializers.IntegerField()
