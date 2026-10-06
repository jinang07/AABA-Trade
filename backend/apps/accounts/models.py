import uuid
from django.db import models
from django.contrib.auth.models import User

class Profile(models.Model):
    ROLE_CHOICES = (
        ('buyer', 'Buyer / Importer'),
        ('supplier', 'Supplier / Exporter'),
    )

    TIER_CHOICES = (
        ('basic', 'Basic'),
        ('verified', 'Verified Exporter'),
        ('gold', 'Gold Shield'),
    )

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile', null=True, blank=True)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='buyer')
    company_name = models.CharField(max_length=255, default='')
    contact_name = models.CharField(max_length=255, blank=True, default='')
    email = models.EmailField(blank=True, default='')
    country = models.CharField(max_length=100, blank=True, default='')
    city = models.CharField(max_length=100, blank=True, default='')
    state = models.CharField(max_length=100, blank=True, default='')
    phone = models.CharField(max_length=50, blank=True, default='')
    whatsapp = models.CharField(max_length=50, blank=True, default='')
    about = models.TextField(blank=True, default='')
    verification_tier = models.CharField(max_length=20, choices=TIER_CHOICES, default='basic')
    is_subscribed = models.BooleanField(default=False)
    subscription_plan = models.CharField(max_length=50, default='free')
    subscription_expires_at = models.DateTimeField(null=True, blank=True)

    certifications = models.JSONField(default=list, blank=True)
    export_ports = models.JSONField(default=list, blank=True)
    destination_ports = models.JSONField(default=list, blank=True)
    industry_categories = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.company_name} ({self.role})"
