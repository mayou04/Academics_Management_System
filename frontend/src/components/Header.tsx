import { Link, useLocation } from "react-router-dom";
import { Home } from "lucide-react";
import React, { useEffect, useState } from "react";

const breadcrumbNameMap: { [key: string]: string } = {
  profile: "Profile",
  "course-catalog": "Course Catalog",
  "class-search": "Class Search",
  "my-class": "My Class",
  instructor: "Instructor",
  roster: "Roster",
  console: "Console",
  advisor: "Advisor",
  review: "Review",
  sample: "Sample",
  test: "Test",
  users: "Users",
  search: "Search",
};

const Header = () => {
  const location = useLocation();
  const pathnames = location.pathname.split("/").filter((x) => x);
  const [userName, setUserName] = useState<string | null>(null);

  // Extract SBU_ID from path if present
  const sbuId = pathnames.find((segment) => /^\d+$/.test(segment));

  // Fetch user name when viewing a profile
  useEffect(() => {
    if (sbuId) {
      fetch(`/api/users/${sbuId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.data?.name) {
            setUserName(data.data.name);
          }
        })
        .catch(() => {
          // Silently fail if user fetch fails
          setUserName(null);
        });
    } else {
      setUserName(null);
    }
  }, [sbuId]);

  return (
    <header className="w-full bg-background-header border-b border-border">
      <div className="flex items-center justify-between px-4 py-2">
        <nav className="flex items-center gap-2 text-sm text-text-light">
          <Link to="/" className="flex items-center gap-1 hover:underline">
            <Home className="w-4 h-4" />
          </Link>
          {pathnames.map((value, index) => {
            const last = index === pathnames.length - 1;
            // Check if this is a numeric SBU_ID
            const isNumericId = /^\d+$/.test(value);

            if (isNumericId) {
              // Show user name instead of SBU_ID
              return (
                <React.Fragment key={value}>
                  <span className="mx-1">/</span>
                  <span>{userName || "Loading..."}</span>
                </React.Fragment>
              );
            }

            const to = `/${pathnames.slice(0, index + 1).join("/")}`;
            const name = breadcrumbNameMap[value] || value.charAt(0).toUpperCase() + value.slice(1);
            // 'search' always links back to /search (the search page)
            const linkTo = value === "search" && !last ? "/search" : to;

            return (
              <React.Fragment key={to}>
                <span className="mx-1">/</span>
                {last ? (
                  <span>{name}</span>
                ) : (
                  <Link to={linkTo} className="hover:underline">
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
