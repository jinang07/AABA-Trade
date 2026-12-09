import os
import logging
from pathlib import Path

logger = logging.getLogger(__name__)

_firebase_initialized = False

def get_firebase_app():
    """
    Initializes and returns Firebase Admin app using firebase-service-account.json if available.
    """
    global _firebase_initialized
    if _firebase_initialized:
        return True

    try:
        import firebase_admin
        from firebase_admin import credentials

        # Look for credentials file in backend root or environment
        base_dir = Path(__file__).resolve().parent.parent.parent
        cred_path = os.environ.get('FIREBASE_CREDENTIALS', str(base_dir / 'firebase-service-account.json'))

        if os.path.exists(cred_path):
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred)
            _firebase_initialized = True
            logger.info("Firebase Admin initialized successfully from: %s", cred_path)
            return True
        else:
            logger.info(
                "firebase-service-account.json not found at %s. Push notifications to closed devices will be queued/logged.",
                cred_path
            )
            return False
    except ImportError:
        logger.warning("firebase_admin library not installed. Run: pip install firebase-admin")
        return False
    except Exception as e:
        logger.error("Failed to initialize Firebase Admin: %s", e)
        return False


def dispatch_push_notification(recipient_profile, title: str, body: str, link: str = ""):
    """
    Dispatches a real-time high-priority push notification to an Android device.
    Configured specifically to wake up closed/killed apps and pop up a heads-up banner.
    """
    if not recipient_profile or not getattr(recipient_profile, 'fcm_token', None):
        return False

    fcm_token = recipient_profile.fcm_token.strip()
    if not fcm_token:
        return False

    if not get_firebase_app():
        logger.info(
            "[PUSH SIMULATION] To: %s (%s) | Title: %s | Body: %s",
            recipient_profile.company_name, fcm_token[:15] + "...", title, body
        )
        return False

    try:
        from firebase_admin import messaging

        message = messaging.Message(
            notification=messaging.Notification(
                title=title,
                body=body,
            ),
            android=messaging.AndroidConfig(
                priority="high",
                notification=messaging.AndroidNotification(
                    channel_id="aaba_trade_alerts_v2",
                    priority="high",
                    default_sound=True,
                    default_vibrate_timings=True,
                ),
            ),
            apns=messaging.APNSConfig(
                headers={"apns-priority": "10"},
                payload=messaging.APNSPayload(
                    aps=messaging.Aps(
                        sound="default",
                        badge=1,
                    ),
                ),
            ),
            data={
                "link": str(link or "/notifications"),
                "recipient_id": str(recipient_profile.id),
                "title": str(title),
                "body": str(body),
            },
            token=fcm_token,
        )

        response = messaging.send(message)
        logger.info("FCM push successfully delivered: %s", response)
        return True
    except Exception as exc:
        logger.error("Error sending FCM push: %s", exc)
        return False
