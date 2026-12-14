import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import ProtectedRoute from "./components/ProtectedRoute.tsx";
import { CookieBanner } from "./components/CookieBanner.tsx";

// Public routes (small) — eager
import ClaimNew from "./pages/ClaimNew.tsx";
import ClaimStatus from "./pages/ClaimStatus.tsx";
import Privacy from "./pages/Privacy.tsx";

// Heavy / rarely-used routes — lazy split
const AdminLogin = lazy(() => import("./pages/AdminLogin.tsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.tsx"));
const AdminClaimDetail = lazy(() => import("./pages/AdminClaimDetail.tsx"));
const AdminGoogleCalendarResult = lazy(() => import("./pages/AdminGoogleCalendarResult.tsx"));
const AdminSettings = lazy(() => import("./pages/AdminSettings.tsx"));
const AdminManualClaim = lazy(() => import("./pages/AdminManualClaim.tsx"));
const ClaimChat = lazy(() => import("./pages/ClaimChat.tsx"));
const ClaimChatInvitation = lazy(() => import("./pages/ClaimChatInvitation.tsx"));
const AftersalesBooking = lazy(() => import("./pages/AftersalesBooking.tsx"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe.tsx"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="flex min-h-screen items-center justify-center bg-background">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" aria-label="Laden..." />
  </div>
);

const AuthEmailRedirect = () => {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const hash = window.location.hash ?? "";
    const isPasswordFlow =
      hash.includes("access_token=") &&
      (hash.includes("type=recovery") || hash.includes("type=invite"));

    if (!isPasswordFlow) return;
    sessionStorage.setItem("auth_password_flow", "1");
    if (window.location.pathname !== "/reset-password") {
      window.location.replace(`/reset-password${hash}`);
    }
  }, []);

  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthEmailRedirect />
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/claim/nieuw" element={<ClaimNew />} />
            <Route path="/claim/status" element={<ClaimStatus />} />
            <Route path="/chat-afspraak-uitnodiging/:token" element={<ClaimChatInvitation />} />
            <Route path="/chat-afspraak-uitnodiging" element={<ClaimChatInvitation />} />
            <Route path="/claim/chat-uitnodiging/:token" element={<ClaimChatInvitation />} />
            <Route path="/claim/chat-uitnodiging" element={<ClaimChatInvitation />} />
            <Route path="/claim/chat" element={<ClaimChat />} />
            <Route path="/admin" element={<AdminLogin />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/wachtwoord-vergeten" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/claim/handmatig"
              element={
                <ProtectedRoute>
                  <AdminManualClaim />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/claim/:id"
              element={
                <ProtectedRoute>
                  <AdminClaimDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/google-calendar-result"
              element={
                <ProtectedRoute>
                  <AdminGoogleCalendarResult />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/beheer"
              element={
                <ProtectedRoute>
                  <AdminSettings />
                </ProtectedRoute>
              }
            />
            <Route path="/unsubscribe" element={<Unsubscribe />} />
            <Route path="/aftersales/boeken/:token" element={<AftersalesBooking />} />
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
        <CookieBanner />
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
