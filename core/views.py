from django.shortcuts import render, get_object_or_404
from django.http import JsonResponse
from django.utils import timezone
from django.db.models import Sum, Count, Q
from django.views.decorators.csrf import csrf_exempt
from rest_framework import viewsets, status
from rest_framework.decorators import api_view, action
from rest_framework.response import Response
from rest_framework.views import APIView
import json
import threading
import subprocess
import re
import socket
from datetime import timedelta

from .models import (
    AccessPoint,
    WirelessPolicy,
    SSIDProfile,
    APGroup,
    ConnectedClient,
    ClientApplication,
    Notification,
    BandwidthThreshold,
    DiscoveryScan,
    APMetricHistory
)
from .serializers import (
    AccessPointSerializer, AccessPointDetailSerializer, WirelessPolicySerializer,
    ConnectedClientSerializer, ClientApplicationSerializer, NotificationSerializer,
    BandwidthThresholdSerializer, DiscoveryScanSerializer, APMetricHistorySerializer,
    APRegistrationSerializer, APHeartbeatSerializer, DashboardStatsSerializer
)
from .network_scanner import NetworkScanner


clients = []

def client_update(request):
    if request.method == "POST":
        data = json.loads(request.body)
        
        clients.append(data)
        
        return JsonResponse({"status": "client recorded"})

def dashboard(request):
    return render(request, 'dashboard.html')


def discover_page(request):
    return render(request, 'discover.html')


def access_points_page(request):
    return render(request, 'access_points.html')


def policies_page(request):
    return render(request, 'policies.html')


def clients_page(request):
    return render(request, 'clients.html')


def notifications_page(request):
    return render(request, 'notifications.html')


def settings_page(request):
    return render(request, 'settings.html')


class AccessPointViewSet(viewsets.ModelViewSet):
    queryset = AccessPoint.objects.all()
    serializer_class = AccessPointSerializer
    
    def get_serializer_class(self):
        if self.action == 'retrieve':
            return AccessPointDetailSerializer
        return AccessPointSerializer
    
    @action(detail=True, methods=['post'])
    def approve(self, request, pk=None):
        ap = self.get_object()
        ap.status = 'approved'
        ap.registered_at = timezone.now()
        ap.save()
        
        Notification.objects.filter(
            access_point=ap,
            notification_type='new_ap',
            action_taken=''
        ).update(action_taken='approved', action_taken_at=timezone.now())
        
        return Response({'status': 'approved'})
    
    @action(detail=True, methods=['post'])
    def reject(self, request, pk=None):
        ap = self.get_object()
        ap.status = 'rejected'
        ap.save()
        
        Notification.objects.filter(
            access_point=ap,
            notification_type='new_ap',
            action_taken=''
        ).update(action_taken='rejected', action_taken_at=timezone.now())
        
        return Response({'status': 'rejected'})
    
    @action(detail=True, methods=['post'])
    def mark_rogue(self, request, pk=None):
        ap = self.get_object()
        ap.status = 'rogue'
        ap.save()
        
        Notification.objects.create(
            notification_type='rogue_ap',
            severity='critical',
            title=f'AP marked as rogue: {ap.hostname or ap.mac_address}',
            message=f'Access point at {ap.ip_address} has been marked as a rogue device.',
            access_point=ap
        )
        
        return Response({'status': 'rogue'})
    
    @action(detail=True, methods=['post'])
    def assign_policy(self, request, pk=None):
        ap = self.get_object()
        policy_id = request.data.get('policy_id')
        
        if policy_id:
            policy = get_object_or_404(WirelessPolicy, id=policy_id)

            ap.assigned_policy = policy
            ap.policy_status = 'pending'
            ap.last_config_push = timezone.now()
            ap.save()
            
            Notification.objects.create(
                notification_type='config_change',
                severity='info',
                title=f'Policy assigned to {ap.hostname or ap.mac_address}',
                message=f'Policy "{policy.name}" has been assigned to this access point.',
                access_point=ap
            )
            
            return Response({
                'status': 'success',
                'config': policy.to_ap_config()
            })
        
        return Response({'error': 'policy_id required'}, status=400)
    
    
    
    @action(detail=True, methods=['get'])
    def metrics(self, request, pk=None):
        ap = self.get_object()
        hours = int(request.query_params.get('hours', 24))
        since = timezone.now() - timedelta(hours=hours)
        
        metrics = ap.metric_history.filter(timestamp__gte=since).order_by('timestamp')
        serializer = APMetricHistorySerializer(metrics, many=True)
        
        return Response(serializer.data)


