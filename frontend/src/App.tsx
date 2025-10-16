import { useRoutes } from "react-router-dom";
import routes from "@/routes";
import { Toaster } from "sonner";

const App = () => {
  const element = useRoutes(routes);
  return (
    <>
      {element}
      <Toaster position="top-right" richColors />
    </>
  );
};

export default App;
