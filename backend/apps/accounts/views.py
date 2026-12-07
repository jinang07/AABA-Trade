import random
import datetime
import logging
from django.utils import timezone
from django.core.mail import send_mail
from django.conf import settings
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated, IsAuthenticatedOrReadOnly
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from .models import Profile, PasswordResetOTP
from .serializers import ProfileSerializer, RegisterSerializer, LoginSerializer

logger = logging.getLogger(__name__)


class RegisterView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email'].lower().strip()
        password = serializer.validated_data['password']
        role = serializer.validated_data.get('role', 'buyer')
        company_name = serializer.validated_data.get('company_name', '')
        contact_name = serializer.validated_data.get('contact_name', '')
        phone = serializer.validated_data.get('phone', '')
        whatsapp = serializer.validated_data.get('whatsapp', '')
        country = serializer.validated_data.get('country', '')
        city = serializer.validated_data.get('city', '')
        about = serializer.validated_data.get('about', '')
        industry_categories = serializer.validated_data.get('industry_categories', [])

        if User.objects.filter(username__iexact=email).exists() or User.objects.filter(email__iexact=email).exists() or Profile.objects.filter(email__iexact=email, user__isnull=False).exists():
            return Response({'error': 'An account with this email address already exists. Please sign in instead.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(username=email, email=email, password=password)

        profile = Profile.objects.filter(email__iexact=email, user__isnull=True).first()
        if profile:
            profile.user = user
            profile.role = role
            if company_name:
                profile.company_name = company_name
            if contact_name:
                profile.contact_name = contact_name
            if phone:
                profile.phone = phone
            if whatsapp:
                profile.whatsapp = whatsapp
            if country:
                profile.country = country
            if city:
                profile.city = city
            if about:
                profile.about = about
            if industry_categories:
                profile.industry_categories = industry_categories
            profile.save()
        else:
            profile = Profile.objects.create(
                user=user,
                email=email,
                role=role,
                company_name=company_name or email.split('@')[0],
                contact_name=contact_name or email.split('@')[0],
                phone=phone,
                whatsapp=whatsapp or phone,
                country=country,
                city=city,
                about=about or (f"Verified importer from {city or country}." if role == 'buyer' else f"Exporter from {city or country}."),
                industry_categories=industry_categories,
                verification_tier='basic'
            )

        token, _ = Token.objects.get_or_create(user=user)

        return Response({
            'token': token.key,
            'user': {
                'id': str(user.id),
                'email': user.email or user.username,
            },
            'profile': ProfileSerializer(profile).data
        }, status=status.HTTP_201_CREATED)


class LoginView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

        email = serializer.validated_data['email'].lower().strip()
        password = serializer.validated_data['password']

        user = authenticate(username=email, password=password)
        if not user:
            # Check by email or username if differs or has different casing/formatting
            matching_users = (
                User.objects.filter(email__iexact=email) |
                User.objects.filter(username__iexact=email)
            )
            for u in matching_users.distinct():
                user = authenticate(username=u.username, password=password)
                if user:
                    break

        if not user:
            return Response({'error': 'Invalid email or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        token, _ = Token.objects.get_or_create(user=user)

        profile = getattr(user, 'profile', None)
        if not profile:
            profile = Profile.objects.filter(email__iexact=user.email).first()
            if profile and not profile.user:
                profile.user = user
                profile.save()
            elif not profile:
                profile = Profile.objects.create(
                    user=user,
                    email=user.email or user.username,
                    role='buyer',
                    company_name=user.username.split('@')[0],
                    contact_name=user.username.split('@')[0],
                    verification_tier='basic'
                )

        return Response({
            'token': token.key,
            'user': {
                'id': str(user.id),
                'email': user.email or user.username,
                'is_staff': bool(user.is_staff or user.is_superuser),
                'is_superuser': bool(user.is_superuser),
            },
            'profile': ProfileSerializer(profile).data if profile else None
        })


class LogoutView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request):
        auth_header = request.headers.get('Authorization', '')
        if auth_header.startswith('Token '):
            token_key = auth_header.split(' ')[1].strip()
            token = Token.objects.filter(key=token_key).first()
            if token:
                if token.user:
                    profile = getattr(token.user, 'profile', None)
                    if profile:
                        profile.fcm_token = None
                        profile.save(update_fields=['fcm_token'])
                token.delete()
        return Response({'success': True})


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, 'profile', None)
        if not profile:
            profile = Profile.objects.filter(email__iexact=request.user.email).first()
            if profile and not profile.user:
                profile.user = request.user
                profile.save()

        return Response({
            'user': {
                'id': str(request.user.id),
                'email': request.user.email or request.user.username,
                'is_staff': bool(request.user.is_staff or request.user.is_superuser),
                'is_superuser': bool(request.user.is_superuser),
            },
            'profile': ProfileSerializer(profile).data if profile else None
        })


class UpdateFcmTokenView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        fcm_token = str(request.data.get('fcm_token', '')).strip()
        profile = getattr(request.user, 'profile', None)
        if not profile:
            profile = Profile.objects.filter(email__iexact=request.user.email).first()
            if profile and not profile.user:
                profile.user = request.user
                profile.save()
        if profile:
            if fcm_token:
                # Remove this device token from any other profiles so previous accounts on this device don't receive notifications
                Profile.objects.filter(fcm_token=fcm_token).exclude(id=profile.id).update(fcm_token=None)
            profile.fcm_token = fcm_token or None
            profile.save(update_fields=['fcm_token'])
            return Response({'success': True, 'fcm_token': profile.fcm_token})
        return Response({'error': 'Profile not found'}, status=404)


class ProfileViewSet(viewsets.ModelViewSet):
    queryset = Profile.objects.all().order_by('-created_at')
    serializer_class = ProfileSerializer
    # Read access is public; write operations (POST/PATCH/PUT/DELETE) require auth.
    permission_classes = [IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        qs = super().get_queryset()
        id_param = self.request.query_params.get('id') or self.request.query_params.get('pk')
        if id_param:
            try:
                import uuid
                uuid.UUID(str(id_param))
                qs = qs.filter(id=id_param)
            except Exception:
                qs = qs.none()
        role = self.request.query_params.get('role')
        if role:
            qs = qs.filter(role=role)
        user_id = self.request.query_params.get('user_id')
        if user_id:
            if str(user_id).isdigit():
                qs = qs.filter(user_id=int(user_id))
            else:
                qs = qs.none()
        return qs

    def get_object(self):
        lookup_url_kwarg = self.lookup_url_kwarg or self.lookup_field
        lookup_value = self.kwargs.get(lookup_url_kwarg)

        obj = None

        # 1. 'me' identifier
        if lookup_value == 'me' and self.request.user.is_authenticated:
            profile = getattr(self.request.user, 'profile', None)
            if not profile:
                profile = Profile.objects.filter(email__iexact=self.request.user.email).first()
            if profile:
                obj = profile

        # 2. Try primary key lookup (UUID)
        if obj is None:
            try:
                obj = Profile.objects.get(pk=lookup_value)
            except Profile.DoesNotExist:
                pass
            except Exception:
                # Invalid UUID format — fall through to other lookups
                pass

        # 3. Try finding by user_id (integer)
        if obj is None and str(lookup_value).isdigit():
            try:
                obj = Profile.objects.get(user_id=int(lookup_value))
            except Profile.DoesNotExist:
                pass

        # 4. Try finding by email
        if obj is None:
            try:
                obj = Profile.objects.get(email__iexact=str(lookup_value))
            except Profile.DoesNotExist:
                pass

        if obj is None:
            obj = super().get_object()

        self.check_object_permissions(self.request, obj)
        return obj

    def update(self, request, *args, **kwargs):
        instance = self.get_object()
        user_profile = getattr(request.user, 'profile', None)
        if not request.user.is_staff and instance != user_profile and instance.user != request.user:
            return Response({'error': 'You do not have permission to update this profile.'}, status=status.HTTP_403_FORBIDDEN)
        return super().update(request, *args, **kwargs)

    def destroy(self, request, *args, **kwargs):
        if not request.user.is_staff:
            return Response({'error': 'Only administrators can delete user profiles.'}, status=status.HTTP_403_FORBIDDEN)
        return super().destroy(request, *args, **kwargs)

    def perform_update(self, serializer):
        profile = serializer.save()
        if self.request.user.is_authenticated and not profile.user:
            profile.user = self.request.user
            profile.save(update_fields=['user'])
        _recalculate_tier(profile)

    @action(detail=False, methods=['get', 'patch', 'put'], permission_classes=[IsAuthenticated])
    def me(self, request):
        profile = getattr(request.user, 'profile', None)
        if not profile:
            profile = Profile.objects.filter(email__iexact=request.user.email).first()
            if profile:
                profile.user = request.user
                profile.save()
            else:
                profile = Profile.objects.create(
                    user=request.user,
                    email=request.user.email or request.user.username,
                    role='supplier',
                    company_name=request.user.username.split('@')[0],
                    contact_name=request.user.username.split('@')[0],
                )

        if request.method in ['PATCH', 'PUT']:
            serializer = self.get_serializer(profile, data=request.data, partial=True)
            serializer.is_valid(raise_exception=True)
            self.perform_update(serializer)
            return Response(serializer.data)

        serializer = self.get_serializer(profile)
        return Response(serializer.data)

    @action(detail=True, methods=['post'], permission_classes=[IsAuthenticated])
    def track_catalog_view(self, request, pk=None):
        supplier = self.get_object()
        viewer_profile = getattr(request.user, 'profile', None)
        if not viewer_profile:
            return Response({'error': 'Profile not found'}, status=status.HTTP_400_BAD_REQUEST)

        if viewer_profile.role == 'buyer' and supplier.role == 'supplier' and supplier != viewer_profile:
            from django.utils import timezone
            from datetime import timedelta
            from apps.trade.models import Notification
            recent_cutoff = timezone.now() - timedelta(hours=2)
            already_notified = Notification.objects.filter(
                recipient=supplier,
                notification_type='product_viewed',
                title="A buyer is browsing your product catalog",
                created_at__gte=recent_cutoff
            ).exists()

            if not already_notified:
                Notification.objects.create(
                    recipient=supplier,
                    sender=None,  # Intentionally None: "without exposing any information abut company"
                    notification_type='product_viewed',
                    title="A buyer is browsing your product catalog",
                    message="An interested buyer is currently viewing your company's product catalog and listings.",
                    link=f"/suppliers/{supplier.id}"
                )

        return Response({'status': 'catalog view tracked'})


def _recalculate_tier(profile: Profile) -> None:
    """Recalculate and persist verification_tier based on profile completeness."""
    buyer_cr = profile.company_registration_number or (profile.role == 'buyer' and profile.gst_number) or ''
    is_profile_complete = bool(
        profile.company_name and profile.company_name.strip() and
        profile.contact_name and profile.contact_name.strip() and
        profile.phone and profile.phone.strip() and
        profile.whatsapp and profile.whatsapp.strip() and
        profile.country and profile.country.strip() and
        profile.city and profile.city.strip() and
        profile.about and len(profile.about.strip()) >= 10 and
        profile.industry_categories and len(profile.industry_categories) > 0 and
        (profile.role != 'buyer' or bool(buyer_cr and str(buyer_cr).strip())) and
        (profile.role != 'supplier' or (profile.gst_number and profile.gst_number.strip() and profile.pan_number and profile.pan_number.strip()))
    )
    has_basics = bool(
        profile.company_name and profile.company_name.strip() and
        profile.contact_name and profile.contact_name.strip() and
        profile.phone and profile.phone.strip() and
        profile.country and profile.country.strip() and
        profile.city and profile.city.strip() and
        (profile.role != 'buyer' or bool(buyer_cr and str(buyer_cr).strip()))
    )
    if profile.role == 'supplier':
        is_pro = bool(profile.is_subscribed and profile.subscription_plan in ['annual', 'yearly', 'monthly'])
        if is_pro:
            if profile.verification_tier != 'gold':
                profile.verification_tier = 'gold'
                profile.save(update_fields=['verification_tier'])
        else:
            # Non-pro supplier: verified if profile is complete, otherwise basic
            new_tier = 'verified' if is_profile_complete else 'basic'
            if profile.verification_tier != new_tier:
                profile.verification_tier = new_tier
                profile.save(update_fields=['verification_tier'])
    elif profile.role == 'buyer':
        try:
            count = profile.rfqs.count()
        except Exception:
            count = 0
        if count >= 3:
            if profile.verification_tier != 'gold':
                profile.verification_tier = 'gold'
                profile.save(update_fields=['verification_tier'])
        elif has_basics or profile.verification_tier == 'gold':
            if profile.verification_tier != 'verified':
                profile.verification_tier = 'verified'
                profile.save(update_fields=['verification_tier'])


class ForgotPasswordView(APIView):
    """
    Step 1: User enters email. We verify user existence, generate a 6-digit OTP,
    save it with a 15-minute expiration, and dispatch it via email and log.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        if not email:
            return Response({'error': 'Please provide your account email address.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(username__iexact=email).first() or User.objects.filter(email__iexact=email).first()
        if not user:
            return Response(
                {'error': f'No account found with "{email}". Please check the spelling or sign up for a new account.'},
                status=status.HTTP_404_NOT_FOUND
            )

        # Invalidate any existing unused OTPs for this email
        PasswordResetOTP.objects.filter(email__iexact=email, is_used=False).update(is_used=True)

        # Generate 6-digit numeric OTP
        otp_code = f"{random.randint(100000, 999999)}"
        expires_at = timezone.now() + datetime.timedelta(minutes=15)

        PasswordResetOTP.objects.create(
            email=email,
            otp_code=otp_code,
            expires_at=expires_at,
            is_used=False
        )

        logger.info("🔑 [AABA PASSWORD RESET OTP] Code for %s is: %s (expires in 15 mins)", email, otp_code)

        # Dispatch email
        subject = f"Your AABA Password Reset Code: {otp_code}"
        message = (
            f"Hello,\n\n"
            f"You requested to reset your password for your Afro Arab Business Association (AABA) account.\n\n"
            f"Your 6-digit verification code is:\n\n"
            f"    {otp_code}\n\n"
            f"This code will expire in 15 minutes.\n"
            f"If you did not request this code, you can safely ignore this email.\n\n"
            f"Best regards,\n"
            f"Afro Arab Business Association (AABA)\n"
            f"Support: afroarab9999@gmail.com | +91 9316804404\n"
        )
        html_message = f"""
        <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px; background: #ffffff;">
          <div style="text-align: center; margin-bottom: 24px;">
            <h2 style="color: #061834; margin: 0; font-size: 22px;">Afro Arab Business Association</h2>
            <p style="color: #64748b; font-size: 13px; margin-top: 4px; text-transform: uppercase; letter-spacing: 1px;">Password Reset Verification</p>
          </div>
          <p style="color: #1e293b; font-size: 15px;">Hello,</p>
          <p style="color: #334155; font-size: 15px; line-height: 1.5;">You recently requested to reset the password for your AABA Trade account. Enter the verification code below on the app to continue:</p>
          <div style="background: #f8fafc; border: 1.5px dashed #cbd5e1; border-radius: 12px; padding: 20px; text-align: center; margin: 24px 0;">
            <span style="font-size: 34px; font-weight: 800; letter-spacing: 8px; color: #144891; font-family: monospace;">{otp_code}</span>
          </div>
          <p style="color: #64748b; font-size: 13px; line-height: 1.4;">This code is valid for <strong>15 minutes</strong>. If you did not request a password reset, your account is safe and you can ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
          <p style="color: #94a3b8; font-size: 12px; text-align: center; margin: 0;">Afro Arab Business Association &bull; Cross-border B2B Trade &bull; afroarab9999@gmail.com</p>
        </div>
        """

        try:
            send_mail(
                subject=subject,
                message=message,
                from_email=getattr(settings, 'DEFAULT_FROM_EMAIL', 'afroarab9999@gmail.com'),
                recipient_list=[email],
                html_message=html_message,
                fail_silently=True
            )
        except Exception as mail_err:
            logger.warning("SMTP email dispatch warning: %s (code logged to console: %s)", mail_err, otp_code)

        return Response({
            'success': True,
            'message': 'A 6-digit verification code has been sent to your email address.'
        })


class VerifyResetOtpView(APIView):
    """
    Step 2: Verify if the entered 6-digit code is valid and not expired.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        otp_code = str(request.data.get('otp_code', '')).strip()

        if not email or not otp_code:
            return Response({'error': 'Email and verification code are required.'}, status=status.HTTP_400_BAD_REQUEST)

        valid_otp = PasswordResetOTP.objects.filter(
            email__iexact=email,
            otp_code=otp_code,
            is_used=False,
            expires_at__gte=timezone.now()
        ).first()

        if not valid_otp:
            return Response({'error': 'Invalid or expired verification code. Please request a new one.'}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'valid': True, 'message': 'Code verified successfully.'})


class ResetPasswordWithOtpView(APIView):
    """
    Step 3: Verify OTP and apply new password to user account.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        otp_code = str(request.data.get('otp_code', '')).strip()
        new_password = str(request.data.get('new_password', '')).strip()

        if not email or not otp_code or not new_password:
            return Response({'error': 'Email, verification code, and new password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        if len(new_password) < 6:
            return Response({'error': 'New password must be at least 6 characters long.'}, status=status.HTTP_400_BAD_REQUEST)

        valid_otp = PasswordResetOTP.objects.filter(
            email__iexact=email,
            otp_code=otp_code,
            is_used=False,
            expires_at__gte=timezone.now()
        ).first()

        if not valid_otp:
            return Response({'error': 'Invalid or expired verification code.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.filter(username__iexact=email).first() or User.objects.filter(email__iexact=email).first()
        if not user:
            return Response({'error': 'Account not found.'}, status=status.HTTP_404_NOT_FOUND)

        # Validate password according to Django password policies
        try:
            validate_password(new_password, user=user)
        except ValidationError as e:
            return Response({'error': ' '.join(e.messages)}, status=status.HTTP_400_BAD_REQUEST)

        # Set new password
        user.set_password(new_password)
        user.save()

        # Mark OTP as used
        valid_otp.is_used = True
        valid_otp.save(update_fields=['is_used'])

        # Invalidate old DRF auth tokens for this user
        Token.objects.filter(user=user).delete()

        logger.info("✅ Password reset successfully completed for user: %s", email)

        return Response({
            'success': True,
            'message': 'Password has been reset successfully. You can now sign in with your new password.'
        })


class DeleteAccountView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request):
        return self._delete_account(request)

    def post(self, request):
        return self._delete_account(request)

    def _delete_account(self, request):
        user = request.user
        email = (user.email or user.username or '').strip()

        # Remove DRF auth tokens
        Token.objects.filter(user=user).delete()

        # Remove linked profile (and any unlinked profile matching this email)
        profile = getattr(user, 'profile', None)
        if profile:
            profile.delete()
        if email:
            Profile.objects.filter(email__iexact=email, user__isnull=True).delete()

        user.delete()
        logger.info("🗑️ Account deleted for user: %s", email or user.id)
        return Response({'success': True, 'message': 'Your account has been permanently deleted.'})
