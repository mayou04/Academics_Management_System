import {
  Box,
  Typography,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Avatar,
  Divider,
  IconButton,
} from "@mui/material";
import { Menu, Window } from "@mui/icons-material";
import { useAuth } from "@/contexts/AuthContext";
import { Person, Book, Search, CalendarMonth, AppRegistration, Logout } from "@mui/icons-material";
import { NavLink } from "react-router-dom";

const navItems = [
  { text: "My Profile", icon: <Person />, path: "/profile" },
  { text: "Course Catalog", icon: <Book />, path: "/course-catalog" },
  { text: "Class Search", icon: <Search />, path: "/class-search" },
  { text: "Schedule Planner", icon: <CalendarMonth />, path: "/schedule-planner" },
  { text: "Course Registration", icon: <AppRegistration />, path: "/course-registration" },
];

export const SIDEBAR_WIDTH = 280;
export const SIDEBAR_COLLAPSED_WIDTH = 64;

import { useState } from "react";

const Sidebar = () => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const width = collapsed ? SIDEBAR_COLLAPSED_WIDTH : SIDEBAR_WIDTH;
  return (
    <Box
      sx={{
        width,
        flexShrink: 0,
        bgcolor: "background.paper",
        borderRight: "1px solid #E0E0E0",
        display: "flex",
        flexDirection: "column",
        height: "100vh",
        transition: "width 0.2s",
      }}
    >
      <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 2 }}>
        {!collapsed && (
          <>
            <Typography variant="h5" sx={{ color: "primary.main", fontWeight: "bold" }}>
              SAM
            </Typography>
            <Typography variant="body2">SBU Academics Management</Typography>
          </>
        )}
        <IconButton
          size="small"
          sx={{ ml: "auto" }}
          onClick={() => setCollapsed((c) => !c)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? <Menu /> : <Window />}
        </IconButton>
      </Box>
      <Divider />
      <Box sx={{ flexGrow: 1, overflowY: "auto", p: 2 }}>
        {!collapsed && (
          <Typography variant="overline" color="text.secondary">
            Navigation
          </Typography>
        )}
        <List>
          {navItems.map((item) => (
            <ListItem key={item.text} disablePadding sx={{ my: 0.5 }}>
              <ListItemButton
                component={NavLink}
                to={item.path}
                sx={{
                  borderRadius: 2,
                  minHeight: 48,
                  justifyContent: collapsed ? "center" : "flex-start",
                  px: collapsed ? 1 : 2,
                  "&.active": {
                    backgroundColor: "primary.main",
                    color: "white",
                    "& .MuiListItemIcon-root": {
                      color: "white",
                    },
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 0, mr: collapsed ? 0 : 2 }}>{item.icon}</ListItemIcon>
                {!collapsed && <ListItemText primary={item.text} />}
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Box>
      <Box sx={{ p: 2, mt: "auto" }}>
        <Divider sx={{ my: 2 }} />
        <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 2 }}>
          <Avatar src={user?.picture} sx={{ bgcolor: "primary.main" }}>
            {user?.name ? user.name[0] : "?"}
          </Avatar>
          {!collapsed && (
            <Box>
              <Typography variant="subtitle1" fontWeight="600">
                {user?.name || "Student"}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {user?.email || ""}
              </Typography>
            </Box>
          )}
        </Box>
        <ListItemButton sx={{ borderRadius: 2, justifyContent: collapsed ? "center" : "flex-start" }} onClick={logout}>
          <ListItemIcon sx={{ minWidth: 0, mr: collapsed ? 0 : 2 }}>
            <Logout />
          </ListItemIcon>
          {!collapsed && <ListItemText primary="SIGN OUT" />}
        </ListItemButton>
      </Box>
    </Box>
  );
};

export default Sidebar;
