from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views
from .views import ap_register, ap_heartbeat

router = DefaultRouter()
router.register(r'access-points', views.AccessPointViewSet)
router.register(r'policies', views.PolicyViewSet)
router.register(r'clients', views.ConnectedClientViewSet)
router.register(r'notifications', views.NotificationViewSet)
router.register(r'bandwidth-thresholds', views.BandwidthThresholdViewSet)
router.register(r'discovery-scans', views.DiscoveryScanViewSet)

urlpatterns = [
    path('', views.dashboard, name='dashboard'),
    path('discover/', views.discover_page, name='discover'),
    path('access-points/', views.access_points_page, name='access_points'),
    path('policies/', views.policies_page, name='policies'),
    path('clients/', views.clients_page, name='clients'),
    path('notifications/', views.notifications_page, name='notifications'),
    path('settings/', views.settings_page, name='settings'),
    
    path('api/', include(router.urls)),
    path('api/register/', views.ap_register, name='ap_register'),
    path('api/heartbeat/', views.ap_heartbeat, name='ap_heartbeat'),
    path('api/dashboard-stats/', views.dashboard_stats, name='dashboard_stats'),
    path('api/start-discovery/', views.start_discovery, name='start_discovery'),
    path('api/scan-status/<int:scan_id>/', views.scan_status, name='scan_status'),
    path('api/cancel-scan/<int:scan_id>/', views.cancel_scan, name='cancel_scan'),
    path('api/network-info/', views.get_network_info, name='network_info'),
    
    path('api/client-update/', views.client_update, name='client_update')
]
