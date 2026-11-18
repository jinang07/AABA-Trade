from rest_framework import serializers
from django.contrib.auth.models import User
from .models import Profile


class ProfileSerializer(serializers.ModelSerializer):
    user_id = serializers.CharField(source='user.id', read_only=True)
    contact_name = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    phone = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    whatsapp = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    company_registration_number = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    gst_number = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    pan_number = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    city = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    country = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    state = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    about = serializers.CharField(required=False, allow_blank=True, allow_null=True, default='')
    verification_tier = serializers.CharField(required=False, default='basic')
    is_subscribed = serializers.BooleanField(required=False, default=False)
    subscription_plan = serializers.CharField(required=False, default='free')
    subscription_expires_at = serializers.DateTimeField(required=False, allow_null=True)
    single_lead_credits = serializers.IntegerField(required=False, default=0)
    certifications = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    export_ports = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    destination_ports = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    industry_categories = serializers.ListField(child=serializers.CharField(), required=False, default=list)

    class Meta:
        model = Profile
        fields = [
            'id', 'user_id', 'role', 'company_name', 'contact_name', 'email',
            'country', 'city', 'state', 'phone', 'whatsapp', 'company_registration_number', 'gst_number', 'pan_number', 'about',
            'verification_tier', 'is_subscribed', 'subscription_plan', 'subscription_expires_at', 'single_lead_credits',
            'rating_average', 'rating_count', 'deals_closed_count',
            'certifications', 'export_ports', 'destination_ports', 'industry_categories', 'created_at'
        ]

    def to_internal_value(self, data):
        ret = super().to_internal_value(data)
        str_fields = ['contact_name', 'phone', 'whatsapp', 'company_registration_number', 'gst_number', 'pan_number', 'city', 'country', 'state', 'about']
        for field in str_fields:
            if field in ret and ret[field] is None:
                ret[field] = ''

        # For buyer accounts, synchronize company_registration_number and gst_number for backward-compatibility
        if ret.get('role') == 'buyer' or getattr(self.instance, 'role', None) == 'buyer':
            cr = ret.get('company_registration_number') or ret.get('gst_number') or ''
            if cr:
                ret['company_registration_number'] = cr
                ret['gst_number'] = cr
        return ret

    def to_representation(self, instance):
        ret = super().to_representation(instance)
        role = instance.role
        is_sub = bool(instance.is_subscribed)

        buyer_cr = instance.company_registration_number or (instance.role == 'buyer' and instance.gst_number) or ''
        if role == 'buyer' and buyer_cr:
            ret['company_registration_number'] = buyer_cr

        has_basics = bool(
            instance.company_name and instance.company_name.strip() and
            instance.contact_name and instance.contact_name.strip() and
            instance.phone and instance.phone.strip() and
            instance.country and instance.country.strip() and
            instance.city and instance.city.strip() and
            (instance.role != 'buyer' or bool(buyer_cr and str(buyer_cr).strip()))
        )

        is_profile_complete = bool(
            instance.company_name and instance.company_name.strip() and
            instance.contact_name and instance.contact_name.strip() and
            instance.phone and instance.phone.strip() and
            instance.whatsapp and instance.whatsapp.strip() and
            instance.country and instance.country.strip() and
            instance.city and instance.city.strip() and
            instance.about and len(instance.about.strip()) >= 10 and
            instance.industry_categories and len(instance.industry_categories) > 0 and
            (instance.role != 'buyer' or bool(buyer_cr and str(buyer_cr).strip())) and
            (instance.role != 'supplier' or (instance.gst_number and instance.gst_number.strip() and instance.pan_number and instance.pan_number.strip()))
        )

        if role == 'supplier':
            # Only suppliers with active paid Pro subscriptions get Gold Shield badge.
            # Free plan or non-subscribed suppliers can never receive Gold Shield.
            is_pro = bool(is_sub and instance.subscription_plan in ['annual', 'yearly', 'monthly'])
            if is_pro or (instance.verification_tier == 'gold' and instance.subscription_plan not in ['free', None]):
                ret['verification_tier'] = 'gold'
            elif is_profile_complete or instance.verification_tier == 'verified':
                # Suppliers who completed their profile are Verified
                ret['verification_tier'] = 'verified'
            else:
                ret['verification_tier'] = 'basic'
        elif role == 'buyer':
            # Buyer who has completed profile and has 3+ RFQs (live or past) has Gold Shield. Otherwise verified badge.
            try:
                total_rfqs = instance.rfqs.count()
            except Exception:
                total_rfqs = 0
            ret['total_rfqs_count'] = total_rfqs
            if total_rfqs >= 3:
                ret['verification_tier'] = 'gold'
            elif has_basics or instance.verification_tier in ['verified', 'gold']:
                ret['verification_tier'] = 'verified'
            else:
                ret['verification_tier'] = instance.verification_tier or 'basic'
        return ret


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    # min_length matches AUTH_PASSWORD_VALIDATORS MinimumLengthValidator
    password = serializers.CharField(write_only=True, min_length=8)
    role = serializers.ChoiceField(choices=['buyer', 'supplier'], default='buyer')
    company_name = serializers.CharField(required=False, allow_blank=True, default='')
    contact_name = serializers.CharField(required=False, allow_blank=True, default='')
    phone = serializers.CharField(required=False, allow_blank=True, default='')
    whatsapp = serializers.CharField(required=False, allow_blank=True, default='')
    country = serializers.CharField(required=False, allow_blank=True, default='')
    city = serializers.CharField(required=False, allow_blank=True, default='')
    about = serializers.CharField(required=False, allow_blank=True, default='')
    industry_categories = serializers.ListField(child=serializers.CharField(), required=False, default=list)

    def validate_email(self, value):
        normalized_email = value.lower().strip()
        if User.objects.filter(email__iexact=normalized_email).exists() or User.objects.filter(username__iexact=normalized_email).exists() or Profile.objects.filter(email__iexact=normalized_email, user__isnull=False).exists():
            raise serializers.ValidationError("An account with this email address already exists. Please sign in instead.")
        return normalized_email


class LoginSerializer(serializers.Serializer):
    email = serializers.CharField()
    password = serializers.CharField(write_only=True)
