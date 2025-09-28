import { useLocation, useParams, useSearchParams } from "react-router-dom";

import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import CodeBlock from "@/components/misc/CodeBlock";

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
    <Container maxWidth="sm" sx={{ py: 4 }}>
      <Typography variant="h3" component="h1" align="center" fontWeight={700} gutterBottom>
        Test Page
      </Typography>
      <Box mb={2} display="flex" alignItems="center">
        <Typography fontWeight={600} minWidth={140}>
          Current Path:
        </Typography>
        <CodeBlock colorClass="text-blue-600 bg-blue-50">{location.pathname}</CodeBlock>
      </Box>
      <Box mb={2} display="flex" alignItems="center">
        <Typography fontWeight={600} minWidth={140}>
          Path Params:
        </Typography>
        <CodeBlock colorClass="text-green-700 bg-green-50" multiline>
          {JSON.stringify(params, null, 2)}
        </CodeBlock>
      </Box>
      <Box display="flex" alignItems="center">
        <Typography fontWeight={600} minWidth={140}>
          Query Params:
        </Typography>
        <CodeBlock colorClass="text-purple-700 bg-purple-50" multiline>
          {JSON.stringify(query, null, 2)}
        </CodeBlock>
      </Box>
      <Box mt={4} textAlign="left">
        <Typography>
          Try changing the route after <CodeBlock colorClass="text-pink-700 bg-pink-50">/test/</CodeBlock>
        </Typography>
      </Box>
    </Container>
  );
};

export default Test;
