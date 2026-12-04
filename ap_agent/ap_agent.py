import requests
import time
import os

CONTROLLER = os.getenv("CONTROLLER_URL", "http://host.docker.internal:8000")
VENDOR = os.getenv("VENDOR", "Generic")
AP_NAME = os.getenv("AP_NAME", "AP-001")

def register():
    data = {
        "name": AP_NAME,
        "vendor": VENDOR,
        "ip_address": "0.0.0.0"
    }
    r = requests.post(f"{CONTROLLER}/api/aps/register/", json=data)
    print("REGISTER:", r.status_code, r.text)

def heartbeat():
    data = {"name": AP_NAME}
    r = requests.post(f"{CONTROLLER}/api/aps/heartbeat/", json=data)
    print("HEARTBEAT:", r.status_code)

if __name__ == "__main__":
    register()
    while True:
        heartbeat()
        time.sleep(10)