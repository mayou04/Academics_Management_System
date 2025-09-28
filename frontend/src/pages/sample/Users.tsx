import { useState, useEffect } from "react";
import { useManualApiResource } from "@/hooks/api";

import Container from "@mui/material/Container";
import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Accordion from "@mui/material/Accordion";
import AccordionSummary from "@mui/material/AccordionSummary";
import AccordionDetails from "@mui/material/AccordionDetails";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import TextField from "@mui/material/TextField";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import CodeBlock from "@/components/misc/CodeBlock";

interface RouteConfig {
  value: string;
  title: string;
  description: string;
  input?: {
    placeholder: string;
    type?: string;
  };
  textarea?: boolean;
  default?: string;
  buttonText?: string;
}

function ApiAccordion({ route }: { route: RouteConfig }) {
  const { data, loading, error, fetchNow } = useManualApiResource<unknown>("");
  const [fieldValue, setFieldValue] = useState<string>(route.textarea ? route.default || "" : "");
  const [showLoading, setShowLoading] = useState<boolean>(false);

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (loading) {
      timer = setTimeout(() => setShowLoading(true), 200);
    } else {
      setShowLoading(false);
    }
    return () => timer && clearTimeout(timer);
  }, [loading]);

  const onSend = () => {
    if (route.value === "health") {
      fetchNow("/health");
    } else if (route.value === "getAll") {
      fetchNow("/users");
    } else if (route.value === "getById") {
      if (fieldValue) fetchNow(`/users/${fieldValue}`);
    } else if (route.value === "create") {
      try {
        const body = JSON.parse(fieldValue);
        fetchNow("/users", { method: "POST", body });
      } catch (e) {
        console.error(e);
        alert("Invalid JSON format in the request body.");
      }
    } else if (route.value === "delete") {
      if (fieldValue) fetchNow(`/users/${fieldValue}`, { method: "DELETE" });
    }
  };

  const result = showLoading ? (
    <Box mt={2} display="flex" alignItems="center" gap={2}>
      <CircularProgress size={24} color="primary" />
      <Typography variant="body2">Loading...</Typography>
    </Box>
  ) : (
    <CodeBlock
      sx={{
        mt: 2,
        minHeight: "5rem",
        width: "100%",
        overflowX: "auto",
        borderRadius: 2,
        bgcolor: "grey.100",
        fontSize: "0.95rem",
        p: 2,
      }}
      colorClass="bg-slate-100"
      multiline
    >
      {error
        ? `Error: ${error}`
        : data === null || data === undefined
          ? "API Response Will Appear Here"
          : typeof data === "string"
            ? data
            : JSON.stringify(data, null, 2)}
    </CodeBlock>
  );

  return (
    <>
      <Typography variant="body2" color="text.secondary" mb={2}>
        {route.description}
      </Typography>
      {route.input && (
        <Box mb={2} display="flex" alignItems="center" gap={2}>
          <TextField
            placeholder={route.input.placeholder}
            value={fieldValue}
            onChange={(e) => setFieldValue(e.target.value)}
            type={route.input.type || "text"}
            size="small"
            sx={{ maxWidth: 200 }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && fieldValue) {
                onSend();
              }
            }}
          />
          <Button onClick={onSend} variant="contained" color="primary" sx={{ fontWeight: 600 }}>
            {route.buttonText || "Send Request"}
          </Button>
        </Box>
      )}
      {route.textarea && (
        <Box mb={2} display="flex" flexDirection="column" gap={2}>
          <TextField
            value={fieldValue}
            onChange={(e) => setFieldValue(e.target.value)}
            multiline
            minRows={6}
            fullWidth
            size="small"
            sx={{ fontFamily: "monospace" }}
          />
          <Button onClick={onSend} variant="contained" color="primary" sx={{ fontWeight: 600 }}>
            {route.buttonText || "Send Request"}
          </Button>
        </Box>
      )}
      {!route.input && !route.textarea && (
        <Button onClick={onSend} variant="contained" color="primary" sx={{ mb: 2, fontWeight: 600 }}>
          {route.buttonText || "Send Request"}
        </Button>
      )}
      <Box mt={2}>
        <Typography variant="subtitle2" fontWeight={600} mb={1}>
          Response
        </Typography>
        {result}
      </Box>
    </>
  );
}

export default function Users() {
  const routes: RouteConfig[] = [
    {
      value: "health",
      title: "GET /health",
      description: "Checks if the service is running and healthy.",
    },
    {
      value: "getAll",
      title: "GET /users",
      description: "Retrieves a list of all users.",
    },
    {
      value: "getById",
      title: "GET /users/:id",
      description: "Retrieves a single user by their ID.",
      input: { placeholder: "User ID (e.g., 1)", type: "number" },
    },
    {
      value: "create",
      title: "POST /users",
      description: "Creates a new user. The body must be valid JSON.",
      textarea: true,
      default: JSON.stringify({ name: "New User", age: 25, email: "new.user@example.com" }, null, 2),
    },
    {
      value: "delete",
      title: "DELETE /users/:id",
      description: "Deletes a user by their ID.",
      input: { placeholder: "User ID (e.g., 1)", type: "number" },
      buttonText: "Send Request",
    },
  ];

  return (
    <Container maxWidth="md" sx={{ py: 6 }}>
      <Box maxWidth={800} mx="auto">
        <Box mb={4}>
          <Typography variant="h4" fontWeight={700}>
            API Test Page
          </Typography>
        </Box>
        {routes.map((route) => (
          <Accordion
            key={route.value}
            defaultExpanded={route.value === "health" || route.value === "getAll"}
            sx={{ mb: 2 }}
          >
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Typography fontWeight={600}>{route.title}</Typography>
            </AccordionSummary>
            <AccordionDetails>
              <ApiAccordion route={route} />
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
    </Container>
  );
}
