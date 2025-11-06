## Import Data Migration Checklist

### **Phase 1: Test Suite Setup** ✅
### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/import/import.service.test.ts`
- [ ] Set up test infrastructure for ImportService
- [ ] Write test cases for:
  - [ ] `importUsers()`
  - [ ] `importCourses()`
  - [ ] `importSchedule()`
  - [ ] `importDegreeRequirements()` (YAML AST logic, partial import with error reporting, versioning)
  - [ ] `importAcademicCalendar()` (overwrite with warning, term-based logic)
  - [ ] Any other import-related methods
- [ ] Run tests: `pnpm test import/import.service.test.ts`
- [ ] **All tests must pass before proceeding**

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/user.types.ts`, `types/course.types.ts`, etc.
- [ ] Move backend-only types to `backend/src/import/import.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable
- [ ] Move backend-only types to `backend/src/import/import.models.ts`
### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/import/import.schemas.ts` for import DTOs
- [ ] Add validation middleware for import routes

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `import.service.ts` and `import.router.ts`
- [ ] Refactor frontend imports for import DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `import.service.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change
- [ ] Refactor imports in `import.service.ts` and `import.router.ts`
### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `import.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests
- [ ] Run build and fix TypeScript errors
### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for import features (degree requirements AST, academic calendar overwrite, error reporting)
- [ ] Check frontend import flows
- [ ] **If all pass**: Import Data migration complete! 🎉
- [ ] Refactor `import.service.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `import.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for import features
- [ ] Check frontend import flows
- [ ] **If all pass**: Import Data migration complete! 🎉
