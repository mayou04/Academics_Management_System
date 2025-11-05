// ClassSearchForm.tsx
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { ChevronDown, ChevronUp } from "lucide-react";
import { CourseSectionType, InstructionMode, CourseStatus, DayOfWeek, Term } from "@app-types/enums";

const ClassSearchForm = ({ onSearch }: { onSearch: (filters: Record<string, string>) => void }) => {
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [filters, setFilters] = useState({
    "course.code": "",
    "course.department": "",
    "course.number": "",
    courseNumberOp: "eq",
    "semester.term": "any",
    "semester.year": "",
    "section.type": "any",
    "meeting.mode": "any",
    "enrollment.status": "any",
    "section.instructors": "",
    "meeting.days": "any",
    "meeting.location.building": "",
    "meeting.location.room": "",
    "course.description": "",
    "course.sbcs": "any",
  });

  const handleSearch = () => {
    const params: Record<string, string> = {};

    if (filters["course.code"].trim()) params["course.code"] = filters["course.code"].trim();
    if (filters["course.department"].trim()) params["course.department"] = filters["course.department"].trim();
    if (filters["course.number"].trim()) {
      params[`course.number[${filters.courseNumberOp}]`] = filters["course.number"].trim();
    }
    if (filters["semester.term"] !== "any") params["semester.term"] = filters["semester.term"];
    if (filters["semester.year"].trim()) params["semester.year"] = filters["semester.year"].trim();
    if (filters["section.type"] !== "any") params["section.type"] = filters["section.type"];
    if (filters["meeting.mode"] !== "any") params["meeting.mode"] = filters["meeting.mode"];
    if (filters["enrollment.status"] !== "any") params["enrollment.status"] = filters["enrollment.status"];
    if (filters["section.instructors"].trim()) params["section.instructors"] = filters["section.instructors"].trim();
    if (filters["meeting.days"] !== "any") params["meeting.days"] = filters["meeting.days"];
    if (filters["meeting.location.building"].trim())
      params["meeting.location.building"] = filters["meeting.location.building"].trim();
    if (filters["meeting.location.room"].trim())
      params["meeting.location.room"] = filters["meeting.location.room"].trim();
    if (filters["course.description"].trim()) params["course.description"] = filters["course.description"].trim();
    if (filters["course.sbcs"] !== "any") params["course.sbcs"] = filters["course.sbcs"];

    onSearch(params);
  };

  const handleClear = () => {
    setFilters({
      "course.code": "",
      "course.department": "",
      "course.number": "",
      courseNumberOp: "eq",
      "semester.term": "any",
      "semester.year": "",
      "section.type": "any",
      "meeting.mode": "any",
      "enrollment.status": "any",
      "section.instructors": "",
      "meeting.days": "any",
      "meeting.location.building": "",
      "meeting.location.room": "",
      "course.description": "",
      "course.sbcs": "any",
    });
    onSearch({});
  };

  return (
    <div>
      <h2 className="text-lg font-semibold mb-4 text-text">Search Classes</h2>

      {/* Basic Filters */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4">
        <div>
          <label className="text-sm font-medium mb-1 block">Course Code</label>
          <Input
            placeholder="e.g., CSE214"
            value={filters["course.code"]}
            onChange={(e) => setFilters({ ...filters, "course.code": e.target.value })}
            className="bg-background"
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Description</label>
          <Input
            placeholder="e.g., Artificial Intelligence"
            value={filters["course.description"]}
            onChange={(e) => setFilters({ ...filters, "course.description": e.target.value })}
            className="bg-background"
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">SBC</label>
          <select
            className="w-full border rounded px-2 py-1 bg-background"
            value={filters["course.sbcs"]}
            onChange={(e) => setFilters({ ...filters, "course.sbcs": e.target.value })}
          >
            <option value="any">Any</option>
            <option value="ARTS">ARTS</option>
            <option value="CER">CER</option>
            <option value="DIV">DIV</option>
            <option value="ESI">ESI</option>
            <option value="EXP+">EXP+</option>
            <option value="GLO">GLO</option>
            <option value="HFA">HFA</option>
            <option value="HUM">HUM</option>
            <option value="LANG">LANG</option>
            <option value="QPS">QPS</option>
            <option value="SNW">SNW</option>
            <option value="SBS">SBS</option>
            <option value="SBS+">SBS+</option>
            <option value="STAS">STAS</option>
            <option value="TECH">TECH</option>
            <option value="USA">USA</option>
            <option value="WRTD">WRTD</option>
          </select>
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Department</label>
          <Input
            placeholder="e.g., CSE"
            value={filters["course.department"]}
            onChange={(e) => setFilters({ ...filters, "course.department": e.target.value })}
            className="bg-background"
          />
        </div>
        <div>
          <label className="text-sm font-medium mb-1 block">Course Number</label>
          <div className="flex gap-2">
            <Select value={filters.courseNumberOp} onValueChange={(v) => setFilters({ ...filters, courseNumberOp: v })}>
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
              placeholder="e.g., 214"
              value={filters["course.number"]}
              onChange={(e) => setFilters({ ...filters, "course.number": e.target.value })}
              className="bg-background"
            />
          </div>
        </div>
      </div>

      {/* Advanced Filters Toggle */}
      <Button
        type="button"
        variant="outline"
        onClick={() => setShowAdvanced(!showAdvanced)}
        className="mb-4 w-full flex items-center justify-between"
      >
        <span>Advanced Filters</span>
        {showAdvanced ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </Button>

      {/* Advanced Filters */}
      {showAdvanced && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4 p-4 border rounded-lg">
          <div>
            <label className="text-sm font-medium mb-1 block">Semester Term</label>
            <Select
              value={filters["semester.term"]}
              onValueChange={(v) => setFilters({ ...filters, "semester.term": v })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {Object.values(Term).map((term) => (
                  <SelectItem key={term} value={term}>
                    {term}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Semester Year</label>
            <Input
              type="number"
              placeholder="e.g., 2025"
              value={filters["semester.year"]}
              onChange={(e) => setFilters({ ...filters, "semester.year": e.target.value })}
              className="bg-background"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Section Type</label>
            <Select
              value={filters["section.type"]}
              onValueChange={(v) => setFilters({ ...filters, "section.type": v })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {Object.values(CourseSectionType).map((type) => (
                  <SelectItem key={type} value={type}>
                    {type}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Instruction Mode</label>
            <Select
              value={filters["meeting.mode"]}
              onValueChange={(v) => setFilters({ ...filters, "meeting.mode": v })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {Object.values(InstructionMode).map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {mode}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Enrollment Status</label>
            <Select
              value={filters["enrollment.status"]}
              onValueChange={(v) => setFilters({ ...filters, "enrollment.status": v })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {Object.values(CourseStatus).map((status) => (
                  <SelectItem key={status} value={status}>
                    {status}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Instructor</label>
            <Input
              placeholder="Instructor Name"
              value={filters["section.instructors"]}
              onChange={(e) => setFilters({ ...filters, "section.instructors": e.target.value })}
              className="bg-background"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Day of Week</label>
            <Select
              value={filters["meeting.days"]}
              onValueChange={(v) => setFilters({ ...filters, "meeting.days": v })}
            >
              <SelectTrigger className="bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Any</SelectItem>
                {Object.values(DayOfWeek).map((day) => (
                  <SelectItem key={day} value={day}>
                    {day}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Building</label>
            <Input
              placeholder="e.g., Javits"
              value={filters["meeting.location.building"]}
              onChange={(e) => setFilters({ ...filters, "meeting.location.building": e.target.value })}
              className="bg-background"
            />
          </div>
          <div>
            <label className="text-sm font-medium mb-1 block">Room</label>
            <Input
              placeholder="e.g., 100"
              value={filters["meeting.location.room"]}
              onChange={(e) => setFilters({ ...filters, "meeting.location.room": e.target.value })}
              className="bg-background"
            />
          </div>
        </div>
      )}

      {/* Action Buttons */}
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

export default ClassSearchForm;
