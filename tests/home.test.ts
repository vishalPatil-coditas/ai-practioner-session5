import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import HomePage from "@/app/page";

test("home page renders the product name", () => {
  expect(renderToStaticMarkup(createElement(HomePage))).toContain("Incident Response");
});
