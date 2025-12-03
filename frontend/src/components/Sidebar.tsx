/**
 * Sidebar Component - Navigation sidebar for all user roles
 * TP: Claude Sonnet 4.5 - Made avatar/name clickable for profile navigation, removed "My Profile" tab for students
 */
import { useContext, useState } from "react";
import { NavLink } from "react-router-dom";
import { UserRole } from "@shared/user";
import { useAuth } from "@/contexts/AuthContext";
import { RoleContext, type RoleContextType } from "@/contexts/RoleContext";
import { Button } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import {
  Menu,
  AppWindow,
  GraduationCap,
  BookOpen,
  Search,
  CalendarDays,
  User,
  LogOut,
  ClipboardList,
  LayoutList,
  Settings2,
  Clock,
  Users,
  BookMarked,
  UserCheck,
  ShieldAlert,
  Inbox,
} from "lucide-react";

// Define navigation links for each role
const navLinks = {
  [UserRole.Student]: [
    { text: "My Profile", icon: User, path: "/profile" },
    { text: "Course Catalog", icon: BookOpen, path: "/course-catalog" },
    { text: "Class Search", icon: Search, path: "/class-search" },
    { text: "Schedule Planner", icon: CalendarDays, path: "/schedule-planner" },
    { text: "Course Registration", icon: ClipboardList, path: "/course-registration" },
    { text: "Declare Programs", icon: GraduationCap, path: "/programs/declare" },
  ],
  [UserRole.Instructor]: [
    { text: "My Class", icon: BookMarked, path: "/my-class" },
    { text: "Course Catalog", icon: BookOpen, path: "/course-catalog" },
    { text: "Class Search", icon: Search, path: "/class-search" },
  ],
  [UserRole.AcademicAdvisor]: [
    { text: "User Search", icon: Search, path: "/user-search" },
    { text: "Class Search", icon: Search, path: "/class-search" },
    { text: "Roster", icon: LayoutList, path: "/advisor/roster" },
    { text: "Plan Review", icon: UserCheck, path: "/advisor/review" },
    { text: "Requests", icon: Inbox, path: "/advisor/requests" },
    { text: "Registration Holds", icon: ShieldAlert, path: "/advisor/holds" },
  ],
  [UserRole.Registrar]: [
    { text: "Console", icon: Settings2, path: "/console" },
    { text: "Course Catalog", icon: BookOpen, path: "/course-catalog" },
    { text: "Class Search", icon: Search, path: "/class-search" },
    { text: "Date Settings", icon: Clock, path: "/settings/date" },
    { text: "User Search", icon: User, path: "/user-search" },
  ],
};

export const SIDEBAR_WIDTH = 280;
export const SIDEBAR_COLLAPSED_WIDTH = 64;

const Sidebar = () => {
  const { user, logout } = useAuth();
  const { role } = useContext(RoleContext) as RoleContextType;
  const [collapsed, setCollapsed] = useState(false);
  const width = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH;
  const currentNavItems = navLinks[role] || navLinks[UserRole.Student]; // Default to student view

  return (
    <aside
      className={`flex flex-col h-screen border-r bg-background-sidebar transition-all duration-200 ${collapsed ? "w-16" : "w-72"}`}
      style={{ width }}
    >
      <div className="flex items-center gap-2 p-4">
        {!collapsed && (
          <>
            <span className="text-primary font-bold text-xl">SAM</span>
            <span className="text-xs text-text-light">SBU Academics Management</span>
          </>
        )}
        <Button
          variant="ghost"
          size="icon"
          className="ml-auto"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed((c) => !c)}
        >
          {collapsed ? <Menu className="w-5 h-5" /> : <AppWindow className="w-5 h-5" />}
        </Button>
      </div>
      <Separator />
      <div className="flex-1 overflow-y-auto p-2">
        {!collapsed && <span className="text-[10px] uppercase text-muted-foreground tracking-widest">Navigation</span>}
        <nav className="mt-2 space-y-1">
          {currentNavItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.text}
                to={item.path}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium transition-colors ${
                    collapsed ? "justify-center" : "justify-start"
                  } ${
                    isActive ? "bg-primary-light text-primary" : "text-text hover:bg-secondary-light hover:text-text"
                  }`
                }
              >
                <Icon className="w-5 h-5" />
                {!collapsed && <span>{item.text}</span>}
              </NavLink>
            );
          })}
        </nav>
      </div>
      <div className="p-4 mt-auto">
        <Separator className="my-2" />
        <NavLink
          to={user?.SBU_ID ? `/user-search/${user.SBU_ID}` : "/profile"}
          className="flex items-center gap-2 mb-2 p-2 rounded-lg hover:bg-secondary-light transition-colors"
        >
          <Avatar>
            {user?.picture ? (
              <img src={user.picture} alt={user?.name || "?"} />
            ) : (
              <span>{user?.name ? user.name[0] : "?"}</span>
            )}
          </Avatar>
          {!collapsed && (
            <div>
              <div className="font-semibold text-sm">{user?.name || "Student"}</div>
              <div className="text-xs text-text-light">{user?.email || ""}</div>
            </div>
          )}
        </NavLink>
        <Button
          variant="ghost"
          className={`w-full mt-1 flex items-center gap-3 rounded-lg px-2 py-2 text-sm font-medium ${collapsed ? "justify-center" : "justify-start"}`}
          onClick={logout}
        >
          <LogOut className="w-5 h-5" />
          {!collapsed && <span>SIGN OUT</span>}
        </Button>
      </div>
    </aside>
  );
};

export default Sidebar;
