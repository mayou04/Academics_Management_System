import { Link as RouterLink } from "react-router-dom";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Button from "@mui/material/Button";
import Box from "@mui/material/Box";

const Navbar = () => {
  return (
    <AppBar position="static" color="default" elevation={1} sx={{ mb: 2 }}>
      <Toolbar>
        <Box display="flex" gap={2}>
          <Button component={RouterLink} to="/" color="primary" sx={{ fontWeight: 600 }}>
            Home
          </Button>
          <Button component={RouterLink} to="/sample/users" color="primary" sx={{ fontWeight: 600 }}>
            Users
          </Button>
          <Button
            component={RouterLink}
            to="/sample/test/martin/likes/ice-cream?flavor=chocolate"
            color="primary"
            sx={{ fontWeight: 600 }}
          >
            Test Dynamic Routes
          </Button>
        </Box>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
