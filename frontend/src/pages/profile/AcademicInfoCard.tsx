const AcademicInfoCard = () => {
  return (
    <div className="rounded-lg shadow p-6 h-full">
      <h3 className="text-lg font-semibold mb-4">Academic Information</h3>
      <ul className="space-y-2 text-sm">
        <li>
          <span className="font-medium">College:</span> College of Engineering and Applied Sciences
        </li>
        <li>
          <span className="font-medium">Declared Major:</span> Computer Science
        </li>
        <li>
          <span className="font-medium">Declared Double Major:</span> Applied Mathematics & Statistics
        </li>
        <li>
          <span className="font-medium">Planned Majors:</span> Data Science
        </li>
        <li>
          <span className="font-medium">Planned Minors:</span> Digital Art, Art Studio
        </li>
        <li>
          <span className="font-medium">Entry Term:</span> Fall 2022
        </li>
        <li>
          <span className="font-medium">Expected Graduation Term:</span> Fall 2026
        </li>
      </ul>
    </div>
  );
};

export default AcademicInfoCard;
