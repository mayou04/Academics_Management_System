import { Typography, Card, CardContent, Box, Button } from "@mui/material";
import { Warning } from "@mui/icons-material";

const HoldsCard = () => {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <Typography variant="h6" gutterBottom>
          Holds
        </Typography>
        <Card sx={{ bgcolor: "#D32F2F", color: "white", mb: 2 }}>
          <CardContent>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Warning />
              <Typography variant="subtitle1" fontWeight="bold">
                Academic Advising Hold
              </Typography>
            </Box>
            <Typography variant="body2">Document Needed</Typography>
          </CardContent>
        </Card>
        <Box sx={{ display: "flex", justifyContent: "center" }}>
          <Button variant="contained" color="secondary" sx={{ color: "text.primary" }}>
            HISTORY
          </Button>
        </Box>
      </CardContent>
    </Card>
  );
};

export default HoldsCard;
