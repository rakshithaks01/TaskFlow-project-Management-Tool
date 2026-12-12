from django.contrib import admin
from django.urls import path, include
from django.http import FileResponse
from django.conf import settings
from pathlib import Path


def serve_frontend(request, filename='index.html'):
    frontend_file = Path(settings.BASE_DIR) / 'frontend' / filename
    content_types = {
        '.html': 'text/html',
        '.css': 'text/css',
        '.js': 'text/javascript',
    }
    response = FileResponse(
        frontend_file.open('rb'),
        content_type=content_types.get(frontend_file.suffix, 'application/octet-stream'),
    )
    return response

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('tasks.urls')),
    path('', lambda request: serve_frontend(request)),
    path('index.html', lambda request: serve_frontend(request)),
    path('script.js', lambda request: serve_frontend(request, 'script.js')),
    path('style.css', lambda request: serve_frontend(request, 'style.css')),
]