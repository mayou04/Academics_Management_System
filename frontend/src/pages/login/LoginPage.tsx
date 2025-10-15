import { useNavigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { useAuth } from "@/contexts/AuthContext";
import FullPageContainer from "@/components/FullPageContainer";
import { useManualApiResource } from "@/hooks/api";
import type { IUser } from "@/types/user";

export interface GoogleCredentialResponse {
  credential?: string;
}

interface LoginResponse {
  user: IUser;
  token: string;
}

const LoginPage = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/profile";

  const { data: loginData, loading, error, fetchNow } = useManualApiResource<LoginResponse>();

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  // Handle successful login response
  useEffect(() => {
    if (loginData?.user && loginData?.token) {
      login(loginData.user, loginData.token);
      navigate(from, { replace: true });
    }
  }, [loginData, login, navigate, from]);

  // Handle login errors
  useEffect(() => {
    if (error) {
      alert(`Login failed: ${error}`);
    }
  }, [error]);

  const handleGoogleLoginSuccess = async (credentialResponse: GoogleCredentialResponse) => {
    if (credentialResponse.credential) {
      await fetchNow("/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          credential: credentialResponse.credential,
        }),
      });
    }
  };

  return (
    <FullPageContainer fullViewport>
      <div className="flex flex-col items-center justify-center w-full h-full">
        <div className="text-center mb-6">
          <img
            src="https://www.stonybrook.edu/far-beyond/img/branding/logo/sbu/primary/300/stony-brook-university-logo-horizontal-300.png"
            alt="Stony Brook University Logo"
            className="mx-auto mb-4 w-40 h-auto object-contain"
            style={{ borderRadius: 0 }}
          />
          <h1 className="text-3xl font-bold mb-1">SAM</h1>
          <h2 className="text-lg text-muted-foreground mb-1">SBU Academics Management</h2>
          <p className="text-sm text-muted-foreground">Stony Brook University</p>
        </div>
        <div className="rounded-lg shadow-md p-6 w-full max-w-md text-center">
          <h2 className="text-xl font-semibold mb-2">Sign in to your account</h2>
          <p className="text-muted-foreground mb-4">Access your academic dashboard and manage your courses</p>
          <div className="flex justify-center w-full mb-4">
            <GoogleLogin
              onSuccess={handleGoogleLoginSuccess}
              onError={() => {
                alert("Google login failed. Please try again.");
              }}
              width="100%"
            />
          </div>
          {loading && <p className="text-sm text-muted-foreground">Signing in...</p>}
          <p className="text-xs text-muted-foreground mt-2">
            By signing in, you agree to the university's terms of service and privacy policy.
          </p>
        </div>
        <p className="text-xs text-muted-foreground mt-6">
          Need help? Contact{" "}
          <a href="#" className="text-primary font-bold">
            IT Support
          </a>
        </p>
      </div>
    </FullPageContainer>
  );
};

export default LoginPage;
