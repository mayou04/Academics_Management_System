import { Link, useLocation } from "react-router-dom";
import { Home } from "lucide-react";
import React from "react";

const breadcrumbNameMap: { [key: string]: string } = {
  profile: "My Profile",
  "course-catalog": "Course Catalog",
  "class-search": "Class Search",
  "my-class": "My Class",
  instructor: "Instructor",
  roster: "Roster",
  console: "Console",
  "student-search": "Student Search",
  advisor: "Advisor",
  review: "Review",
  sample: "Sample",
  test: "Test",
  users: "Users",
};

const Header = () => {
  const location = useLocation();
  const pathnames = location.pathname.split("/").filter((x) => x);

  return (
    <header className="w-full bg-background-header border-b border-border">
      <div className="flex items-center justify-between px-4 py-2">
        <nav className="flex items-center gap-2 text-sm text-text-light">
          <Link to="/" className="flex items-center gap-1 hover:underline">
            <Home className="w-4 h-4" />
          </Link>
          {pathnames.map((value, index) => {
            const last = index === pathnames.length - 1;
            const to = `/${pathnames.slice(0, index + 1).join("/")}`;
            const name = breadcrumbNameMap[value] || value.charAt(0).toUpperCase() + value.slice(1);

            return (
              <React.Fragment key={to}>
                <span className="mx-1">/</span>
                {last ? (
                  <span>{name}</span>
                ) : (
                  <Link to={to} className="hover:underline">
                    {name}
                  </Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
        <span className="text-xs text-text-light">Stony Brook University</span>
      </div>
    </header>
  );
};

export default Header;
