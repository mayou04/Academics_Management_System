## Course Catalog Migration Checklist

### **Phase 1: Test Suite Setup** ✅
### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/courses/course.repository.test.ts`
- [ ] Set up test infrastructure for CourseRepository
- [ ] Write test cases for:
  - [ ] `getCourse()`
  - [ ] `searchCourses()` (multi-criteria: dept, number, credits, sbcs, description, coreq, antireq, advisory prereq)
  - [ ] `addCourse()`
  - [ ] `addClassieLink()` (Classie eval link logic)
  - [ ] `importCourses()` (robust import: instructor creation, HTBA/time parsing, upserts/deletes, error handling)
  - [ ] Any other course-related methods
- [ ] Run tests: `pnpm test courses/course.repository.test.ts`
- [ ] **All tests must pass before proceeding**

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/course.types.ts`
- [ ] Move backend-only types to `backend/src/courses/course.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable
- [ ] Move backend-only types to `backend/src/courses/course.models.ts`
### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/courses/course.schemas.ts` for course DTOs
- [ ] Add validation middleware for course routes

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `course.repository.ts` and `course.router.ts`
- [ ] Refactor frontend imports for course DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `course.repository.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change
- [ ] Refactor imports in `course.repository.ts` and `course.router.ts`
### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `course.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests
- [ ] Run build and fix TypeScript errors
### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for course catalog (multi-criteria search, Classie link, import edge cases)
- [ ] Check frontend course search
- [ ] **If all pass**: Course Catalog migration complete! 🎉
- [ ] Refactor `course.repository.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `course.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for course catalog
- [ ] Check frontend course search
- [ ] **If all pass**: Course Catalog migration complete! 🎉
