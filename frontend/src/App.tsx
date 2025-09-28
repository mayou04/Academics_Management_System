import { useRoutes } from "react-router-dom";
import Box from "@mui/material/Box";
import Container from "@mui/material/Container";

import Navbar from "@/components/Navbar";
import routes from "@/routes";

const App = () => {
  const element = useRoutes(routes);
  return (
    <Box minHeight="100vh" width="100vw" display="flex" flexDirection="column" sx={{ overflowX: "hidden" }}>
      <Navbar />
      <Box component="main" flex={1} display="flex" justifyContent="center" alignItems="center" px={4} py={4}>
        <Container maxWidth="md">{element}</Container>
      </Box>
    </Box>
  );
};

export default App;
