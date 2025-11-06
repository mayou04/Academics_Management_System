## Auto-Planner Migration Checklist

### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/plan/autoplanner.service.test.ts`
- [ ] Set up test infrastructure for AutoPlannerService
- [ ] Write test cases for:
  - [ ] `buildPrerequisiteDag()`
  - [ ] `topologicalSort()`
  - [ ] `generatePlan()`
  - [ ] Any other auto-planner methods
- [ ] Run tests: `pnpm test plan/autoplanner.service.test.ts`
- [ ] **All tests must pass before proceeding**

---

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/plan.types.ts`, `types/planValidation.types.ts`, etc.
- [ ] Move backend-only types to `backend/src/plan/autoplanner.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/plan/autoplanner.schemas.ts` for auto-planner DTOs
- [ ] Add validation middleware for auto-planner routes

---

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `autoplanner.service.ts`, `autoplanner.router.ts`, `prerequisiteDagBuilder.ts`, `topologicalSort.ts`
- [ ] Refactor frontend imports for auto-planner DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

---

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `autoplanner.service.ts` and related for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `autoplanner.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for auto-planner
- [ ] Check frontend auto-planner flows
- [ ] **If all pass**: Auto-Planner migration complete! 🎉