class PolicyViewSet(viewsets.ModelViewSet):
    queryset = WirelessPolicy.objects.all()
    serializer_class = WirelessPolicySerializer
    
    '''@action(detail=True, methods=['post'])
    def set_default(self, request, pk=None):
        Policy.objects.update(is_default=False)
        policy = self.get_object()
        policy.is_default = True
        policy.save()
        return Response({'status': 'success'})'''


class ConnectedClientViewSet(viewsets.ModelViewSet):
    queryset = ConnectedClient.objects.all()
    serializer_class = ConnectedClientSerializer
    
    @action(detail=True, methods=['post'])
    def limit_bandwidth(self, request, pk=None):
        client = self.get_object()
        limit_mbps = request.data.get('limit_mbps')
        
        if limit_mbps:
            client.bandwidth_limited = True
            client.bandwidth_limit_mbps = int(limit_mbps)
            client.save()
            
            Notification.objects.create(
                notification_type='high_bandwidth',
                severity='warning',
                title=f'Bandwidth limited for {client.mac_address}',
                message=f'Client bandwidth has been limited to {limit_mbps} Mbps.',
                access_point=client.access_point
            )
            
            return Response({'status': 'limited', 'limit_mbps': limit_mbps})
        
        return Response({'error': 'limit_mbps required'}, status=400)
    
    @action(detail=True, methods=['post'])
    def remove_limit(self, request, pk=None):
        client = self.get_object()
        client.bandwidth_limited = False
        client.bandwidth_limit_mbps = None
        client.save()
        return Response({'status': 'unlimited'})


class NotificationViewSet(viewsets.ModelViewSet):
    queryset = Notification.objects.all()
    serializer_class = NotificationSerializer
    
    def get_queryset(self):
        queryset = Notification.objects.all()
        unread_only = self.request.query_params.get('unread', None)
        if unread_only == 'true':
            queryset = queryset.filter(is_read=False)
        return queryset
    
    @action(detail=True, methods=['post'])
    def mark_read(self, request, pk=None):
        notification = self.get_object()
        notification.is_read = True
        notification.save()
        return Response({'status': 'read'})
    
    @action(detail=False, methods=['post'])
    def mark_all_read(self, request):
        Notification.objects.filter(is_read=False).update(is_read=True)
        return Response({'status': 'all_read'})
    
    @action(detail=True, methods=['post'])
    def dismiss(self, request, pk=None):
        notification = self.get_object()
        notification.is_dismissed = True
        notification.save()
        return Response({'status': 'dismissed'})


class BandwidthThresholdViewSet(viewsets.ModelViewSet):
    queryset = BandwidthThreshold.objects.all()
    serializer_class = BandwidthThresholdSerializer


class DiscoveryScanViewSet(viewsets.ModelViewSet):
    queryset = DiscoveryScan.objects.all()
    serializer_class = DiscoveryScanSerializer


@api_view(['POST'])
@csrf_exempt
def ap_register(request):
    
    print("REGISTER REQUEST:", request.data)
    
    serializer = APRegistrationSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    
    data = serializer.validated_data
    mac = data['mac_address'].upper()
    
    ap, created = AccessPoint.objects.update_or_create(
        mac_address=mac,
        defaults={
            'hostname': data.get('hostname', ''),
            'ip_address': data['ip_address'],
            'vendor': data.get('vendor', 'unknown'),
            'model': data.get('model', ''),
            'software_version': data.get('software_version', ''),
            'last_seen': timezone.now(),
        }
    )
    
    if created:
        Notification.objects.create(
            notification_type='new_ap',
            severity='info',
            title=f'New AP Discovered: {ap.hostname or mac}',
            message=f'A new access point has been discovered at {ap.ip_address}. Vendor: {ap.vendor}. Awaiting approval.',
            access_point=ap
        )
    
    response_data = {
        'status': ap.status,
        'ap_id': ap.id,
        'registered': not created,
    }
    
    
    if ap.status == 'approved' and ap.assigned_policy:
        response_data['config'] = {
            'policy_name': ap.assigned_policy.name,
            'ssids': [
                {
                    'ssid_name': s.ssid_name,
                    'password': s.password,
                    'vlan_id': s.vlan_id
                }
                for s in ap.assigned_policy.ssids.all()
            ]
        }
        
        
    else:
        default_policy = WirelessPolicy.objects.first()

        if default_policy:
            response_data['config'] = {
                'policy_name': default_policy.name,
                'ssids': [
                    {
                        'ssid_name': s.ssid_name,
                        'password': s.password,
                        'vlan_id': s.vlan_id
                    }
                    for s in default_policy.ssids.all()
                ]
            }
    
    
    '''if ap.status == 'approved' and ap.assigned_policy:
        response_data['config'] = {
            'policy_name': ap.assigned_policy.name,
            'ssids': [
                {
                    'name': ssid.ssid_name,
                    'vlan': ssid.vlan_id,
                    'security': ssid.security_mode,
                    'password': ssid.password
                }
                for ssid in ap.assigned_policy.ssids.all()
            ]
        }'''
    
    return Response(response_data)


