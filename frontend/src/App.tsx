import { useRoutes } from "react-router-dom";
import Box from "@mui/material/Box";
import routes from "./routes";
import Navbar from "./components/Navbar";

function App() {
  const element = useRoutes(routes);
  return (
    <Box className="min-h-screen w-screen flex flex-col overflow-x-hidden">
      <Navbar />
      <Box component="main" className="flex-1 flex justify-center p-8">
        {element}
      </Box>
    </Box>
  );
}

export default App;

