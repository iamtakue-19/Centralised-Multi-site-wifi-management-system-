from rest_framework.authentication import BaseAuthentication
from rest_framework.exceptions import AuthenticationFailed
from django.conf import settings
import os


class APKeyAuthentication(BaseAuthentication):
    
    def authenticate(self, request):
        api_key = request.headers.get('X-AP-Key') or request.query_params.get('api_key')
        
        if not api_key:
            return None
        
        expected_key = os.environ.get('AP_API_KEY', 'dev-ap-key-change-in-production')
        
        if api_key != expected_key:
            raise AuthenticationFailed('Invalid AP API key')
        
        return (None, api_key)


class OptionalAPKeyAuthentication(BaseAuthentication):
    
    def authenticate(self, request):
        api_key = request.headers.get('X-AP-Key') or request.query_params.get('api_key')
        
        if api_key:
            expected_key = os.environ.get('AP_API_KEY', 'dev-ap-key-change-in-production')
            if api_key != expected_key:
                raise AuthenticationFailed('Invalid AP API key')
        
        return (None, None)
