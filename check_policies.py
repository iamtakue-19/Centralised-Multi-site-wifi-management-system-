import os
import django

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'wifi_controller.settings')
django.setup()

from core.models import WirelessPolicy

policies = WirelessPolicy.objects.all()
print(f"Total policies: {policies.count()}\n")

for p in policies:
    print(f"Policy: {p.name} (ID: {p.id})")
    ssids = p.ssids.all()
    print(f"  SSIDs count: {ssids.count()}")
    for s in ssids:
        print(f"    - {s.ssid_name} (VLAN {s.vlan_id})")
    config = p.to_ap_config()
    print(f"  Config keys: {list(config.keys())}")
    print(f"  SSIDs in config: {len(config.get('ssids', []))}")
    print()
