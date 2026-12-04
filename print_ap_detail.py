import os
import django
import json

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'wifi_controller.settings')
django.setup()

from core.models import AccessPoint
from core.serializers import AccessPointDetailSerializer

ap = AccessPoint.objects.filter(assigned_policy__isnull=False).first()
if not ap:
    print('NO_AP_WITH_POLICY')
else:
    serializer = AccessPointDetailSerializer(ap)
    print(json.dumps(serializer.data, default=str, indent=2))
