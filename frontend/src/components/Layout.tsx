import { Outlet } from "react-router-dom";
import { Box } from "@mui/material";
import Sidebar from "@/components/Sidebar";
import Header from "@/components/Header";

const Layout = () => {
  return (
    <Box sx={{ display: "flex", height: "100vh" }}>
      <Sidebar />
      <Box
        component="main"
        sx={{
          flexGrow: 1,
          display: "flex",
          flexDirection: "column",
          overflow: "auto",
        }}
      >
        <Header />
        <Box sx={{ p: 3, flexGrow: 1, backgroundColor: "background.default" }}>
          <Outlet />
        </Box>
      </Box>
    </Box>
  );
};

export default Layout;
