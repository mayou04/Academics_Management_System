import { useEffect } from "react";
import { useLocation, useParams, useSearchParams, useNavigate } from "react-router-dom";
import CodeBlock from "@/components/CodeBlock";

const randomFrom = (arr: string[]) => arr[Math.floor(Math.random() * arr.length)];

const randomString = () => Math.random().toString(36).substring(2, 8);

const Test = () => {
  const location = useLocation();
  const params = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  // Get all query params as an object
  const query: Record<string, string> = {};
  for (const [key, value] of searchParams.entries()) {
    query[key] = value;
  }

  // If there are no path params (params is empty or just "*": "") and no query params, redirect
  const hasNoPathParams = Object.keys(params).length === 0 || (Object.keys(params).length === 1 && params["*"] === "");
  const hasNoQueryParams = Object.keys(query).length === 0;

  // Only run redirect on first render
  useEffect(() => {
    if (hasNoPathParams && hasNoQueryParams) {
      // Generate a random depth-2 path
      const segments = [randomString(), randomString()];
      // Generate random query params
      const qp = new URLSearchParams({
        person: randomFrom(["alice", "bob", "carol", "dave"]),
        meal: randomFrom(["pizza", "sushi", "burger", "salad"]),
        drink: randomFrom(["water", "coffee", "tea", "juice"]),
      });
      navigate(`/sample/test/${segments.join("/")}?${qp.toString()}`, { replace: true });
    }
  }, []);

  return (
    <div className="max-w-xl mx-auto py-8">
      <h1 className="text-2xl font-bold text-center mb-6">Test Page</h1>
      <div className="mb-4 flex items-center">
        <span className="font-semibold min-w-[140px]">Current Path:</span>
        <CodeBlock code={location.pathname} className="text-blue-600 bg-blue-50 ml-2" />
      </div>
      <div className="mb-4 flex items-center">
        <span className="font-semibold min-w-[140px]">Path Params:</span>
        <CodeBlock code={JSON.stringify(params, null, 2)} className="text-green-700 bg-green-50 ml-2" />
      </div>
      <div className="flex items-center">
        <span className="font-semibold min-w-[140px]">Query Params:</span>
        <CodeBlock code={JSON.stringify(query, null, 2)} className="text-purple-700 bg-purple-50 ml-2" />
      </div>
    </div>
  );
};

export default Test;
