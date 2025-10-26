import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/utils";

const ScraperCatalogTab = () => {
  const [term, setTerm] = useState("Fall 2025");
  const [subjects, setSubjects] = useState("CSE");
  const [running, setRunning] = useState(false);
  const [log, setLog] = useState("");
  const pollRef = useRef<number | null>(null);

  const startScrape = async () => {
    setRunning(true);
    // setLog((l) => l + `Starting scrape for subjects=${subjects} term=${term}...\n`);
    try {
      await apiFetch("/scraper/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ term, subject: subjects }),
      });
      pollLogs();
    } catch (err) {
      setLog((l) => l + `Failed to start scraper: ${String(err)}\n`);
      setRunning(false);
    }
  };

  const pollLogs = async () => {
    try {
      const res = await apiFetch<{ log: string; running: boolean }>("/scraper/scrape/log");
      // apiFetch returns the parsed .data for endpoints that use ServiceResponse; our scraper route returns raw JSON
      const logStr = (res && (res as any).log) || (res as any).data?.log || "";
      const runningFlag = (res && (res as any).running) || (res as any).data?.running || false;
      setLog(String(logStr));
      setRunning(Boolean(runningFlag));
      if (runningFlag) {
        pollRef.current = window.setTimeout(pollLogs, 1500);
      } else {
        if (pollRef.current) clearTimeout(pollRef.current);
        pollRef.current = null;
      }
    } catch (err) {
      setLog((l) => l + `Error polling logs: ${String(err)}\n`);
      setRunning(false);
    }
  };

  useEffect(() => {
    return () => {
      if (pollRef.current) clearTimeout(pollRef.current);
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <Label>Term</Label>
          <Input value={term} onChange={(e) => setTerm((e.target as HTMLInputElement).value)} />
        </div>
        <div>
          <Label>Departments (comma-separated)</Label>
          <Input value={subjects} onChange={(e) => setSubjects((e.target as HTMLInputElement).value)} />
        </div>
        <div className="flex items-end">
          <Button
            className="w-full border border-gray-300 dark:border-gray-600"
            onClick={startScrape}
            disabled={running}
          >
            {running ? "Scraping..." : "Start Scrape"}
          </Button>
        </div>
      </div>

      <div>
        <h3 className="font-semibold mb-2">Scrape log</h3>
        <pre className="p-4 bg-black text-white rounded h-64 overflow-auto whitespace-pre-wrap">
          {log || "No logs yet."}
        </pre>
      </div>
    </div>
  );
};

export default ScraperCatalogTab;
