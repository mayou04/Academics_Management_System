import { useState, useEffect } from "react";
import { useManualApiResource } from "@/hooks/api";
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from "@/components/ui/accordion";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Loader2 } from "lucide-react";
import CodeBlock from "@/components/CodeBlock";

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

const ApiAccordion = ({ route }: { route: RouteConfig }) => {
  const { data, loading, error, fetchNow } = useManualApiResource<unknown>();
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
    <div className="flex items-center gap-2 mt-2">
      <Loader2 className="w-5 h-5 animate-spin text-primary" />
      <span className="text-sm">Loading...</span>
    </div>
  ) : (
    <CodeBlock
      code={
        error
          ? `Error: ${error}`
          : data === null || data === undefined
            ? "API Response Will Appear Here"
            : typeof data === "string"
              ? data
              : JSON.stringify(data, null, 2)
      }
      className="mt-2 min-h-[5rem] w-full overflow-x-auto rounded bg-muted text-sm p-2"
    />
  );

  return (
    <div className="mb-4">
      <div className="text-muted-foreground mb-2 text-sm">{route.description}</div>
      {route.input && (
        <div className="flex items-center gap-2 mb-2">
          <Input
            placeholder={route.input.placeholder}
            value={fieldValue}
            onChange={(e) => {
              if ("value" in e.target) setFieldValue((e.target as HTMLInputElement).value);
            }}
            type={route.input.type || "text"}
            className="max-w-xs"
            onKeyDown={(e) => {
              if (e.key === "Enter" && fieldValue) {
                onSend();
              }
            }}
          />
          <Button onClick={onSend} variant="default">
            {route.buttonText || "Send Request"}
          </Button>
        </div>
      )}
      {route.textarea && (
        <div className="flex flex-col gap-2 mb-2">
          <Textarea
            value={fieldValue}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFieldValue(e.target.value)}
            rows={6}
            className="font-mono"
          />
          <Button onClick={onSend} variant="default">
            {route.buttonText || "Send Request"}
          </Button>
        </div>
      )}
      {!route.input && !route.textarea && (
        <Button onClick={onSend} variant="default" className="mb-2">
          {route.buttonText || "Send Request"}
        </Button>
      )}
      <div className="mt-2">
        <div className="font-semibold text-xs mb-1">Response</div>
        {result}
      </div>
    </div>
  );
};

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

const Users = () => {
  return (
    <div className="max-w-2xl mx-auto py-8">
      <h1 className="text-2xl font-bold mb-6">API Test Page</h1>
      <Accordion type="multiple" className="space-y-2">
        {routes.map((route) => (
          <AccordionItem key={route.value} value={route.value}>
            <AccordionTrigger>{route.title}</AccordionTrigger>
            <AccordionContent>
              <ApiAccordion route={route} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
};

export default Users;
