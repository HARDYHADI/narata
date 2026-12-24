import { JSDOM } from "jsdom";

/** React 와 testing-library 보다 먼저 import 해야 한다. */
const { window } = new JSDOM("<!doctype html><body></body>", { url: "http://localhost/" });
const globals = {
  window,
  self: window,
  document: window.document,
  navigator: window.navigator,
  localStorage: window.localStorage,
  HTMLElement: window.HTMLElement,
  IS_REACT_ACT_ENVIRONMENT: true,
};
for (const [name, value] of Object.entries(globals)) {
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
}
process.env.NEXT_PUBLIC_SUPABASE_URL = "http://localhost";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
