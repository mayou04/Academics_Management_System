## GPA Calculation Migration Checklist

### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/grades/grade.repository.test.ts`
- [ ] Set up test infrastructure for GradeRepository
- [ ] Write test cases for:
  - [ ] `calculateGPA()`
  - [ ] `addGrade()`
  - [ ] Any other grade-related methods
- [ ] Run tests: `pnpm test grades/grade.repository.test.ts`
- [ ] **All tests must pass before proceeding**

---

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/academicRecord.types.ts`
- [ ] Move backend-only types to `backend/src/grades/grade.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/grades/grade.schemas.ts` for grade DTOs
- [ ] Add validation middleware for grade routes

---

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `grade.repository.ts`
- [ ] Refactor frontend imports for grade DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

---

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `grade.repository.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update grade routes to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for GPA calculation
- [ ] Check frontend GPA display
- [ ] **If all pass**: GPA Calculation migration complete! 🎉
