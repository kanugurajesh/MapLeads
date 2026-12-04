import { describe, expect, it } from "vitest";
import { cleanEmail, decodeCfEmail, extractContacts, isAllowedByRobots } from "@/lib/enrich/extract";
import { buildGeocodeParams, normalizePlace } from "@/lib/google/places";

const HTML = `<html><body>
<header><a href="/contact-us">Contact Us</a><a href="https://other.com/contact">x</a></header>
<p>Write to us: info [at] acmehospital [dot] in or <a href="mailto:Sales@AcmeHospital.in?subject=Hi">sales</a></p>
<img src="logo@2x.png"> <span>noreply@example.com</span>
<a href="tel:+91 40 1234 5678">Call</a>
<a href="https://www.facebook.com/acmehospital/">fb</a>
<a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a>
<a href="https://www.linkedin.com/company/acme-hospital">li</a>
<a href="https://instagram.com/acme.hospital">ig</a>
<a href="https://wa.me/914012345678">wa</a>
<script>var x = "hidden@script.com"</script>
</body></html>`;

describe("extractContacts", () => {
  const r = extractContacts(HTML, "https://www.acmehospital.in/");
  it("finds emails including obfuscated ones and ignores junk", () => {
    expect(r.emails.sort()).toEqual(["info@acmehospital.in", "sales@acmehospital.in"]);
  });
  it("finds social profiles but not share links", () => {
    expect(r.socials.facebook).toBe("https://www.facebook.com/acmehospital");
    expect(r.socials.linkedin).toContain("linkedin.com/company/acme-hospital");
    expect(r.socials.instagram).toContain("instagram.com/acme.hospital");
    expect(r.socials.whatsapp).toContain("wa.me/914012345678");
  });
  it("finds phones and same-site contact pages", () => {
    expect(r.phones).toEqual(["+914012345678"]);
    expect(r.contactLinks).toEqual(["https://www.acmehospital.in/contact-us"]);
  });
});

describe("helpers", () => {
  it("cleanEmail rejects images and placeholders", () => {
    expect(cleanEmail("logo@2x.png")).toBeNull();
    expect(cleanEmail("john@example.com")).toBeNull();
    expect(cleanEmail("mailto:Hello@Shop.co.uk")).toBe("hello@shop.co.uk");
  });
  it("decodes Cloudflare-protected emails", () => {
    // key 0x42 XOR "a@b.co"
    const plain = "a@b.co";
    const hex = "42" + [...plain].map((c) => (c.charCodeAt(0) ^ 0x42).toString(16).padStart(2, "0")).join("");
    expect(decodeCfEmail(hex)).toBe(plain);
  });
  it("respects robots.txt", () => {
    const robots = "User-agent: *\nDisallow: /private\nAllow: /private/contact\n\nUser-agent: bad\nDisallow: /";
    expect(isAllowedByRobots(robots, "/")).toBe(true);
    expect(isAllowedByRobots(robots, "/private/x")).toBe(false);
    expect(isAllowedByRobots(robots, "/private/contact")).toBe(true);
  });
  it("builds pincode geocode params", () => {
    const p = buildGeocodeParams({ pincode: "500 081", country: "in" }, "KEY");
    expect(p.get("components")).toBe("postal_code:500081|country:IN");
    expect(p.get("address")).toBeNull();
    const t = buildGeocodeParams({ text: "Telangana" }, "KEY");
    expect(t.get("address")).toBe("Telangana");
  });
  it("normalizes a Places API record", () => {
    const p = normalizePlace({
      id: "abc", displayName: { text: "Acme" }, primaryType: "real_estate_agency",
      addressComponents: [{ longText: "Madhapur", types: ["sublocality_level_1"] }, { longText: "500081", types: ["postal_code"] }],
      nationalPhoneNumber: "040 1234", location: { latitude: 1, longitude: 2 },
    });
    expect(p.category).toBe("Real Estate Agency");
    expect(p.locality).toBe("Madhapur");
    expect(p.postalCode).toBe("500081");
    expect(p.phone).toBe("040 1234");
  });
});
