import os
import secrets
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent

# Load environment variables from .env if present
load_dotenv(BASE_DIR / '.env')

DEBUG = os.environ.get('DJANGO_DEBUG', 'True').lower() in ('true', '1', 'yes')

# SECRET_KEY must be set in .env for production. In development a stable fallback key is
# used so sessions and CSRF tokens persist across reloads and process restarts.
_secret_key_env = os.environ.get('DJANGO_SECRET_KEY', '')
if _secret_key_env:
    SECRET_KEY = _secret_key_env
elif DEBUG:
    # Stable fallback key for local development so sessions & CSRF tokens persist across restarts
    SECRET_KEY = 'django-insecure-aaba-dev-secret-key-stable-local-session-token-persistent'
else:
    raise RuntimeError(
        "DJANGO_SECRET_KEY must be set to a secure value in production. "
        "Run: python -c \"import secrets; print(secrets.token_urlsafe(50))\" "
        "and set the output as DJANGO_SECRET_KEY in your .env file."
    )

# In production set ALLOWED_HOSTS to your actual domain(s).
# e.g. DJANGO_ALLOWED_HOSTS=api.yourdomain.com,yourdomain.com
_allowed_hosts_env = os.environ.get('DJANGO_ALLOWED_HOSTS', '')
if _allowed_hosts_env:
    ALLOWED_HOSTS = [h.strip() for h in _allowed_hosts_env.split(',') if h.strip()]
elif DEBUG:
    ALLOWED_HOSTS = ['localhost', '127.0.0.1', '0.0.0.0', '187.127.142.136', 'crm.medexcellenceindia.com', '.medexcellenceindia.com', '*']
else:
    ALLOWED_HOSTS = []

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # Third-party
    'corsheaders',
    'rest_framework',
    'rest_framework.authtoken',

    # Local apps
    'apps.accounts',
    'apps.trade',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'aaba_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'aaba_backend.wsgi.application'

# Database Configuration (PostgreSQL)
DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.environ.get('DB_NAME', 'aaba_db'),
        'USER': os.environ.get('DB_USER', 'postgres'),
        'PASSWORD': os.environ.get('DB_PASSWORD', ''),
        'HOST': os.environ.get('DB_HOST', 'localhost'),
        'PORT': os.environ.get('DB_PORT', '5432'),
    }
}

AUTH_PASSWORD_VALIDATORS = [
    {
        'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator',
        'OPTIONS': {'min_length': 8},
    },
    {
        'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator',
    },
    {
        'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator',
    },
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.TokenAuthentication',
        'rest_framework.authentication.SessionAuthentication',
    ],
    # Endpoints that should be public explicitly set permission_classes = [AllowAny].
    # All others require authentication by default.
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ],
    'DEFAULT_PAGINATION_CLASS': None,
}

# CORS: in development allow all localhost origins; in production set
# CORS_ALLOWED_ORIGINS in .env (comma-separated) and set CORS_ALLOW_ALL_ORIGINS=False.
_cors_origins_env = os.environ.get('CORS_ALLOWED_ORIGINS', '')
if _cors_origins_env:
    CORS_ALLOW_ALL_ORIGINS = False
    CORS_ALLOWED_ORIGINS = [o.strip() for o in _cors_origins_env.split(',') if o.strip()]
else:
    # Development default: allow all origins so mobile emulators, physical phones, and Capacitor wrappers work seamlessly
    CORS_ALLOW_ALL_ORIGINS = True
    CORS_ALLOWED_ORIGIN_REGEXES = [
        r"^http://localhost:\d+$",
        r"^https?://localhost.*$",
        r"^capacitor://localhost.*$",
        r"^http://127\.0\.0\.1:\d+$",
        r"^http://10\.0\.2\.2:\d+$",
        r"^http://\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}:\d+$",
    ]

CORS_ALLOW_CREDENTIALS = True

# CSRF Trusted Origins (required in Django 4+ for admin POSTs and cross-origin frontend requests)
CSRF_TRUSTED_ORIGINS = [
    'https://localhost',
    'capacitor://localhost',
    'http://localhost:8000',
    'http://127.0.0.1:8000',
    'http://localhost:8080',
    'http://127.0.0.1:8080',
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://10.0.2.2:8000',
    'http://10.0.2.2:8080',
    'http://10.231.151.115:8000',
    'http://10.231.151.115:8080',
    'http://10.231.151.115:5173',
    'https://crm.medexcellenceindia.com',
    'http://crm.medexcellenceindia.com',
    'https://187.127.142.136',
    'http://187.127.142.136',
    'http://187.127.142.136:8000',
    'http://crm.medexcellenceindia.com:8000',
    'http://10.246.70.51:8000',
    'http://10.246.70.51:8080',
    'http://192.168.29.57:8000',
    'http://192.168.29.57:8080',
]
_csrf_origins_env = os.environ.get('CSRF_TRUSTED_ORIGINS', '')
if _csrf_origins_env:
    CSRF_TRUSTED_ORIGINS.extend([o.strip() for o in _csrf_origins_env.split(',') if o.strip()])

# ---------------------------------------------------------------------------
# Email Configuration (for Password Reset OTP and Transactional Alerts)
# ---------------------------------------------------------------------------
EMAIL_HOST_USER = os.environ.get('EMAIL_HOST_USER', 'afroarab9999@gmail.com')
EMAIL_HOST_PASSWORD = os.environ.get('EMAIL_HOST_PASSWORD', '')

if EMAIL_HOST_PASSWORD:
    EMAIL_BACKEND = 'django.core.mail.backends.smtp.EmailBackend'
    EMAIL_HOST = 'smtp.gmail.com'
    EMAIL_PORT = 587
    EMAIL_USE_TLS = True
else:
    # If no SMTP app password is set yet, output email to console in development
    EMAIL_BACKEND = 'django.core.mail.backends.console.EmailBackend'

DEFAULT_FROM_EMAIL = 'Afro Arab Business Association <afroarab9999@gmail.com>'
SERVER_EMAIL = 'afroarab9999@gmail.com'

# ---------------------------------------------------------------------------
# Razorpay Payment Gateway Configuration
# ---------------------------------------------------------------------------
RAZORPAY_KEY_ID = os.environ.get('RAZORPAY_KEY_ID', 'rzp_test_5173DemoMockKey')
RAZORPAY_KEY_SECRET = os.environ.get('RAZORPAY_KEY_SECRET', 'test_secret_mock_key_demo')
RAZORPAY_WEBHOOK_SECRET = os.environ.get('RAZORPAY_WEBHOOK_SECRET', '')
