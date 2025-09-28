import { useState, useEffect } from "react";
import { useManualApiResource } from "@/hooks/api";
import viteLogo from "/vite.svg";

import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import CodeBlock from "@/components/CodeBlock";

const Home = () => {
  const { data, loading, error, fetchNow } = useManualApiResource<unknown>("/health");
  const [showLoading, setShowLoading] = useState<boolean>(false);

  // Delay loading indicator to prevent flicker
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (loading) {
      timer = setTimeout(() => setShowLoading(true), 200);
    } else {
      setShowLoading(false);
    }
    return () => timer && clearTimeout(timer);
  }, [loading]);

  const handleHealthCheck = async () => {
    await fetchNow();
  };

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Box display="flex" justifyContent="center" mb={6}>
        <a href="#">
          <img src={viteLogo} style={{ height: "6rem", transition: "filter 0.3s" }} alt="Vite logo" />
        </a>
      </Box>
      <Typography variant="h3" component="h1" align="center" fontWeight={700} gutterBottom>
        Vite + React
      </Typography>
      <Card sx={{ borderRadius: 3, boxShadow: 3, mt: 4 }}>
        <CardContent>
          <Box display="flex" justifyContent="center" mb={2}>
            <Button
              onClick={handleHealthCheck}
              variant="contained"
              color="primary"
              disabled={loading}
              sx={{ px: 4, py: 1.5, fontWeight: 600 }}
            >
              Click To Ping The Backend
            </Button>
          </Box>
          <Box minHeight={48}>
            {showLoading ? (
              <Box display="flex" alignItems="center" gap={2} p={2}>
                <CircularProgress size={24} color="primary" />
                <Typography variant="body2">Loading...</Typography>
              </Box>
            ) : (
              <CodeBlock
                sx={{
                  display: "block",
                  whiteSpace: "pre",
                  textAlign: "left",
                  fontSize: "1rem",
                  p: 2,
                  borderRadius: 2,
                  bgcolor: "grey.100",
                  color: error ? "error.main" : data ? "success.main" : "grey.600",
                }}
              >
                {error ? `Error: ${error}` : data ? JSON.stringify(data, null, 2) : "Send the network request"}
              </CodeBlock>
            )}
          </Box>
        </CardContent>
      </Card>
    </Container>
  );
};

export default Home;
