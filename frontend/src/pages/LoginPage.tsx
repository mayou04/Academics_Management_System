import { useNavigate, useLocation } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { jwtDecode } from "jwt-decode";
import { Box, Paper, Typography, Link, Avatar } from "@mui/material";

import { useAuth } from "@/contexts/AuthContext";
import FullPageContainer from "@/components/misc/FullPageContainer";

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
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || "/profile";

  const handleGoogleLoginSuccess = (credentialResponse: GoogleCredentialResponse) => {
    if (credentialResponse.credential) {
      const decoded = jwtDecode<GoogleJwtPayload>(credentialResponse.credential);
      if (decoded?.email.endsWith("@stonybrook.edu")) {
        login(
          {
            email: decoded.email,
            name: decoded.name,
            picture: decoded.picture,
          },
          credentialResponse.credential,
        );
        navigate(from, { replace: true });
      } else {
        alert("Only stonybrook.edu accounts are allowed.");
      }
    }
  };

  return (
    <FullPageContainer sx={{ backgroundColor: "grey.50" }} fullViewport>
      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          flexGrow: 1,
          width: "100%",
        }}
      >
        <Box sx={{ textAlign: "center", mb: 4 }}>
          <Avatar
            src="https://www.stonybrook.edu/far-beyond/img/branding/logo/sbu/primary/300/stony-brook-university-logo-horizontal-300.png"
            sx={{ width: 150, height: "auto", margin: "0 auto 16px", borderRadius: 0 }}
            imgProps={{ style: { objectFit: "contain" } }}
          />
          <Typography variant="h4" component="h1" fontWeight="bold">
            SAM
          </Typography>
          <Typography variant="h6" color="text.secondary">
            SBU Academics Management
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Stony Brook University
          </Typography>
        </Box>

        <Paper
          elevation={3}
          sx={{
            padding: 4,
            width: "100%",
            maxWidth: 400,
            textAlign: "center",
            borderRadius: 3,
          }}
        >
          <Typography variant="h5" component="h2" fontWeight="600" gutterBottom>
            Sign in to your account
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Access your academic dashboard and manage your courses
          </Typography>
          <Box display="flex" justifyContent="center" width="100%" mb={2}>
            <GoogleLogin
              onSuccess={handleGoogleLoginSuccess}
              onError={() => {
                // Optionally handle error
              }}
              width="100%"
            />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ mt: 2, display: "block" }}>
            By signing in, you agree to the university's terms of service and privacy policy.
          </Typography>
        </Paper>

        <Typography variant="body2" color="text.secondary" sx={{ mt: 4 }}>
          Need help? Contact{" "}
          <Link href="#" color="primary" fontWeight="bold">
            IT Support
          </Link>
        </Typography>
      </Box>
    </FullPageContainer>
  );
};

export default LoginPage;
