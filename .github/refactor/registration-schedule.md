## Registration & Schedule Migration Checklist

### **Phase 1: Test Suite Setup** ✅
### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/schedule/schedule.service.test.ts`
- [ ] Set up test infrastructure for ScheduleService
- [ ] Write test cases for:
  - [ ] `registerForClass()` (enforce schedule windows, class capacity, prerequisites/corequisites/anti-requisites, time conflicts, registration holds, waitlists)
  - [ ] `dropClass()`
  - [ ] `getSchedule()`
  - [ ] `addWaiver()` (prereq/coreq/antireq waivers)
  - [ ] `runPostTermCheck()` (remove students who fail in-progress prereqs)
  - [ ] `manageWaitlist()` (FIFO, auto-promotion, override)
  - [ ] `manageHolds()` (advisor/registrar scope)
  - [ ] `logAuditEntry()` (all registration actions)
  - [ ] Any other schedule-related methods
- [ ] Run tests: `pnpm test schedule/schedule.service.test.ts`
- [ ] **All tests must pass before proceeding**

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/semester.types.ts` and `types/termPlan.types.ts`
- [ ] Move backend-only types to `backend/src/schedule/schedule.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable
- [ ] Move backend-only types to `backend/src/schedule/schedule.models.ts`
### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/schedule/schedule.schemas.ts` for schedule DTOs
- [ ] Add validation middleware for schedule routes

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `schedule.service.ts` and `schedule.router.ts`
- [ ] Refactor frontend imports for schedule DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `schedule.service.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change
- [ ] Refactor imports in `schedule.service.ts` and `schedule.router.ts`
### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `schedule.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests
- [ ] Run build and fix TypeScript errors
### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for registration/schedule (all edge cases: windows, capacity, prereqs, waivers, holds, waitlists)
- [ ] Check frontend registration flow
- [ ] **If all pass**: Registration & Schedule migration complete! 🎉
- [ ] Refactor `schedule.service.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `schedule.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for registration/schedule
- [ ] Check frontend registration flow
- [ ] **If all pass**: Registration & Schedule migration complete! 🎉
