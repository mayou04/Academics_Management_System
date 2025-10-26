// LoginPage.tsx
import { useEffect, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "@/contexts/AuthContext";
import FullPageContainer from "@/components/FullPageContainer";
import { useManualApiResource } from "@/hooks/api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { User } from "@app-types";

interface LoginResponse {
  type: "simple";
  success: boolean;
  message: string;
  data: { user: User; token: string };
  statusCode: number;
}

const LoginPage = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/profile";
  const [bypassEmail, setBypassEmail] = useState("");

  const { data: loginData, loading, error, fetchNow } = useManualApiResource<LoginResponse>();

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  useEffect(() => {
    if (loginData?.data?.user && loginData?.data?.token) {
      login(loginData.data.user, loginData.data.token);
      navigate(from, { replace: true });
    }
  }, [loginData, login, navigate, from]);

  useEffect(() => {
    if (error) {
      alert(`Login failed: ${error}`);
    }
  }, [error]);

  const handleGoogleLoginSuccess = async (credentialResponse: { credential?: string }) => {
    if (credentialResponse.credential) {
      await fetchNow("/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ credential: credentialResponse.credential }),
      });
    }
  };

  const handleBypassLogin = async () => {
    if (!bypassEmail.trim()) return;
    await fetchNow("/auth/bypass", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: bypassEmail.trim() }),
    });
  };

  return (
    <FullPageContainer fullViewport>
      <div className="flex flex-col items-center justify-center w-full h-full">
        <div className="text-center mb-6">
          <img
            src="https://www.stonybrook.edu/far-beyond/img/branding/logo/sbu/primary/300/stony-brook-university-logo-horizontal-300.png"
            alt="Stony Brook University Logo"
            className="mx-auto mb-4 w-40 h-auto object-contain"
          />
          <h1 className="text-3xl font-bold mb-1">SAM</h1>
          <h2 className="text-lg text-muted-foreground mb-1">SBU Academics Management</h2>
          <p className="text-sm text-muted-foreground">Stony Brook University</p>
        </div>

        <div className="rounded-lg shadow-md p-6 w-full max-w-md">
          <h2 className="text-xl font-semibold mb-2">Sign in to your account</h2>
          <p className="text-muted-foreground mb-4">Access your academic dashboard</p>

          {/* Google Login */}
          <div className="flex justify-center w-full mb-4">
            <GoogleLogin
              onSuccess={handleGoogleLoginSuccess}
              onError={() => alert("Google login failed. Please try again.")}
              width="100%"
            />
          </div>

          {/* Divider */}
          <div className="relative my-6">
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-background px-2 text-muted-foreground">Or bypass with email</span>
            </div>
          </div>

          {/* Bypass Login */}
          <div className="space-y-3">
            <Input
              type="email"
              placeholder="Enter email (e.g., john@stonybrook.edu)"
              value={bypassEmail}
              onChange={(e) => setBypassEmail(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleBypassLogin()}
              className="bg-background"
            />
            <Button onClick={handleBypassLogin} disabled={loading || !bypassEmail.trim()} className="w-full">
              {loading ? "Signing in..." : "Bypass Login"}
            </Button>
          </div>

          <p className="text-xs text-muted-foreground mt-4 text-center">
            By signing in, you agree to the university's terms of service.
          </p>
        </div>
      </div>
    </FullPageContainer>
  );
};

export default LoginPage;
