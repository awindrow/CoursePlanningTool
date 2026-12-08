require("../src/test/utils/polyfills");

require("@testing-library/jest-dom");

require("whatwg-fetch");

Object.defineProperty(globalThis, "crypto", {
  configurable: true,
  value: {
    ...(globalThis.crypto || {}),
    randomUUID: jest.fn(
      () => "00000000-0000-4000-8000-000000000000"
    ),
  },
});

// 5. Import MSW AFTER polyfills
const { server } = require("../src/test/mocks/server");

// 6. MSW lifecycle
beforeAll(() => {
  server.listen({
    onUnhandledRequest: "error",
  });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});