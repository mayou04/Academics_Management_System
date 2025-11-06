## Authentication Migration Checklist

### **Phase 1: Test Suite Setup** ✅
- [ ] Create test file: `backend/src/auth/auth.service.test.ts`
- [ ] Set up test infrastructure for AuthService and mocks
- [ ] Write test cases for:
  - [ ] `login()` - happy path
  - [ ] `login()` - invalid credentials
  - [ ] `validateToken()`
  - [ ] Any other auth-related service methods
- [ ] Run tests: `pnpm test auth/auth.service.test.ts`
- [ ] **All tests must pass before proceeding**

---

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit types in `types/user.types.ts` and any auth-specific types
- [ ] Move backend-only types to `backend/src/auth/auth.models.ts`
- [ ] Keep DTOs in shared types
- [ ] If barrel file exists, note and prepare for atomic removal

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/auth/auth.schemas.ts` for login and token validation
- [ ] Add validation middleware for auth routes

---

### **Phase 4: Import Refactoring** 🔄
- [ ] Refactor imports in `auth.service.ts` and `auth.router.ts`
- [ ] Refactor frontend imports for auth DTOs
- [ ] Remove barrel file if applicable
- [ ] Run build and fix TypeScript errors
- [ ] Commit atomically

---

### **Phase 5: Service Layer Refactoring** 🧹
- [ ] Refactor `auth.service.ts` for clarity and error handling
- [ ] Add JSDoc comments
- [ ] Run tests after each change

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `auth.router.ts` to use validation middleware
- [ ] Test endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite
- [ ] Run type checking
- [ ] Manual smoke test for login/logout
- [ ] Check frontend login flow
- [ ] **If all pass**: Authentication migration complete! 🎉