@api_view(['POST'])
@csrf_exempt
def ap_heartbeat(request):

    serializer = APHeartbeatSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=400)
    
    data = serializer.validated_data
    mac = data['mac_address'].upper()
    
    try:
        ap = AccessPoint.objects.get(mac_address=mac)
    except AccessPoint.DoesNotExist:
        return Response({'error': 'AP not registered'}, status=404)
    
    was_offline = not ap.is_online
    
    ap.last_seen = timezone.now()
    ap.uptime = data.get('uptime', 0)
    ap.cpu_usage = data.get('cpu_usage', 0)
    ap.memory_usage = data.get('memory_usage', 0)
    ap.connected_clients = data.get('connected_clients', 0)
    ap.total_tx_bytes = data.get('tx_bytes', 0)
    ap.total_rx_bytes = data.get('rx_bytes', 0)
    ap.current_throughput = data.get('throughput_mbps', 0)
    
    if ap.status == 'offline':
        ap.status = 'approved'
    
    ap.save()
    
    APMetricHistory.objects.create(
        access_point=ap,
        cpu_usage=ap.cpu_usage,
        memory_usage=ap.memory_usage,
        connected_clients=ap.connected_clients,
        throughput_mbps=ap.current_throughput,
        tx_bytes=ap.total_tx_bytes,
        rx_bytes=ap.total_rx_bytes,
    )
    
    if was_offline:
        Notification.objects.create(
            notification_type='ap_online',
            severity='info',
            title=f'AP Online: {ap.hostname or mac}',
            message=f'Access point at {ap.ip_address} is now online.',
            access_point=ap
        )
    
    clients_data = data.get('clients', [])
    for client_info in clients_data:
        client_mac = client_info.get('mac_address', '').upper()
        if client_mac:
            client, _ = ConnectedClient.objects.update_or_create(
                access_point=ap,
                mac_address=client_mac,
                defaults={
                    'ip_address': client_info.get('ip_address'),
                    'hostname': client_info.get('hostname', ''),
                    'ssid': client_info.get('ssid', ''),
                    'band': client_info.get('band', ''),
                    'signal_strength': client_info.get('signal_strength', 0),
                    'tx_bytes': client_info.get('tx_bytes', 0),
                    'rx_bytes': client_info.get('rx_bytes', 0),
                    'current_bandwidth': client_info.get('bandwidth', 0),
                    'last_activity': timezone.now(),
                }
            )
            
            check_bandwidth_threshold(client)
            
            apps_data = client_info.get('applications', [])
            for app_info in apps_data:
                ClientApplication.objects.update_or_create(
                    client=client,
                    application_name=app_info.get('name', 'Unknown'),
                    defaults={
                        'category': app_info.get('category', ''),
                        'bytes_sent': app_info.get('bytes_sent', 0),
                        'bytes_received': app_info.get('bytes_received', 0),
                        'current_bandwidth': app_info.get('bandwidth', 0),
                    }
                )
    
    response_data = {
        'status': 'ok',
        'next_heartbeat': ap.assigned_policy.reporting_interval if ap.assigned_policy else 30,
    }
    
    if ap.assigned_policy:
        response_data['config'] = {
            'policy_name': ap.assigned_policy.name,
            'ssids': [
                {
                    'ssid_name': s.ssid_name,
                    'password': s.password,
                    'vlan_id': s.vlan_id
                }
                for s in ap.assigned_policy.ssids.all()
            ]
        }
        
        response_data['config'] = {
            'policy_name': ap.assigned_policy.name,
            'ssids': [
                {
                    'name': ssid.ssid_name,
                    'vlan': ssid.vlan_id,
                    'security': ssid.security_mode,
                    'password': ssid.password
                }
                for ssid in ap.assigned_policy.ssids.all()
            ]
        }
    
    return Response(response_data)


