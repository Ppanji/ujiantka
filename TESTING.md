# 🧪 Testing Documentation

## Setup

Testing menggunakan **Vitest** + **React Testing Library**.

### Install Dependencies

Dependencies sudah terinstall via `package.json`:
- `vitest` - Test runner
- `@testing-library/react` - React component testing
- `@testing-library/jest-dom` - DOM matchers
- `jsdom` - DOM environment untuk tests

## Running Tests

```bash
# Run all tests
npm test

# Run tests in watch mode (auto-rerun on file changes)
npm test -- --watch

# Run tests with UI (interactive)
npm run test:ui

# Run tests with coverage report
npm run test:coverage
```

## Test Structure

```
test/
├── setup.ts                    # Test configuration & setup
└── utils/
    └── scoreCalculator.test.ts # Tests for score calculation
```

## Current Test Coverage

### ✅ Score Calculator Tests

File: `test/utils/scoreCalculator.test.ts`

Tests untuk fungsi `calculateScore` yang menghitung nilai ujian:

- ✅ Empty questions handling
- ✅ PILIHAN_GANDA (multiple choice) scoring
- ✅ BENAR_SALAH (true/false) scoring
- ✅ ISIAN_SINGKAT (short answer) scoring (case insensitive)
- ✅ MENJODOHKAN (matching) scoring
- ✅ Mixed question types
- ✅ Score rounding

**Example:**
```typescript
it('should calculate score for PILIHAN_GANDA correctly', () => {
  const questions = [/* ... */];
  expect(calculateScore(questions, { '1': 'B', '2': 'B' })).toBe(100);
});
```

## Writing New Tests

### Unit Test Example

```typescript
import { describe, it, expect } from 'vitest';

describe('MyFunction', () => {
  it('should do something', () => {
    expect(myFunction(input)).toBe(expectedOutput);
  });
});
```

### Component Test Example

```typescript
import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { MyComponent } from '../components/MyComponent';

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});
```

## Test Configuration

File: `vitest.config.ts`

- **Environment**: `jsdom` (browser-like environment)
- **Globals**: `true` (vitest globals available)
- **Setup**: `test/setup.ts` (jest-dom matchers)

## Coverage Goals

Target coverage untuk critical functions:
- ✅ Score calculation: 100%
- ⏳ API functions: 80%+
- ⏳ Utility functions: 80%+

## Best Practices

1. **Test critical business logic first**
   - Score calculation ✅
   - Password hashing (backend)
   - Input validation

2. **Keep tests simple and focused**
   - One assertion per test when possible
   - Clear test names

3. **Test edge cases**
   - Empty inputs
   - Null/undefined values
   - Invalid data

4. **Mock external dependencies**
   - API calls
   - Browser APIs
   - Third-party libraries

## Future Test Additions

### Priority 1 (Critical)
- [ ] API error handling tests
- [ ] Input validation tests
- [ ] Authentication flow tests

### Priority 2 (Important)
- [ ] Component rendering tests
- [ ] User interaction tests
- [ ] Form validation tests

### Priority 3 (Nice to have)
- [ ] E2E tests (Playwright/Cypress)
- [ ] Performance tests
- [ ] Accessibility tests

---

**Note**: Testing framework sudah setup. Tambahkan tests sesuai kebutuhan development.

