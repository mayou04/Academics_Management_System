import { useState } from "react";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";

import { getUsers, getUserById, createUser, deleteUser } from "../../api/users";
import { handleApi } from "../../api";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";

// Reusable API Accordion subcomponent
type ApiParameters = {
  name: string;
  label: string;
  type: "text" | "number";
  location: "query" | "body";
};

type ApiAccordionProps = {
  route: string;
  params: ApiParameters[];
  onRequest: (paramValues: Record<string, string>, setResult: (r: string) => void) => void;
  buttonLabel?: string;
};

function ApiAccordion({ route, params, onRequest, buttonLabel = "Send Request" }: ApiAccordionProps) {
  const [inputs, setInputs] = useState<Record<string, string>>(() =>
    Object.fromEntries(params.map((p) => [p.name, ""]))
  );
  const [result, setResult] = useState<string>("");

  const handleChange = (name: string, value: string) => {
    setInputs((prev) => ({ ...prev, [name]: value }));
  };

  const handleSend = () => {
    onRequest(inputs, setResult);
  };

  const hasParams = params.length > 0;
  const anyBlank = hasParams && params.some((p) => !inputs[p.name]?.trim());

  return (
    <Accordion className="mb-4">
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography className="font-semibold">{route}</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Box className="flex flex-col gap-4 pt-4">
          {params.map((param) => {
            const isNumber = param.type === "number";
            return (
              <TextField
                key={param.name}
                label={`${param.label} (${param.location})`}
                type={param.type}
                value={inputs[param.name]}
                onChange={(e) => {
                  const val = e.target.value;
                  if (isNumber) {
                    // Only allow digits (and empty string)
                    if (/^\d*$/.test(val)) {
                      handleChange(param.name, val);
                    }
                  } else {
                    handleChange(param.name, val);
                  }
                }}
                size="small"
                className="bg-white rounded"
                slotProps={isNumber ? { input: { inputMode: "numeric" } } : {}}
              />
            );
          })}
          <Button
            variant="contained"
            onClick={handleSend}
            className={`w-fit${anyBlank ? " opacity-50" : ""}`}
            disabled={anyBlank}
          >
            {buttonLabel}
          </Button>
          {result && (
            <Box component="pre" className="bg-gray-100 p-3 rounded overflow-x-auto text-[#213547] mt-2">
              {result}
            </Box>
          )}
        </Box>
      </AccordionDetails>
    </Accordion>
  );
}

const Users = () => {
  const handleGetUsers = (_: Record<string, string>, setResult: (r: string) => void) => {
    handleApi(getUsers, setResult);
  };

  const handleGetUserById = (params: Record<string, string>, setResult: (r: string) => void) => {
    handleApi(() => getUserById(params.id), setResult);
  };

  const handleCreateUser = (params: Record<string, string>, setResult: (r: string) => void) => {
    handleApi(
      () =>
        createUser({
          name: params.name,
          email: params.email,
          age: Number(params.age),
        }),
      setResult
    );
  };

  const handleDeleteUser = (params: Record<string, string>, setResult: (r: string) => void) => {
    handleApi(() => deleteUser(params.id), setResult);
  };

  return (
    <Box className="w-full text-[#213547] flex flex-col items-center justify-start mx-auto">
      <Typography variant="h4" component="h1" className="font-bold mb-6">
        Users API Demo
      </Typography>
      <Card className="w-full max-w-3xl mx-auto">
        <CardContent>
          <Box className="flex flex-col gap-4">
            <ApiAccordion route="GET /users" params={[]} onRequest={handleGetUsers} buttonLabel="GET /users" />
            <ApiAccordion
              route="GET /users/:id"
              params={[{ name: "id", label: "User ID", type: "number", location: "query" }]}
              onRequest={handleGetUserById}
            />
            <ApiAccordion
              route="POST /users"
              params={[
                { name: "name", label: "Name", type: "text", location: "body" },
                { name: "email", label: "Email", type: "text", location: "body" },
                { name: "age", label: "Age", type: "number", location: "body" },
              ]}
              onRequest={handleCreateUser}
            />
            <ApiAccordion
              route="DELETE /users/:id"
              params={[{ name: "id", label: "User ID", type: "number", location: "query" }]}
              onRequest={handleDeleteUser}
            />
          </Box>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Users;
