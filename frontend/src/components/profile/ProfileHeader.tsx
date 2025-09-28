import { Box, Typography, Card, CardContent, Avatar, Chip } from "@mui/material";
import { Person } from "@mui/icons-material";
import { useAuth } from "@/contexts/AuthContext";

const ProfileHeader = () => {
  const { user } = useAuth();
  return (
    <Card>
      <CardContent>
        <Box sx={{ display: "flex", alignItems: "center", gap: 3 }}>
          <Avatar src={user?.picture} sx={{ bgcolor: "primary.main", width: 64, height: 64 }}>
            {!user?.picture && user?.name ? user.name[0] : <Person sx={{ fontSize: 40 }} />}
          </Avatar>
          <Box>
            <Typography variant="h4">{user?.name || "Student"}</Typography>
            <Typography variant="body1" color="text.secondary">
              Computer Science Major, AMS Double Major
            </Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1 }}>
              <Chip label="U3" color="primary" size="small" sx={{ fontWeight: "bold" }} />
              <Typography variant="body2" color="text.secondary">
                ID: 114831223
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Email: {user?.email || ""}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ ml: "auto", textAlign: "right" }}>
            <Typography variant="h4" color="primary.main">
              3.85
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Term GPA
            </Typography>
          </Box>
          <Box sx={{ textAlign: "right" }}>
            <Typography variant="h4" color="text.primary">
              3.77
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Cumulative GPA
            </Typography>
          </Box>
          <Box sx={{ textAlign: "right" }}>
            <Typography variant="h4" color="text.primary">
              97
            </Typography>
            <Typography variant="body1" color="text.secondary">
              Cumulative Credits
            </Typography>
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

export default ProfileHeader;
