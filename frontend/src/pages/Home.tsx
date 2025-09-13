import { useState } from "react";
import Box from "@mui/material/Box";
import Link from "@mui/material/Link";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";

import { healthCheck } from "../api";
import viteLogo from "/vite.svg";

const Home = () => {
  const [healthResult, setHealthResult] = useState<string | null>("");

  const handleHealthCheck = async () => {
    const res = await healthCheck().catch((err) => {
      setHealthResult(err instanceof Error ? err.message : String(err));
      return null;
    });
    if (res) {
      setHealthResult(JSON.stringify(res, null, 2));
    }
  };

  return (
    <Box className="w-full mx-auto">
      <Box className="flex gap-4 mb-6 justify-center">
        <Link href="#" underline="none" className="group">
          <img
            src={viteLogo}
            className="h-24 transition-filter duration-300 group-hover:drop-shadow-[0_0_2em_#646cffaa]"
            alt="Vite logo"
          />
        </Link>
      </Box>
      <Typography variant="h3" component="h1" className="mb-4 text-center font-bold">
        Vite + React
      </Typography>
      <Card className="w-full max-w-lg mx-auto">
        <CardContent className="flex flex-col gap-4">
          <Box className="flex justify-center">
            <Button onClick={handleHealthCheck} variant="contained" color="primary" className="px-4 py-2 rounded">
              Click To Ping The Backend
            </Button>
          </Box>
          <Box className="min-h-[48px]">
            <Typography
              component="code"
              className={`block whitespace-pre text-left font-mono text-base rounded bg-gray-100 p-4 ${
                healthResult ? (healthResult.startsWith("Error") ? "text-red-600" : "text-green-700") : "text-gray-400"
              }`}
            >
              {healthResult || "Send the network request"}
            </Typography>
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Home;
