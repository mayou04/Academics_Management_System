import { AppBar, Toolbar, Typography, Box, Breadcrumbs, Link } from "@mui/material";
import { Home, NavigateNext } from "@mui/icons-material";

const Header = () => {
  return (
    <AppBar
      position="static"
      color="default"
      elevation={0}
      sx={{
        backgroundColor: "background.paper",
        borderBottom: "1px solid #E0E0E0",
      }}
    >
      <Toolbar>
        <Box sx={{ flexGrow: 1 }}>
          <Breadcrumbs separator={<NavigateNext fontSize="small" />} aria-label="breadcrumb">
            <Link underline="hover" sx={{ display: "flex", alignItems: "center" }} color="inherit" href="/">
              <Home sx={{ mr: 0.5 }} fontSize="inherit" />
              My Profile
            </Link>
            <Typography color="text.primary">Overview</Typography>
          </Breadcrumbs>
        </Box>
        <Typography variant="subtitle1" color="text.secondary">
          Stony Brook University
        </Typography>
      </Toolbar>
    </AppBar>
  );
};

export default Header;
