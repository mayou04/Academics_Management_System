import { useLocation, useParams, useSearchParams } from "react-router-dom";
import Box from "@mui/material/Box";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";

const Test = () => {
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();

  // Get all query params as an object
  const query: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    query[key] = value;
  }

  return (
    <Box className="w-full mx-auto p-6">
      <Paper elevation={2} className="max-w-2xl mx-auto p-6">
        <Typography variant="h4" component="h1" className="font-bold mb-6 text-center">
          Test Page
        </Typography>
        <Box className="mb-2 flex text-left items-center">
          <Typography className="font-semibold min-w-[140px]" component="span">
            Current Path:
          </Typography>
          <Box component="code" className="text-blue-600 bg-blue-50 px-1 rounded">
            {location.pathname}
          </Box>
        </Box>
        <Box className="mb-2 flex text-left items-center">
          <Typography className="font-semibold min-w-[140px]" component="span">
            Path Params:
          </Typography>
          <Box component="code" className="text-green-700 bg-green-50 px-1 rounded">
            {JSON.stringify(params, null, 2)}
          </Box>
        </Box>
        <Box className="flex text-left items-center">
          <Typography className="font-semibold min-w-[140px]" component="span">
            Query Params:
          </Typography>
          <Box component="code" className="text-purple-700 bg-purple-50 px-1 rounded">
            {JSON.stringify(query, null, 2)}
          </Box>
        </Box>
        <Box className="mt-4 text-left">
          <Typography component="span">
            Try changing the route after{" "}
            <Box component="code" className="text-pink-700 bg-pink-50 px-1 rounded inline">
              /test/
            </Box>
          </Typography>
        </Box>
      </Paper>
    </Box>
  );
};

export default Test;
