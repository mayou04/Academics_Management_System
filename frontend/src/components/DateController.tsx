import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { Calendar, Clock, RefreshCw } from "lucide-react";
import type { DateMode } from "@shared/dateChange";
import axios from "axios";

interface DateSettings {
  mode: DateMode;
  currentDate: string;
  manualDate?: string;
}

// TP: Claude Sonnet 4.5
const DateController = () => {
  const [settings, setSettings] = useState<DateSettings>({
    mode: "real",
    currentDate: "",
    manualDate: "",
  });
  const [manualDateInput, setManualDateInput] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // Fetch current date settings
  const fetchDateSettings = async () => {
    try {
      const { data } = await axios.get<DateSettings>("/api/date/settings");
      setSettings(data);
      if (data.manualDate) {
        setManualDateInput(data.manualDate.split("T")[0]); // Format for date input
      }
    } catch (error) {
      toast.error("Failed to load date settings");
      console.error(error);
    }
  };

  useEffect(() => {
    fetchDateSettings();
    // Poll for updates every 10 seconds to show live date
    // const interval = setInterval(fetchDateSettings, 10000);
    // return () => clearInterval(interval);
  }, []);

  const handleModeChange = async (newMode: DateMode) => {
    setLoading(true);
    try {
      await axios.post("/api/date/mode", { mode: newMode });
      toast.success(`Date mode set to ${newMode}`);
      await fetchDateSettings();
    } catch (error) {
      toast.error("Failed to update date mode");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleSetManualDate = async () => {
    if (!manualDateInput) {
      toast.error("Please select a date");
      return;
    }

    setLoading(true);
    try {
      const now = new Date();
      // Parse the date in local timezone to avoid UTC conversion issues
      const [year, month, day] = manualDateInput.split("-");
      const localDate = new Date(
        parseInt(year),
        parseInt(month) - 1,
        parseInt(day),
        now.getHours(),
        now.getMinutes(),
        now.getSeconds(),
        now.getMilliseconds(),
      );

      await axios.post("/api/date/manual", { date: localDate.toISOString() });
      toast.success(`Manual date set to ${manualDateInput}`);
      await fetchDateSettings();
    } catch (error) {
      toast.error("Failed to set manual date");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleClearManual = async () => {
    setLoading(true);
    try {
      await axios.delete("/api/date/manual");
      setManualDateInput("");
      toast.success("Manual date cleared, using real date");
      await fetchDateSettings();
    } catch (error) {
      toast.error("Failed to clear manual date");
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="w-full max-w-2xl">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Date Settings
        </CardTitle>
        <CardDescription>Configure the system date for testing and administrative purposes</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Current Date Display */}
        <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">Current System Date:</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">
              {settings.currentDate
                ? new Date(settings.currentDate).toLocaleDateString("en-US", {
                    year: "numeric",
                    month: "2-digit",
                    day: "2-digit",
                  })
                : "Loading..."}
            </span>
            <Badge variant={settings.mode === "real" ? "default" : "secondary"}>
              {settings.mode === "real" ? "Real Time" : "Manual Override"}
            </Badge>
          </div>
        </div>

        {/* Mode Selection */}
        <div className="space-y-3">
          <Label>Date Mode</Label>
          <RadioGroup value={settings.mode} onValueChange={(value) => handleModeChange(value as DateMode)}>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="real" id="real" disabled={loading} />
              <Label htmlFor="real" className="font-normal cursor-pointer">
                Real Time - Use actual system date
              </Label>
            </div>
            <div className="flex items-center space-x-2">
              <RadioGroupItem value="manual" id="manual" disabled={loading} />
              <Label htmlFor="manual" className="font-normal cursor-pointer">
                Manual Override - Set a specific date for testing
              </Label>
            </div>
          </RadioGroup>
        </div>

        {/* Manual Date Input */}
        {settings.mode === "manual" && (
          <div className="space-y-3 p-4 border rounded-lg bg-card">
            <Label htmlFor="manual-date">Select Manual Date</Label>
            <Input
              id="manual-date"
              type="date"
              value={manualDateInput}
              onChange={(e) => setManualDateInput(e.target.value)}
              disabled={loading}
              className="w-full"
            />
            <div className="flex gap-2">
              <Button
                onClick={handleSetManualDate}
                disabled={loading || !manualDateInput}
                variant="secondary"
                className="flex-1 border"
              >
                {loading ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Setting...
                  </>
                ) : (
                  "Set Date"
                )}
              </Button>
              <Button
                onClick={handleClearManual}
                disabled={loading}
                variant="outline"
                className="flex-1 border-destructive text-destructive hover:bg-destructive hover:text-destructive-foreground"
              >
                Clear Manual Override
              </Button>
            </div>
          </div>
        )}

        {/* Warning Message */}
        {settings.mode === "manual" && (
          <div className="p-3 bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-md">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              <strong>Warning:</strong> Manual date override is active. This affects date-triggered events like
              incomplete grade conversions and academic calendar operations.
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

export default DateController;
