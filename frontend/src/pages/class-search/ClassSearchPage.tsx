import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const ClassSearchPage = () => {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Class Search & Filters</h1>
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
        <Input placeholder="Subject" />
        <Input placeholder="Course Number" />
        <Input placeholder="Course Description" />
        <Input placeholder="Instructor" />
        <Select>
          <SelectTrigger>
            <SelectValue placeholder="SBC Categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any</SelectItem>
          </SelectContent>
        </Select>
        <Select>
          <SelectTrigger>
            <SelectValue placeholder="Instruction Mode" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="any">Any</SelectItem>
          </SelectContent>
        </Select>
        <Select>
          <SelectTrigger>
            <SelectValue placeholder="Course Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">Open</SelectItem>
          </SelectContent>
        </Select>
        <div className="flex items-center space-x-2">
          <Checkbox id="mon" />
          <label htmlFor="mon">Mon</label>
          <Checkbox id="tue" />
          <label htmlFor="tue">Tue</label>
          <Checkbox id="wed" />
          <label htmlFor="wed">Wed</label>
          <Checkbox id="thu" />
          <label htmlFor="thu">Thu</label>
          <Checkbox id="fri" />
          <label htmlFor="fri">Fri</label>
          <Checkbox id="sat" />
          <label htmlFor="sat">Sat</label>
          <Checkbox id="sun" />
          <label htmlFor="sun">Sun</label>
        </div>
      </div>
      <div className="flex space-x-4 mb-6">
        <Button className="bg-red-600 hover:bg-red-700 text-white">SEARCH</Button>
        <Button variant="outline">CLEAR ALL FILTERS</Button>
      </div>
      <div>
        <h2 className="text-xl font-bold mb-4">Search Results (1 Class found)</h2>
        <div className="border rounded-lg p-4">
          <div className="grid grid-cols-5 gap-4 items-center">
            <div>
              <h3 className="font-bold">CSE 307.01</h3>
              <p className="text-sm">Principles of Programming Languages</p>
              <p className="text-xs text-gray-500">
                Prerequisites: C or higher: CSE 214, CSE 216 or CSE 260; CSE major
              </p>
            </div>
            <div>
              <p className="font-semibold">Christopher Kane</p>
            </div>
            <div>
              <p className="font-semibold">MW 5:00pm - 6:20pm</p>
              <p className="text-sm">Javits Lecture Center 102</p>
            </div>
            <div>
              <p className="font-semibold">133/135</p>
            </div>
            <div className="flex space-x-2">
              <Button variant="outline" size="sm">
                DETAILS
              </Button>
              <Button className="bg-red-600 hover:bg-red-700 text-white" size="sm">
                ADD TO PLANNER
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ClassSearchPage;
