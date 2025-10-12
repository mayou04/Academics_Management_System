import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const Navbar = () => {
  return (
    <nav className="w-full bg-primary text-primary-foreground px-4 py-2 flex items-center justify-between">
      <span className="font-semibold text-lg">My App</span>
      <Button asChild variant="secondary">
        <Link to="/login">Login</Link>
      </Button>
    </nav>
  );
};

export default Navbar;
