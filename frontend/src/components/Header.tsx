import { Link } from "react-router-dom";
import { Home } from "lucide-react";

// TODO: Add dynamic breadcrumbs if needed
const Header = () => {
  return (
    <header className="w-full bg-background border-b">
      <div className="flex items-center justify-between px-4 py-2">
        <nav className="flex items-center gap-2 text-sm text-muted-foreground">
          <Link to="/" className="flex items-center gap-1 hover:underline">
            <Home className="w-4 h-4 mr-1" />
            My Profile
          </Link>
          <span className="mx-1">/</span>
          <span>Overview</span>
        </nav>
        <span className="text-xs text-muted-foreground">Stony Brook University</span>
      </div>
    </header>
  );
};

export default Header;
