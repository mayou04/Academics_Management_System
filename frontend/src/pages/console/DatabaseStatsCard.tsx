import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useAutoApiResource } from "@/hooks/api";
import { Database, RefreshCw } from "lucide-react";

interface DatabaseStats {
  database: string;
  collections: Record<string, { count: number }>;
  totalCollections: number;
}

export const DatabaseStatsCard = () => {
  const { data, loading, error, fetchNow } = useAutoApiResource<DatabaseStats>("/import/stats");

  return (
    <Card className="col-span-full">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            <CardTitle>Database Statistics</CardTitle>
          </div>
          <Button variant="outline" size="sm" onClick={() => fetchNow()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>
        <CardDescription>View the current state of your MongoDB database</CardDescription>
      </CardHeader>
      <CardContent>
        {loading && <p className="text-sm text-muted-foreground">Loading database stats...</p>}

        {error && (
          <div className="p-4 bg-destructive/10 text-destructive rounded-md">
            <p className="font-medium">Error loading stats</p>
            <p className="text-sm">{error}</p>
          </div>
        )}

        {data && !loading && !error && (
          <div className="space-y-4">
            <div className="flex items-center gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Database:</span>{" "}
                <span className="font-mono font-medium">{data.database}</span>
              </div>
              <div>
                <span className="text-muted-foreground">Collections:</span>{" "}
                <span className="font-medium">{data.totalCollections}</span>
              </div>
            </div>

            {data.totalCollections > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {Object.entries(data.collections).map(([name, stats]) => (
                  <div key={name} className="p-3 border rounded-lg bg-muted/50">
                    <p className="font-mono text-sm font-medium truncate" title={name}>
                      {name}
                    </p>
                    <p className="text-2xl font-bold mt-1">{stats.count}</p>
                    <p className="text-xs text-muted-foreground">documents</p>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-8 text-center border-2 border-dashed rounded-lg">
                <Database className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground">No collections found in database</p>
                <p className="text-sm text-muted-foreground mt-1">Import some data to get started</p>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
