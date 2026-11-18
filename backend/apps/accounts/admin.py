from django.contrib import admin
from .models import Profile


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('company_name', 'contact_name', 'email', 'role', 'country', 'gst_number', 'pan_number', 'verification_tier', 'is_subscribed', 'created_at')
    list_filter = ('role', 'verification_tier', 'is_subscribed', 'country')
    search_fields = ('company_name', 'contact_name', 'email', 'country', 'gst_number', 'pan_number')
    readonly_fields = ('id', 'created_at')
    ordering = ('-created_at',)
