from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    RegisterView,
    LoginView,
    LogoutView,
    CurrentUserView,
    UpdateFcmTokenView,
    ProfileViewSet,
    ForgotPasswordView,
    VerifyResetOtpView,
    ResetPasswordWithOtpView,
    DeleteAccountView,
)

router = DefaultRouter()
router.register(r'profiles', ProfileViewSet, basename='profile')

urlpatterns = [
    path('auth/register/', RegisterView.as_view(), name='register'),
    path('auth/login/', LoginView.as_view(), name='login'),
    path('auth/logout/', LogoutView.as_view(), name='logout'),
    path('auth/user/', CurrentUserView.as_view(), name='current_user'),
    path('auth/fcm_token/', UpdateFcmTokenView.as_view(), name='update_fcm_token'),
    path('auth/forgot_password/', ForgotPasswordView.as_view(), name='forgot_password'),
    path('auth/verify_reset_otp/', VerifyResetOtpView.as_view(), name='verify_reset_otp'),
    path('auth/reset_password/', ResetPasswordWithOtpView.as_view(), name='reset_password'),
    path('auth/delete_account/', DeleteAccountView.as_view(), name='delete_account'),
    path('', include(router.urls)),
]
