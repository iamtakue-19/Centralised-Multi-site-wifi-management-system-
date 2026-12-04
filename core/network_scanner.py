import subprocess
import re
import socket
import ipaddress
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed

try:
    import netifaces
except ImportError:
    netifaces = None

try:
    import nmap
except ImportError:
    nmap = None


class NetworkScanner:
    
    AP_VENDORS = {
        '00:1A:2B': 'cisco',
        '00:17:DF': 'cisco',
        '00:1C:58': 'cisco',
        '00:22:55': 'cisco',
        '00:26:99': 'cisco',
        '00:0B:85': 'cisco',
        '00:14:1B': 'cisco',
        '00:1E:13': 'cisco',
        '24:A4:3C': 'ubiquiti',
        '44:D9:E7': 'ubiquiti',
        '68:72:51': 'ubiquiti',
        '74:83:C2': 'ubiquiti',
        '78:8A:20': 'ubiquiti',
        '80:2A:A8': 'ubiquiti',
        'B4:FB:E4': 'ubiquiti',
        'DC:9F:DB': 'ubiquiti',
        'F0:9F:C2': 'ubiquiti',
        '18:64:72': 'ubiquiti',
        '00:0B:86': 'aruba',
        '00:1A:1E': 'aruba',
        '00:24:6C': 'aruba',
        '04:BD:88': 'aruba',
        '20:4C:03': 'aruba',
        '24:DE:C6': 'aruba',
        '6C:F3:7F': 'aruba',
        '94:B4:0F': 'aruba',
        'D8:C7:C8': 'aruba',
        '00:0C:42': 'mikrotik',
        '4C:5E:0C': 'mikrotik',
        '6C:3B:6B': 'mikrotik',
        'B8:69:F4': 'mikrotik',
        'CC:2D:E0': 'mikrotik',
        'D4:CA:6D': 'mikrotik',
        'E4:8D:8C': 'mikrotik',
        '48:8F:5A': 'mikrotik',
        '00:13:92': 'ruckus',
        '58:93:96': 'ruckus',
        '74:91:1A': 'ruckus',
        '84:18:88': 'ruckus',
        '8C:0C:90': 'ruckus',
        'C4:01:7C': 'ruckus',
        'EC:58:EA': 'ruckus',
        '00:14:6C': 'netgear',
        '00:1B:2F': 'netgear',
        '00:1F:33': 'netgear',
        '08:BD:43': 'netgear',
        '20:0D:B0': 'netgear',
        '28:C6:8E': 'netgear',
        '44:94:FC': 'netgear',
        '6C:B0:CE': 'netgear',
        '00:1D:0F': 'tp-link',
        '14:CC:20': 'tp-link',
        '30:B5:C2': 'tp-link',
        '50:C7:BF': 'tp-link',
        '54:C8:0F': 'tp-link',
        '64:66:B3': 'tp-link',
        '78:A1:06': 'tp-link',
        'A0:F3:C1': 'tp-link',
        '00:18:0A': 'meraki',
        '00:18:74': 'meraki',
        '0C:8D:DB': 'meraki',
        '34:56:FE': 'meraki',
        '88:15:44': 'meraki',
        'AC:17:C8': 'meraki',
        'E0:55:3D': 'meraki',
        'E8:ED:F3': 'meraki',
        '00:09:0F': 'fortinet',
        '08:5B:0E': 'fortinet',
        '70:4C:A5': 'fortinet',
        '90:6C:AC': 'fortinet',
    }
    
    AP_PORTS = [22, 23, 80, 443, 8080, 8443, 8291]
    
    def __init__(self):
        self.stop_event = threading.Event()
    
    def get_local_network_info(self):
        info = {
            'interfaces': [],
            'suggested_ranges': []
        }
        
        if netifaces:
            for iface in netifaces.interfaces():
                try:
                    addrs = netifaces.ifaddresses(iface)
                    if netifaces.AF_INET in addrs:
                        for addr in addrs[netifaces.AF_INET]:
                            ip = addr.get('addr')
                            netmask = addr.get('netmask')
                            if ip and netmask and not ip.startswith('127.'):
                                info['interfaces'].append({
                                    'name': iface,
                                    'ip': ip,
                                    'netmask': netmask
                                })
                                
                                try:
                                    network = ipaddress.IPv4Network(f"{ip}/{netmask}", strict=False)
                                    info['suggested_ranges'].append(str(network))
                                except:
                                    pass
                except:
                    pass
        else:
            try:
                hostname = socket.gethostname()
                ip = socket.gethostbyname(hostname)
                info['interfaces'].append({
                    'name': 'default',
                    'ip': ip,
                    'netmask': '255.255.255.0'
                })
                parts = ip.split('.')
                info['suggested_ranges'].append(f"{parts[0]}.{parts[1]}.{parts[2]}.0/24")
            except:
                info['suggested_ranges'].append('192.168.1.0/24')
        
        return info
    
    def identify_vendor(self, mac_address):
        if not mac_address:
            return 'unknown'
        
        mac = mac_address.upper().replace('-', ':')
        prefix = mac[:8]
        
        return self.AP_VENDORS.get(prefix, 'unknown')
    
    def is_likely_ap(self, device):
        mac = device.get('mac', '').upper()
        if mac:
            prefix = mac[:8].replace('-', ':')
            if prefix in self.AP_VENDORS:
                return True
        
        open_ports = device.get('open_ports', [])
        ap_port_count = sum(1 for port in open_ports if port in self.AP_PORTS)
        if ap_port_count >= 2:
            return True
        
        hostname = device.get('hostname', '').lower()
        ap_keywords = ['ap', 'access', 'wireless', 'wifi', 'wlan', 'ubnt', 'unifi', 
                       'cisco', 'aruba', 'ruckus', 'mikrotik', 'meraki']
        for keyword in ap_keywords:
            if keyword in hostname:
                return True
        
        return False
    
    def scan_network(self, network_range, timeout=60):
        devices = []
        start_time = time.time()
        
        try:
            network = ipaddress.IPv4Network(network_range, strict=False)
        except ValueError as e:
            return devices
        
        if nmap:
            devices = self._nmap_scan(network_range, timeout)
        else:
            devices = self._ping_scan(network, timeout)
        
        return devices
    
    def _nmap_scan(self, network_range, timeout):
        devices = []
        try:
            nm = nmap.PortScanner()
            
            ports = ','.join(map(str, self.AP_PORTS))
            nm.scan(hosts=network_range, arguments=f'-sn -T4 --host-timeout {timeout}s')
            
            for host in nm.all_hosts():
                if nm[host].state() == 'up':
                    device = {
                        'ip': host,
                        'mac': '',
                        'hostname': '',
                        'open_ports': [],
                        'state': 'up'
                    }
                    
                    if 'mac' in nm[host]['addresses']:
                        device['mac'] = nm[host]['addresses']['mac']
                    
                    if 'hostnames' in nm[host] and nm[host]['hostnames']:
                        device['hostname'] = nm[host]['hostnames'][0].get('name', '')
                    
                    devices.append(device)
        except Exception as e:
            devices = self._fallback_scan(network_range, timeout)
        
        return devices
    
    def _ping_scan(self, network, timeout):
        devices = []
        start_time = time.time()
        
        hosts = list(network.hosts())
        if len(hosts) > 254:
            hosts = hosts[:254]
        
        with ThreadPoolExecutor(max_workers=50) as executor:
            futures = {}
            for host in hosts:
                if time.time() - start_time > timeout:
                    break
                future = executor.submit(self._ping_host, str(host))
                futures[future] = str(host)
            
            for future in as_completed(futures, timeout=max(1, timeout - (time.time() - start_time))):
                try:
                    result = future.result(timeout=5)
                    if result:
                        devices.append(result)
                except:
                    pass
        
        return devices
    
    def _ping_host(self, ip):
        try:
            result = subprocess.run(
                ['ping', '-c', '1', '-W', '1', ip],
                capture_output=True,
                timeout=2
            )
            
            if result.returncode == 0:
                device = {
                    'ip': ip,
                    'mac': self._get_mac_from_arp(ip),
                    'hostname': self._get_hostname(ip),
                    'open_ports': [],
                    'state': 'up'
                }
                return device
        except:
            pass
        
        return None
    
    def _get_mac_from_arp(self, ip):
        try:
            result = subprocess.run(
                ['arp', '-n', ip],
                capture_output=True,
                text=True,
                timeout=2
            )
            
            mac_pattern = r'([0-9a-fA-F]{2}[:-]){5}[0-9a-fA-F]{2}'
            match = re.search(mac_pattern, result.stdout)
            if match:
                return match.group(0).upper().replace('-', ':')
        except:
            pass
        
        return ''
    
    def _get_hostname(self, ip):
        try:
            hostname, _, _ = socket.gethostbyaddr(ip)
            return hostname
        except:
            return ''
    
    def _fallback_scan(self, network_range, timeout):
        devices = []
        try:
            network = ipaddress.IPv4Network(network_range, strict=False)
            devices = self._ping_scan(network, timeout)
        except:
            pass
        return devices
    
    def stop(self):
        self.stop_event.set()
