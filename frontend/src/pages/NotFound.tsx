import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

const NotFound = () => {
  return (
    <Box className="w-full min-h-[60vh] flex items-center justify-center">
      <Paper elevation={2} className="p-8 max-w-lg w-full mx-auto text-center">
        <Typography variant="h3" component="h1" className="font-bold mb-4">
          404 - Not Found
        </Typography>
        <Typography variant="body1">The page you are looking for does not exist.</Typography>
      </Paper>
    </Box>
  );
};

export default NotFound;
