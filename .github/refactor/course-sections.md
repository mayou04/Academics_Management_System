## Course Sections Migration Checklist

### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/course-sections/sections.repository.test.ts`
- [ ] Set up test infrastructure for SectionsRepository
- [ ] Write test cases for:
  - [ ] `getSection()`
  - [ ] `addSection()`
  - [ ] `updateSection()`
  - [ ] Any other section-related methods
- [ ] Run tests: `pnpm test course-sections/sections.repository.test.ts`
- [ ] **All tests must pass before proceeding**

---

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/course.types.ts` and section types
- [ ] Move backend-only types to `backend/src/course-sections/sections.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/course-sections/sections.schemas.ts` for section DTOs
- [ ] Add validation middleware for section routes

---

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `sections.repository.ts` and `sections.router.ts`
- [ ] Refactor frontend imports for section DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

---

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `sections.repository.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `sections.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for course sections
- [ ] Check frontend section display
- [ ] **If all pass**: Course Sections migration complete! 🎉
