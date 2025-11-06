## Scraper Migration Checklist

### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/scraper/scraper.router.test.ts`
- [ ] Set up test infrastructure for Scraper logic
- [ ] Write test cases for:
  - [ ] `scrapeCourses()`
  - [ ] `parsePDF()`
  - [ ] Any other scraper-related methods
- [ ] Run tests: `pnpm test scraper/scraper.router.test.ts`
- [ ] **All tests must pass before proceeding**

---

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/course.types.ts` and related
- [ ] Move backend-only types to `backend/src/scraper/scraper.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/scraper/scraper.schemas.ts` for scraper DTOs
- [ ] Add validation middleware for scraper routes

---

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `scraper.router.ts` and related files
- [ ] Refactor frontend imports for scraper DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

---

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `scraper.router.ts` and related for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `scraper.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for scraper features
- [ ] Check frontend scraper flows
- [ ] **If all pass**: Scraper migration complete! 🎉
