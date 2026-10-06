from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Profile

class ProfileSerializer(serializers.ModelSerializer):
    user_id = serializers.CharField(source='user.id', read_only=True)

    class Meta:
        model = Profile
        fields = [
            'id', 'user_id', 'role', 'company_name', 'contact_name', 'email',
            'country', 'city', 'state', 'phone', 'whatsapp', 'about',
            'verification_tier', 'is_subscribed', 'subscription_plan', 'subscription_expires_at',
            'certifications', 'export_ports', 'destination_ports', 'industry_categories', 'created_at'
        ]

class UserSerializer(serializers.ModelSerializer):
    profile = ProfileSerializer(read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'profile']

class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=6)
    role = serializers.ChoiceField(choices=['buyer', 'supplier'], default='buyer')
    company_name = serializers.CharField(required=False, allow_blank=True, default='')
    contact_name = serializers.CharField(required=False, allow_blank=True, default='')
    country = serializers.CharField(required=False, allow_blank=True, default='')
    city = serializers.CharField(required=False, allow_blank=True, default='')

class LoginSerializer(serializers.Serializer):
    email = serializers.CharField()
    password = serializers.CharField(write_only=True)
