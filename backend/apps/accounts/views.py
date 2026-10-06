from rest_framework import status, viewsets
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.authtoken.models import Token
from django.contrib.auth.models import User
from django.contrib.auth import authenticate
from .models import Profile
from .serializers import ProfileSerializer, UserSerializer, RegisterSerializer, LoginSerializer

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
        country = serializer.validated_data.get('country', '')
        city = serializer.validated_data.get('city', '')

        if User.objects.filter(username=email).exists() or User.objects.filter(email=email).exists():
            return Response({'error': 'A user with this email already exists.'}, status=status.HTTP_400_BAD_REQUEST)

        user = User.objects.create_user(username=email, email=email, password=password)
        profile = Profile.objects.create(
            user=user,
            email=email,
            role=role,
            company_name=company_name,
            contact_name=contact_name,
            country=country,
            city=city,
            verification_tier='basic'
        )

        token, _ = Token.objects.get_or_create(user=user)

        return Response({
            'token': token.key,
            'user': {
                'id': str(user.id),
                'email': user.email,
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
            # Check by email if username is different
            try:
                u = User.objects.get(email=email)
                user = authenticate(username=u.username, password=password)
            except User.DoesNotExist:
                user = None

        if not user:
            return Response({'error': 'Invalid email or password.'}, status=status.HTTP_401_UNAUTHORIZED)

        token, _ = Token.objects.get_or_create(user=user)
        profile = getattr(user, 'profile', None)

        return Response({
            'token': token.key,
            'user': {
                'id': str(user.id),
                'email': user.email,
            },
            'profile': ProfileSerializer(profile).data if profile else None
        })

class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        if request.auth and isinstance(request.auth, Token):
            request.auth.delete()
        return Response({'success': True})

class CurrentUserView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        if not request.user.is_authenticated:
            return Response({'user': None, 'profile': None})

        profile = getattr(request.user, 'profile', None)
        return Response({
            'user': {
                'id': str(request.user.id),
                'email': request.user.email,
            },
            'profile': ProfileSerializer(profile).data if profile else None
        })

class ProfileViewSet(viewsets.ModelViewSet):
    queryset = Profile.objects.all().order_by('-created_at')
    serializer_class = ProfileSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        qs = super().get_queryset()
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
