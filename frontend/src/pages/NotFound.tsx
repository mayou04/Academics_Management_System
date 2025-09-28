import { useNavigate } from "react-router-dom";
import FullPageMessage from "@/components/misc/FullPageMessage";

const NotFound = () => {
  const navigate = useNavigate();
  return (
    <FullPageMessage
      title="404 - Not Found"
      message="The page you are looking for does not exist."
      buttonText="Go Back"
      onButtonClick={() => navigate(-1)}
    />
  );
};

export default NotFound;
