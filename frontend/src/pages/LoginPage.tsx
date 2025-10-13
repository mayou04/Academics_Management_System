import { useNavigate, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { GoogleLogin } from "@react-oauth/google";
import { jwtDecode } from "jwt-decode";
import { useAuth } from "@/contexts/AuthContext";
import FullPageContainer from "@/components/FullPageContainer";
import { apiFetch } from "@/lib/utils";
import type { IUser } from "@/types/user";

export interface GoogleCredentialResponse {
  credential?: string;
}

export interface GoogleJwtPayload {
  email: string;
  name: string;
  picture: string;
  [key: string]: unknown;
}

const LoginPage = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/profile";

  useEffect(() => {
    if (isAuthenticated) {
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, navigate, from]);

  const handleGoogleLoginSuccess = async (credentialResponse: GoogleCredentialResponse) => {
    if (credentialResponse.credential) {
      const decoded = jwtDecode<GoogleJwtPayload>(credentialResponse.credential);
      if (decoded?.email.endsWith("@stonybrook.edu")) {
        try {
          const response = await apiFetch<{ data: IUser }>("/users/session", {
            method: "POST",
            headers: {
              Authorization: `Bearer ${credentialResponse.credential}`,
            },
          });

          if (response && "data" in response && response.data) {
            login(response.data, credentialResponse.credential);
            navigate(from, { replace: true });
          } else {
            alert("Failed to retrieve user session.");
          }
        } catch (error) {
          alert(`Login failed: ${error instanceof Error ? error.message : "Unknown error"}`);
        }
      } else {
        alert("Only stonybrook.edu accounts are allowed.");
      }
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
                // Optionally handle error
              }}
              width="100%"
            />
          </div>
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
