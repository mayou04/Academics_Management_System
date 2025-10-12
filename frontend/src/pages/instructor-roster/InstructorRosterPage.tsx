import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const students = [
  { id: "112831282", name: "Yugi Zhang", grade: "I" },
  { id: "113436565", name: "Martin You", grade: "A" },
  { id: "114623412", name: "Wilson Wuchen", grade: "A" },
  { id: "114757845", name: "Tarlor Shao", grade: "A" },
  { id: "115947842", name: "Neoma Khan", grade: "B+" },
  { id: "116123456", name: "Charles Brown", grade: "C+" },
  { id: "116466277", name: "Lin Green", grade: "B-" },
];

const InstructorRosterPage = () => {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">My Class - 416.01: Software Engineering</h1>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <div className="mb-4">
            <Select defaultValue="cse416">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="cse416">CSE 416.01: Software Engineering</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="border rounded-lg p-4 bg-gray-50">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="font-bold">Schedule</p>
                <p>TuTh 6:30PM - 7:50PM</p>
                <p>COMPUTER SCI 2120</p>
              </div>
              <div>
                <p className="font-bold">Enrollment</p>
                <p>40/60</p>
              </div>
              <div>
                <p className="font-bold">Semester</p>
                <p>FALL 2025</p>
              </div>
              <div>
                <p className="font-bold">Department</p>
                <p>Computer Science</p>
              </div>
              <div>
                <p className="font-bold">Credits</p>
                <p>3 units</p>
              </div>
              <div>
                <p className="font-bold">Type</p>
                <p>LEC</p>
              </div>
              <div>
                <p className="font-bold">Solar ID</p>
                <p>89907</p>
              </div>
              <div>
                <p className="font-bold">Not Submitted Grade</p>
                <p>40/40</p>
              </div>
            </div>
          </div>
        </div>
        <div className="border rounded-lg p-4 flex flex-col items-center justify-center bg-red-50">
          <h2 className="text-xl font-bold">Alan Turing</h2>
          <p>ID: 100876543</p>
          <p>Email: alan.turing@stonybrook.edu</p>
        </div>
      </div>
      <div className="mt-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Class Roster & Grade Submission</h2>
          <div className="flex space-x-2">
            <Button variant="outline">EXPORT ROSTER</Button>
            <Button variant="outline">EXPORT GRADES</Button>
            <Button className="bg-red-600 hover:bg-red-700 text-white">SUBMIT GRADES</Button>
          </div>
        </div>
        <div className="border rounded-lg">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>ID</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {students.map((student) => (
                <TableRow key={student.id}>
                  <TableCell>{student.name}</TableCell>
                  <TableCell>{student.id}</TableCell>
                  <TableCell>
                    <Select defaultValue={student.grade}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="A">A</SelectItem>
                        <SelectItem value="A-">A-</SelectItem>
                        <SelectItem value="B+">B+</SelectItem>
                        <SelectItem value="B">B</SelectItem>
                        <SelectItem value="B-">B-</SelectItem>
                        <SelectItem value="C+">C+</SelectItem>
                        <SelectItem value="C">C</SelectItem>
                        <SelectItem value="D">D</SelectItem>
                        <SelectItem value="F">F</SelectItem>
                        <SelectItem value="I">I</SelectItem>
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    <div className="flex space-x-2">
                      <Button variant="outline" size="sm">
                        VIEW PROFILE
                      </Button>
                      <Button variant="outline" size="sm">
                        EXTEND 1 GRADE DEADLINE
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  );
};

export default InstructorRosterPage;
