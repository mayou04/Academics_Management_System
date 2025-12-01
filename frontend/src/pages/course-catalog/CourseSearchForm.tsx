import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const initialAdvancedState = {
  department: "",
  number: "",
  numberOp: "eq",
  credits: "",
  creditsOp: "eq",
  sbcs: "any",
  description: "",
  corequisites: "",
  antirequisites: "",
  advisoryPrerequisites: "",
};

const CourseSearchForm = ({
  onSearch,
  onEnterSearch,
}: {
  onSearch: (filters: Record<string, string>) => void;
  onEnterSearch?: () => void;
}) => {
  const [search, setSearch] = useState("");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [advanced, setAdvanced] = useState<typeof initialAdvancedState>(initialAdvancedState);

  const handleSearch = () => {
    const filters: Record<string, string> = {};

    if (search.trim()) filters.search = search.trim();
    if (advanced.department.trim()) filters.department = advanced.department.trim();
    if (advanced.number.trim()) filters[`number[${advanced.numberOp}]`] = advanced.number.trim();
    if (advanced.credits.trim()) filters[`credits[${advanced.creditsOp}]`] = advanced.credits.trim();
    if (advanced.sbcs && advanced.sbcs !== "any") filters.sbcs = advanced.sbcs;
    if (advanced.description.trim()) filters.description = advanced.description.trim();
    if (advanced.corequisites.trim()) filters.corequisites = advanced.corequisites.trim();
    if (advanced.antirequisites.trim()) filters.antirequisites = advanced.antirequisites.trim();
    if (advanced.advisoryPrerequisites.trim()) filters.advisoryPrerequisites = advanced.advisoryPrerequisites.trim();

    onSearch(filters);
  };

  const handleClear = () => {
    setSearch("");
    setAdvanced(initialAdvancedState);
    onSearch({});
  };

  return (
    <div>
      <div className="mb-4">
        <Input
          placeholder="Search across all fields..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              handleSearch();
              onEnterSearch?.();
            }
          }}
          className="bg-background"
        />
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="mb-4 w-full flex items-center justify-between"
      >
        <span>Advanced Filters</span>
        {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </Button>

      {showAdvanced && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 p-4 border rounded-lg">
          {/* ...existing code... */}

          <div>
            <label className="text-sm font-medium mb-1 block">Department</label>
            <Input
              placeholder="e.g., CSE"
              value={advanced.department}
              onChange={(e) => setAdvanced({ ...advanced, department: e.target.value })}
              className="bg-background"
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Course Number</label>
            <div className="flex gap-2">
              <Select value={advanced.numberOp} onValueChange={(v) => setAdvanced({ ...advanced, numberOp: v })}>
                <SelectTrigger className="w-24 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="eq">=</SelectItem>
                  <SelectItem value="gt">&gt;</SelectItem>
                  <SelectItem value="gte">≥</SelectItem>
                  <SelectItem value="lt">&lt;</SelectItem>
                  <SelectItem value="lte">≤</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="number"
                placeholder="e.g., 200"
                value={advanced.number}
                onChange={(e) => setAdvanced({ ...advanced, number: e.target.value })}
                className="bg-background"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Credits</label>
            <div className="flex gap-2">
              <Select value={advanced.creditsOp} onValueChange={(v) => setAdvanced({ ...advanced, creditsOp: v })}>
                <SelectTrigger className="w-24 bg-background">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="eq">=</SelectItem>
                  <SelectItem value="gt">&gt;</SelectItem>
                  <SelectItem value="gte">≥</SelectItem>
                  <SelectItem value="lt">&lt;</SelectItem>
                  <SelectItem value="lte">≤</SelectItem>
                </SelectContent>
              </Select>
              <Input
                type="number"
                placeholder="e.g., 3"
                value={advanced.credits}
                onChange={(e) => setAdvanced({ ...advanced, credits: e.target.value })}
                className="bg-background"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">SBC</label>
            <Select value={advanced.sbcs} onValueChange={(v) => setAdvanced({ ...advanced, sbcs: v })}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Any" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                <SelectItem value="ARTS">ARTS</SelectItem>
                <SelectItem value="CER">CER</SelectItem>
                <SelectItem value="DIV">DIV</SelectItem>
                <SelectItem value="ESI">ESI</SelectItem>
                <SelectItem value="EXP+">EXP+</SelectItem>
                <SelectItem value="GLO">GLO</SelectItem>
                <SelectItem value="HFA">HFA</SelectItem>
                <SelectItem value="HUM">HUM</SelectItem>
                <SelectItem value="LANG">LANG</SelectItem>
                <SelectItem value="QPS">QPS</SelectItem>
                <SelectItem value="SNW">SNW</SelectItem>
                <SelectItem value="SBS">SBS</SelectItem>
                <SelectItem value="SBS+">SBS+</SelectItem>
                <SelectItem value="STAS">STAS</SelectItem>
                <SelectItem value="TECH">TECH</SelectItem>
                <SelectItem value="USA">USA</SelectItem>
                <SelectItem value="WRTD">WRTD</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Description</label>
            <Input
              placeholder="e.g., Artificial Intelligence"
              value={advanced.description}
              onChange={(e) => setAdvanced({ ...advanced, description: e.target.value })}
              className="bg-background"
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Corequisites</label>
            <Input
              placeholder="e.g., CSE 215"
              value={advanced.corequisites}
              onChange={(e) => setAdvanced({ ...advanced, corequisites: e.target.value })}
              className="bg-background"
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Anti-requisites</label>
            <Input
              placeholder="e.g., CSE 220"
              value={advanced.antirequisites}
              onChange={(e) => setAdvanced({ ...advanced, antirequisites: e.target.value })}
              className="bg-background"
            />
          </div>

          <div>
            <label className="text-sm font-medium mb-1 block">Advisory Prerequisites</label>
            <Input
              placeholder="e.g., CSE 101"
              value={advanced.advisoryPrerequisites}
              onChange={(e) => setAdvanced({ ...advanced, advisoryPrerequisites: e.target.value })}
              className="bg-background"
            />
          </div>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={handleClear}>
          Clear
        </Button>
        <Button onClick={handleSearch} className="bg-primary text-primary-onPrimary">
          Search
        </Button>
      </div>
    </div>
  );
};

export default CourseSearchForm;
