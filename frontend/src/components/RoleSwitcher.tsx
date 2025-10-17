import { useContext } from "react";
import { RoleContext, type RoleContextType } from "@/contexts/RoleContext";
import { UserRole } from "@app-types/enums";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const RoleSwitcher = () => {
  const { role, setRole } = useContext(RoleContext) as RoleContextType;
  return (
    <div className="p-1">
      <Select value={role} onValueChange={(value) => setRole(value as UserRole)}>
        <SelectTrigger className="w-full">
          <SelectValue placeholder="Select role" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={UserRole.Student}>Student</SelectItem>
          <SelectItem value={UserRole.Instructor}>Instructor</SelectItem>
          <SelectItem value={UserRole.AcademicAdvisor}>Academic Advisor</SelectItem>
          <SelectItem value={UserRole.Registrar}>Registrar</SelectItem>
        </SelectContent>
      </Select>
    </div>
  );
};

export default RoleSwitcher;
