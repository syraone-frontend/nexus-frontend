import { render, act } from "@testing-library/react";
import { describe, it, expect, beforeEach } from "vitest";
import i18n from "../index.js";
import App from "../../App.jsx";

describe("document direction", () => {
  beforeEach(() => {
    document.documentElement.dir = "ltr";
    document.documentElement.lang = "en";
  });

  it("sets dir=rtl when language is ar", async () => {
    render(<App />);
    await act(async () => { await i18n.changeLanguage("ar"); });
    expect(document.documentElement.dir).toBe("rtl");
    expect(document.documentElement.lang).toBe("ar");
  });

  it("sets dir=ltr when language is en", async () => {
    render(<App />);
    await act(async () => { await i18n.changeLanguage("en"); });
    expect(document.documentElement.dir).toBe("ltr");
    expect(document.documentElement.lang).toBe("en");
  });
});
