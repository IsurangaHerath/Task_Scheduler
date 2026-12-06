// Test environment: point the app at a dedicated test database.
// Override with TEST_DATABASE_URL (CI sets this to its Postgres service).
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  'postgresql://taskscheduler:taskpass@localhost:5445/taskscheduler_test?sslmode=disable';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-jwt-secret';
process.env.JWT_EXPIRE = '1h';
// Keep email disabled in tests
delete process.env.SMTP_HOST;
delete process.env.SMTP_USER;
delete process.env.SMTP_PASS;
