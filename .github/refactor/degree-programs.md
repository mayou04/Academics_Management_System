## Degree Programs Migration Checklist

### **Phase 1: Test Suite Setup** ✅
  - [ ] `getDegreeRequirements()`
  - [ ] `declareMajorOrMinor()` (enforce 2 majors/3 minors, approval workflow, admission requirements, calendar dependencies)
  - [ ] `waiveAdmissionRequirements()` (advisor/registrar logic)
  - [ ] `updateAuditLog()` (all actions: request, approval, denial, waiver)
  - [ ] Any other degree-related methods
- [ ] Run tests: `pnpm test programs/programs.service.test.ts`
### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for degree programs (declaration limits, approval workflow, admission requirements, audit log)
- [ ] Check frontend degree declaration
- [ ] **If all pass**: Degree Programs migration complete! �
- [ ] Audit types in `types/plan.types.ts` and `types/planValidation.types.ts`
- [ ] Move backend-only types to `backend/src/programs/programs.models.ts`
- [ ] Keep DTOs in shared types
- [ ] Remove barrel file if applicable

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/programs/programs.schemas.ts` for degree DTOs
- [ ] Add validation middleware for programs routes

---

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `programs.service.ts` and `programs.route.ts`
- [ ] Refactor frontend imports for degree DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

---

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `programs.service.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `programs.route.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for degree programs
- [ ] Check frontend degree declaration
- [ ] **If all pass**: Degree Programs migration complete! 🎉
