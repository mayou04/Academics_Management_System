import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

interface SearchFilters {
  subject: string;
  courseNumber: string;
  numberOperator: string;
  sbc: string;
}

const CourseSearchForm = ({ onSearch }: { onSearch: (filters: SearchFilters) => void | Promise<void> }) => {
  const [filters, setFilters] = useState<SearchFilters>({
    subject: "",
    courseNumber: "",
    numberOperator: "is",
    sbc: "Any",
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e && typeof e.preventDefault === "function") e.preventDefault();
    try {
      setLoading(true);
      // Support sync or async onSearch handlers
      await Promise.resolve(onSearch(filters));
    } catch (err) {
      // swallow - parent handles errors/logging
      // but keep UX responsive

      console.error("Search handler failed", err);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFilters({
      subject: "",
      courseNumber: "",
      numberOperator: "is",
      sbc: "Any",
    });
  };

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4 text-text">Course Search & Filters</h2>
      <form className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end" onSubmit={handleSearch}>
        <div>
          <Input
            name="subject"
            placeholder="Subject"
            value={filters.subject}
            onChange={handleChange}
            className="bg-background"
          />
        </div>
        <div className="flex gap-2">
          <Select
            value={filters.numberOperator}
            onValueChange={(value) => setFilters((prev) => ({ ...prev, numberOperator: value }))}
          >
            <SelectTrigger className="w-36 bg-background" name="numberOperator">
              <SelectValue placeholder="Operator" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="is">is exactly</SelectItem>
              <SelectItem value="gte">greater than or equal to</SelectItem>
              <SelectItem value="lte">less than or equal to</SelectItem>
            </SelectContent>
          </Select>
          <Input
            name="courseNumber"
            placeholder="Course Number"
            value={filters.courseNumber}
            onChange={handleChange}
            className="bg-background"
          />
        </div>

        <div>
          <Select value={filters.sbc} onValueChange={(value) => setFilters((prev) => ({ ...prev, sbc: value }))}>
            <SelectTrigger className="w-full bg-background" name="sbc">
              <SelectValue placeholder="SBC Categories" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="Any">Any</SelectItem>
              <SelectItem value="ARTS">ARTS</SelectItem>
              <SelectItem value="CER">CER</SelectItem>
              <SelectItem value="DIV">DIV</SelectItem>
              {/* Add other SBCs here */}
            </SelectContent>
          </Select>
        </div>
        <div className="col-span-1 md:col-span-4 flex justify-end gap-2 mt-2">
          <Button type="button" variant="outline" onClick={handleClear} className="border-border text-text">
            Clear All Filters
          </Button>
          <Button
            type="submit"
            onClick={() => handleSearch()}
            className={`bg-primary text-primary-onPrimary border border-border ${loading ? "opacity-70" : "hover:scale-98"}`}
            disabled={loading}
            aria-busy={loading}
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                  <circle cx="12" cy="12" r="10" strokeWidth="4" strokeOpacity="0.2" />
                  <path d="M22 12a10 10 0 00-10-10" strokeWidth="4" strokeLinecap="round" />
                </svg>
                Searching...
              </span>
            ) : (
              "Search"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default CourseSearchForm;
