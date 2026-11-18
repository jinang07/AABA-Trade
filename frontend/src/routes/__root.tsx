import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import {

  Outlet,

  Link,

  createRootRouteWithContext,

  useRouter,

  useRouterState,

  HeadContent,

  Scripts,

} from "@tanstack/react-router";

import { useEffect, useState, type ReactNode } from "react";
import { AppSplashScreen } from "@/components/aaba/AppSplashScreen";



import appCss from "../styles.css?url";

import { Toaster } from "@/components/ui/sonner";

import { NotificationPromptModal } from "@/components/aaba/NotificationPromptModal";

import { djangoApi } from "@/lib/api";

import { initNativeFeatures } from "@/lib/capacitor";

import { initPushNotifications, syncDeviceFcmToken, requestPushPermissionAndRegister, getPushPermissionStatus } from "@/lib/push-notifications";
import { Capacitor } from "@capacitor/core";



function NotFoundComponent() {

  return (

    <div className="flex min-h-screen items-center justify-center bg-background px-4">

      <div className="max-w-md text-center">

        <h1 className="text-7xl font-bold text-foreground">404</h1>

        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>

        <p className="mt-2 text-sm text-muted-foreground">

          The page you're looking for doesn't exist or has been moved.

        </p>

        <div className="mt-6">

          <Link

            to="/"

            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"

          >

            Go home

          </Link>

        </div>

      </div>

    </div>

  );

}



function ErrorComponent({ error, reset }: { error: any; reset?: () => void }) {

  console.error("Root error boundary caught:", error);

  const router = useRouter();



  return (

    <div className="flex min-h-screen items-center justify-center bg-background px-4">

      <div className="max-w-md text-center">

        <h1 className="text-xl font-semibold tracking-tight text-foreground">

          This page didn't load

        </h1>

        <p className="mt-2 text-sm text-muted-foreground">

          Something went wrong on our end. You can try refreshing or head back home.

        </p>

        <div className="mt-6 flex flex-wrap justify-center gap-2">

          <button

            onClick={() => {

              router.invalidate();

              reset?.();

            }}

            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"

          >

            Try again

          </button>

          <a

            href="/"

            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"

          >

            Go home

          </a>

        </div>

      </div>

    </div>

  );

}



export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({

  head: () => ({

    meta: [

      { charSet: "utf-8" },

      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },

      { title: "AABA — Afro Arab Business Association" },

      {

        name: "description",

        content:

          "Cross-border B2B trade platform connecting verified Indian exporters with African and Arab importers.",

      },

      { name: "author", content: "AABA" },

      { property: "og:title", content: "AABA — Afro Arab Business Association" },

      {

        property: "og:description",

        content:

          "RFQs, quotes, shipment tracking and trade compliance for India–Africa–Arab trade.",

      },

      { property: "og:type", content: "website" },

      { name: "twitter:card", content: "summary_large_image" },

    ],

    links: [

      { rel: "stylesheet", href: appCss },

      { rel: "preconnect", href: "https://fonts.googleapis.com" },

      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },

      {

        rel: "stylesheet",

        href: "https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300;0,400;0,500;0,600;0,700;0,800;1,400;1,500;1,600;1,700&family=JetBrains+Mono:wght@400;500;600;700&display=swap",

      },

      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },

      { rel: "icon", href: "/favicon.ico", sizes: "any" },

    ],

  }),

  shellComponent: RootShell,

  component: RootComponent,

  notFoundComponent: NotFoundComponent,

  errorComponent: ErrorComponent,

});



function RootShell({ children }: { children: ReactNode }) {

  if (typeof document !== "undefined") {

    return <>{children}</>;

  }

  return (

    <html lang="en">

      <head>

        <HeadContent />

      </head>

      <body>

        {children}

        <Scripts />

      </body>

    </html>

  );

}



let hasShownInitialAppSplash = false;

function RootComponent() {
  const [showSplash, setShowSplash] = useState(() => !hasShownInitialAppSplash);

  const handleSplashFinish = () => {
    hasShownInitialAppSplash = true;
    setShowSplash(false);
  };

  const { queryClient } = Route.useRouteContext();

  const router = useRouter();

  const isNavigating = useRouterState({

    select: (s) => s.status === "pending",

  });



  useEffect(() => {

    initNativeFeatures();
    syncDeviceFcmToken();

    if (Capacitor.isNativePlatform()) {
      getPushPermissionStatus().then((perm) => {
        if (perm === "prompt") {
          requestPushPermissionAndRegister().catch(() => {});
        }
      });
    }

    initPushNotifications((targetLink) => {

      if (targetLink && targetLink.startsWith("/")) {

        setTimeout(() => {

          try {

            router.navigate({ href: targetLink });

          } catch {

            window.location.href = targetLink;

          }

        }, 300);

      }

    });



    const { data } = djangoApi.auth.onAuthStateChange((event) => {

      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;

      if (event === "SIGNED_IN") {
        if (Capacitor.isNativePlatform()) {
          requestPushPermissionAndRegister().catch(() => {});
        }
        syncDeviceFcmToken();

        const storedToken = typeof window !== "undefined" ? localStorage.getItem("aaba_fcm_token") : null;

        if (storedToken) {

          djangoApi.auth.updateFcmToken(storedToken).catch(() => {});

        }

      }

      router.invalidate();

      if (event !== "SIGNED_OUT") queryClient.invalidateQueries();

    });

    return () => data.subscription.unsubscribe();

  }, [router, queryClient]);



  return (

    <QueryClientProvider client={queryClient}>
      {showSplash && (
        <AppSplashScreen
          minDuration={1600}
          isLoading={isNavigating}
          onFinish={handleSplashFinish}
        />
      )}

      {isNavigating && <div className="route-progress-line" />}

      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}

      <Outlet />

      <Toaster position="top-right" richColors />

      <NotificationPromptModal />

    </QueryClientProvider>

  );

}

