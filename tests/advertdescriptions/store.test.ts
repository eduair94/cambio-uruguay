import { describe, expect, it } from "vitest";
import { advertDescriptionId, descriptionUpdate } from "../../classes/advertdescriptions/store";
import { wantsStoredText } from "../../classes/advertdescriptions/stored";

const now = new Date("2027-01-01T12:00:00Z");
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000);

describe("advertDescriptionId", () => {
  it("gives one advert one id, whichever catalogue names it", () => {
    expect(advertDescriptionId(["ml", "MLU12"].join("-"))).toBe("ml:MLU12");
    expect(advertDescriptionId(["fb", "123456"].join("-"))).toBe("fb:123456");
    expect(advertDescriptionId("ml:MLU12")).toBe("ml:MLU12");
    expect(advertDescriptionId("store:tyt:9-a")).toBe("store:tyt:9-a");
    expect(advertDescriptionId("julio-12")).toBe("julio-12");
  });
});

describe("descriptionUpdate", () => {
  const advert = { id: "julio-12", raw: "<p>ÚNICO dueño 😀<br>2014 138.000</p><p>Cel 099 123 456 www.x.uy</p>" };

  it("publishes the seller's words and figures, without the contact", () => {
    const set = descriptionUpdate(advert, undefined, now)!;
    expect(set.text).toContain("ÚNICO dueño 😀\n2014 138.000");
    expect(set.text).not.toMatch(/099|www|<p>/);
  });

  it("writes nothing for a text it has, and only the day once it is three days old", () => {
    const hash = String(descriptionUpdate(advert, undefined, now)!.hash);
    expect(descriptionUpdate(advert, { hash, seenAt: daysAgo(1) }, now)).toBeNull();
    expect(descriptionUpdate(advert, { hash, seenAt: daysAgo(4) }, now)).toEqual({ seenAt: now });
    expect(descriptionUpdate(advert, { hash: "other", seenAt: daysAgo(1) }, now)).toMatchObject({ id: "julio-12", hash });
  });

  it("does not publish an advert whose text was only a phone", () => {
    expect(descriptionUpdate({ id: "a", raw: "099 123 456" }, undefined, now)).toBeNull();
  });
});

it("leaves Marketplace adverts to fbitemphotos", () => {
  expect(wantsStoredText(["fb", "123456"].join("-"))).toBe(false);
  expect(wantsStoredText("julio-12")).toBe(true);
  expect(wantsStoredText(undefined)).toBe(false);
});
