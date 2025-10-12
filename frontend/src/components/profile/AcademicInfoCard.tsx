import { Card, CardContent, Typography, Skeleton, List, ListItem, ListItemText } from "@mui/material";
import { useAuth } from "@/contexts/AuthContext";
import { type IUser } from "@/types/user";

interface AcademicInfoCardProps {
  user?: IUser;
  isLoading?: boolean;
}

const AcademicInfoCard = ({ user: propUser, isLoading }: AcademicInfoCardProps) => {
  const { user: authUser } = useAuth();
  const user = propUser || authUser;

  if (isLoading) {
    return (
      <Card sx={{ height: "100%" }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Academic Information
          </Typography>
          <List dense>
            {[...Array(7)].map((_, index) => (
              <ListItem key={index} sx={{ py: 0.5 }}>
                <ListItemText
                  primary={<Skeleton variant="text" width="40%" />}
                  secondary={<Skeleton variant="text" width="60%" />}
                />
              </ListItem>
            ))}
          </List>
        </CardContent>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Academic Information
          </Typography>
          <Typography>User not found.</Typography>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Academic Information
        </Typography>
        <List dense>
          <ListItem>
            <ListItemText primary="College" secondary={(user as any).college || "N/A"} />
          </ListItem>
          <ListItem>
            <ListItemText primary="Declared Major" secondary={user.major || "N/A"} />
          </ListItem>
          <ListItem>
            <ListItemText primary="Declared Double Major" secondary={(user as any).doubleMajor || "N/A"} />
          </ListItem>
          <ListItem>
            <ListItemText primary="Planned Majors" secondary={(user as any).plannedMajors?.join(", ") || "N/A"} />
          </ListItem>
          <ListItem>
            <ListItemText primary="Planned Minors" secondary={(user as any).plannedMinors?.join(", ") || "N/A"} />
          </ListItem>
          <ListItem>
            <ListItemText primary="Entry Term" secondary={(user as any).entryTerm || "N/A"} />
          </ListItem>
          <ListItem>
            <ListItemText primary="Expected Graduation Term" secondary={user.graduationTerm || "N/A"} />
          </ListItem>
        </List>
      </CardContent>
    </Card>
  );
};

export default AcademicInfoCard;
