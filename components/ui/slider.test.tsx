import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { Slider } from "./slider";

describe("Slider", () => {
  it("puts the accessible name and value text on the role=slider thumb", () => {
    const html = renderToString(<Slider aria-labelledby="lbl-rate" aria-valuetext="7%" value={[7]} min={0} max={15} />);
    const thumb = html.match(/<span[^>]*role="slider"[^>]*>/)?.[0] ?? "";
    expect(thumb).toContain('aria-labelledby="lbl-rate"');
    expect(thumb).toContain('aria-valuetext="7%"');
  });
});
