import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Button from "@mui/material/Button";
import { Link as RouterLink, type Path } from "react-router-dom";

type NavLinkProps = {
  to: string | Partial<Path>;
  children: React.ReactNode;
};

const NavLink = (props: NavLinkProps) => {
  return (
    <Button
      component={RouterLink}
      to={props.to}
      color="primary"
      variant="text"
      className="font-semibold px-[0.75rem] text-base min-w-0 rounded transition-colors duration-150 hover:bg-blue-100 hover:text-blue-700 focus:bg-blue-200 focus:text-blue-800"
    >
      {props.children}
    </Button>
  );
};

const Navbar = () => {
  return (
    <AppBar
      position="static"
      elevation={0}
      className="bg-white/90 border-b border-gray-200 shadow-sm !h-[3rem] backdrop-blur-[0.25rem] flex justify-center text-[#213547]"
    >
      <Toolbar className="gap-6 min-h-0 !h-[3rem]">
        <NavLink to="/">Home</NavLink>
        <NavLink to="/sample/users">Users</NavLink>
        <NavLink to="/sample/test/martin/likes/ice-cream?flavor=chocolate">Test Dynamic Routes</NavLink>
      </Toolbar>
    </AppBar>
  );
};

export default Navbar;
