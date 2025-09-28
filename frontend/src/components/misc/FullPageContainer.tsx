import { Box } from "@mui/material";
import type { ReactNode } from "react";

interface FullPageContainerProps {
  children: ReactNode;
  sx?: object;
  fullViewport?: boolean;
}

const FullPageContainer = ({ children, sx = {}, fullViewport = false }: FullPageContainerProps) => (
  <Box
    sx={{
      minHeight: "100vh",
      width: fullViewport ? "100vw" : "100%",
      height: "100vh",
      display: "flex",
      flexDirection: "column",
      alignItems: "stretch",
      justifyContent: "flex-start",
      backgroundColor: "background.default",
      position: fullViewport ? "fixed" : "relative",
      top: fullViewport ? 0 : undefined,
      left: fullViewport ? 0 : undefined,
      p: 0,
      ...sx,
    }}
  >
    {children}
  </Box>
);

export default FullPageContainer;
