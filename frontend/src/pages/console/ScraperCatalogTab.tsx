import React, { useState } from "react";
import { useManualApiResource } from "@/hooks/api";
import { apiFetch } from "@/lib/utils";
import { Table, TableBody, TableCell, TableHeader, TableHead, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";

interface ScraperCatalogSummary {
  id: string;
  subject: string;
  term: string;
  scrapedAt: string | null;
  sourceUrl?: string | null;
}

const ScraperCatalogTab: React.FC = () => {
  const { data, loading, error, fetchNow } = useManualApiResource<ScraperCatalogSummary[]>();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const loadCatalogs = async () => {
    await fetchNow("/scraper/catalogs");
  };

  const runScraper = async (subject?: string) => {
    try {
      await apiFetch(`/scraper/run${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`, { method: "POST" });
      // refresh list
      await loadCatalogs();
    } catch (e) {
      // swallow - use error UI below
      console.error(e);
    }
  };

  const importCatalog = async (id: string) => {
    try {
      await apiFetch(`/scraper/import/${encodeURIComponent(id)}`, { method: "POST" });
      await loadCatalogs();
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <Button onClick={loadCatalogs} disabled={loading}>
          Refresh
        </Button>
        <Button onClick={() => runScraper()} variant="secondary">
          Run Full Scraper
        </Button>
        <Button onClick={() => runScraper("CSE")} variant="ghost">
          Scrape CSE (example)
        </Button>
      </div>

      {error && <div className="text-red-600">Error loading catalogs: {String(error)}</div>}

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Subject</TableHead>
            <TableHead>Term</TableHead>
            <TableHead>Scraped At</TableHead>
            <TableHead>Source</TableHead>
            <TableHead>Action</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {(data || []).map((c) => (
            <TableRow
              key={c.id}
              className={selectedId === c.id ? "bg-slate-50" : ""}
              onClick={() => setSelectedId(c.id)}
            >
              <TableCell>{c.subject}</TableCell>
              <TableCell>{c.term}</TableCell>
              <TableCell>{c.scrapedAt ? new Date(c.scrapedAt).toLocaleString() : "-"}</TableCell>
              <TableCell>
                {c.sourceUrl ? (
                  <a className="text-blue-600 underline" href={c.sourceUrl} target="_blank" rel="noreferrer">
                    Source
                  </a>
                ) : (
                  "-"
                )}
              </TableCell>
              <TableCell>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => runScraper(c.subject)}>
                    Re-Scrape
                  </Button>
                  <Button size="sm" onClick={() => importCatalog(c.id)}>
                    Import
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      {(!data || (data && data.length === 0)) && (
        <div className="mt-4 text-sm text-gray-600">No scraped catalogs available. Click Refresh to load.</div>
      )}
    </div>
  );
};

export default ScraperCatalogTab;