def check_bandwidth_threshold(client):
    policy = client.access_point.assigned_policy
    if policy:
        thresholds = BandwidthThreshold.objects.filter(
            Q(applies_to_policy=policy) | Q(applies_to_policy__isnull=True),
            is_active=True
        ).order_by('-threshold_mbps')
    else:
        thresholds = BandwidthThreshold.objects.filter(
            applies_to_policy__isnull=True,
            is_active=True
        ).order_by('-threshold_mbps')
    
    if not thresholds.exists():
        return
        
    for threshold in thresholds:
        if client.current_bandwidth >= threshold.threshold_mbps:
            if threshold.action == 'limit' and threshold.limit_to_mbps:
                client.bandwidth_limited = True
                client.bandwidth_limit_mbps = threshold.limit_to_mbps
                client.save()
                
                Notification.objects.create(
                    notification_type='high_bandwidth',
                    severity='warning',
                    title=f'Bandwidth threshold exceeded: {client.mac_address}',
                    message=f'Client exceeded {threshold.threshold_mbps} Mbps. Bandwidth limited to {threshold.limit_to_mbps} Mbps.',
                    access_point=client.access_point
                )
            elif threshold.action == 'notify':
                existing = Notification.objects.filter(
                    notification_type='high_bandwidth',
                    access_point=client.access_point,
                    created_at__gte=timezone.now() - timedelta(minutes=5)
                ).exists()
                
                if not existing:
                    Notification.objects.create(
                        notification_type='high_bandwidth',
                        severity='warning',
                        title=f'High bandwidth usage: {client.mac_address}',
                        message=f'Client is using {client.current_bandwidth:.1f} Mbps (threshold: {threshold.threshold_mbps} Mbps).',
                        access_point=client.access_point
                    )
            break


@api_view(['GET'])
def dashboard_stats(request):
    now = timezone.now()
    online_threshold = now - timedelta(seconds=120)
    
    total_aps = AccessPoint.objects.count()
    online_aps = AccessPoint.objects.filter(last_seen__gte=online_threshold).count()
    pending_aps = AccessPoint.objects.filter(status='pending').count()
    total_clients = ConnectedClient.objects.filter(last_activity__gte=online_threshold).count()
    total_bandwidth = AccessPoint.objects.aggregate(Sum('current_throughput'))['current_throughput__sum'] or 0
    unread_notifications = Notification.objects.filter(is_read=False).count()
    
    data = {
        'total_aps': total_aps,
        'online_aps': online_aps,
        'pending_aps': pending_aps,
        'total_clients': total_clients,
        'total_bandwidth': round(total_bandwidth, 2),
        'unread_notifications': unread_notifications,
    }
    
    return Response(data)


@api_view(['POST'])
def start_discovery(request):
    network_range = request.data.get('network_range', '192.168.1.0/24')
    timeout = int(request.data.get('timeout', 60))
    
    scan = DiscoveryScan.objects.create(
        network_range=network_range,
        timeout_seconds=timeout,
        status='running'
    )
    
    scanner = NetworkScanner()
    thread = threading.Thread(target=run_discovery_scan, args=(scan.id, network_range, timeout, scanner))
    thread.daemon = True
    thread.start()
    
    return Response({
        'scan_id': scan.id,
        'status': 'started',
        'network_range': network_range,
        'timeout': timeout
    })


def run_discovery_scan(scan_id, network_range, timeout, scanner):
    try:
        scan = DiscoveryScan.objects.get(id=scan_id)
        
        devices = scanner.scan_network(network_range, timeout)
        
        new_aps = 0
        for device in devices:
            mac = device.get('mac', '').upper()
            if mac and scanner.is_likely_ap(device):
                ap, created = AccessPoint.objects.update_or_create(
                    mac_address=mac,
                    defaults={
                        'hostname': device.get('hostname', ''),
                        'ip_address': device.get('ip'),
                        'vendor': scanner.identify_vendor(mac),
                        'last_seen': timezone.now(),
                    }
                )
                
                if created:
                    new_aps += 1
                    Notification.objects.create(
                        notification_type='new_ap',
                        severity='info',
                        title=f'New AP Discovered: {ap.hostname or mac}',
                        message=f'Network scan discovered a new access point at {ap.ip_address}.',
                        access_point=ap
                    )
        
        scan.status = 'completed'
        scan.completed_at = timezone.now()
        scan.devices_found = len(devices)
        scan.new_aps_discovered = new_aps
        scan.save()
        
    except Exception as e:
        scan = DiscoveryScan.objects.get(id=scan_id)
        scan.status = 'failed'
        scan.completed_at = timezone.now()
        scan.error_message = str(e)
        scan.save()


@api_view(['GET'])
def scan_status(request, scan_id):
    scan = get_object_or_404(DiscoveryScan, id=scan_id)
    return Response(DiscoveryScanSerializer(scan).data)


@api_view(['POST'])
def cancel_scan(request, scan_id):
    scan = get_object_or_404(DiscoveryScan, id=scan_id)
    if scan.status == 'running':
        scan.status = 'cancelled'
        scan.completed_at = timezone.now()
        scan.save()
    return Response({'status': scan.status})


@api_view(['GET'])
def get_network_info(request):
    scanner = NetworkScanner()
    info = scanner.get_local_network_info()
    return Response(info)
