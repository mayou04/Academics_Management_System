import { Box, Typography, Button } from "@mui/material";
import type { ReactNode } from "react";
import FullPageContainer from "@/components/misc/FullPageContainer";

interface FullPageMessageProps {
  title: string;
  message: string;
  buttonText?: string;
  onButtonClick?: () => void;
  children?: ReactNode;
}

const FullPageMessage = ({ title, message, buttonText, onButtonClick, children }: FullPageMessageProps) => (
  <FullPageContainer sx={{ justifyContent: "center", alignItems: "center" }} fullViewport>
    <Box textAlign="center">
      <Typography variant="h1" fontWeight={700} gutterBottom sx={{ fontSize: { xs: "2.5rem", md: "3.5rem" } }}>
        {title}
      </Typography>
      <Typography variant="h4" color="text.secondary" gutterBottom sx={{ fontSize: { xs: "1.25rem", md: "2rem" } }}>
        {message}
      </Typography>
      {children}
      {buttonText && onButtonClick && (
        <Button
          variant="contained"
          color="primary"
          sx={{ mt: 2, fontSize: "1.25rem", px: 4, py: 1.5 }}
          onClick={onButtonClick}
        >
          {buttonText}
        </Button>
      )}
    </Box>
  </FullPageContainer>
);

export default FullPageMessage;
