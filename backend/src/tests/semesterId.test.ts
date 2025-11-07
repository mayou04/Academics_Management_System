// Example semester objects
const legacySemester = { term: "Fall", year: 2025 };
const newSemester = { semesterId: 1258, displayName: "Fall 2025" };
const mixedSemester = { semesterId: 1258, term: "Fall", year: 2025 };

function getSemesterId(sem: any): number | undefined {
  return sem.semesterId ?? sem.semesterId ?? undefined;
}

function getDisplayName(sem: any): string {
  return (
    sem.displayName ??
    (sem.term && sem.year ? `${sem.term} ${sem.year}` : getSemesterId(sem) ? String(getSemesterId(sem)) : "")
  );
}

describe("SemesterId Logic", () => {
  it("handles new format", () => {
    expect(getSemesterId(newSemester)).toBe(1258);
    expect(getDisplayName(newSemester)).toBe("Fall 2025");
  });

  it("handles legacy format", () => {
    expect(getSemesterId(legacySemester)).toBeUndefined();
    expect(getDisplayName(legacySemester)).toBe("Fall 2025");
  });

  it("handles mixed format", () => {
    expect(getSemesterId(mixedSemester)).toBe(1258);
    expect(getDisplayName(mixedSemester)).toBe("Fall 2025");
  });
});
