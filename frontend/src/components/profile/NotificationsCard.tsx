import { Typography, Card, CardContent, Box, Button, IconButton } from "@mui/material";
import { Close, Info } from "@mui/icons-material";

const NotificationsCard = () => {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Notifications
        </Typography>
        <Card variant="outlined" sx={{ mb: 2 }}>
          <CardContent>
            <Box sx={{ display: "flex", alignItems: "start", gap: 1 }}>
              <Info color="primary" />
              <Box>
                <Typography variant="subtitle1" fontWeight="bold">
                  Time conflicts waived
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  ...
                </Typography>
                <Button size="small" variant="text" sx={{ mt: 1 }}>
                  Detail
                </Button>
              </Box>
              <IconButton size="small" sx={{ ml: "auto" }}>
                <Close fontSize="small" />
              </IconButton>
            </Box>
          </CardContent>
        </Card>
        <Box sx={{ display: "flex", justifyContent: "center" }}>
          <Button variant="contained" color="secondary" sx={{ color: "text.primary" }}>
            ALL NOTIFICATIONS
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
};

export default NotificationsCard;
