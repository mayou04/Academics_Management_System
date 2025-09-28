import { Typography, Card, CardContent, List, ListItem, ListItemText } from "@mui/material";

const AcademicInfoCard = () => {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Academic Information
        </Typography>
        <List dense>
          <ListItem>
            <ListItemText primary="College" secondary="College of Engineering and Applied Sciences" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Declared Major" secondary="Computer Science" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Declared Double Major" secondary="Applied Mathematics & Statistics" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Planned Majors" secondary="Data Science" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Planned Minors" secondary="Digital Art, Art Studio" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Entry Term" secondary="Fall 2022" />
          </ListItem>
          <ListItem>
            <ListItemText primary="Expected Graduation Term" secondary="Fall 2026" />
          </ListItem>
        </List>
      </CardContent>
    </Card>
  );
};

export default AcademicInfoCard;
