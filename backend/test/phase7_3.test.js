const { describe, it } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");

describe("AGRONEX Phase 7.3 Localization, Botanical Design & Asset Verification Suite", () => {
  const rootDir = path.resolve(__dirname, "../..");
  const i18nPath = path.join(rootDir, "src/lib/i18n.ts");
  const stylesPath = path.join(rootDir, "src/styles.css");
  const licensesPath = path.join(rootDir, "docs/AGRONEX_IMAGE_ASSET_LICENSES.md");

  const SUPPORTED_LANGS = ["en", "hi", "pa", "mr", "bn", "gu", "ta", "te", "kn", "ml", "ur"];

  it("1. Localization Dictionary Integrity: All 11 Indian Languages Present with Key Parity", () => {
    assert.ok(fs.existsSync(i18nPath), "src/lib/i18n.ts must exist");
    const content = fs.readFileSync(i18nPath, "utf-8");

    // Extract TRANSLATIONS object using regex or evaluated structure
    for (const lang of SUPPORTED_LANGS) {
      assert.ok(
        content.includes(`${lang}: {`),
        `Language block '${lang}' must be present in TRANSLATIONS`,
      );
    }

    // Require the compiled / exported translations through node
    // Since i18n.ts is TypeScript, let's parse keys from en block
    const enBlockMatch = content.match(/en:\s*\{([\s\S]*?)\n\s*\},/);
    assert.ok(enBlockMatch, "en block must be identifiable in TRANSLATIONS");
    const enBlock = enBlockMatch[1];
    const enKeys = Array.from(
      new Set(Array.from(enBlock.matchAll(/^\s*([a-zA-Z0-9_]+):/gm)).map((m) => m[1])),
    );

    assert.ok(enKeys.length >= 170, `Expected at least 170 keys in en, found ${enKeys.length}`);

    // Verify key parity across all 10 other languages
    for (const lang of SUPPORTED_LANGS) {
      if (lang === "en") continue;
      const langBlockRegex = new RegExp(`${lang}:\\s*\\{([\\s\\S]*?)\\n\\s*\\},`);
      const match = content.match(langBlockRegex);
      assert.ok(match, `Language block '${lang}' must match regex`);
      const langBlock = match[1];
      const langKeys = new Set(
        Array.from(langBlock.matchAll(/^\s*([a-zA-Z0-9_]+):/gm)).map((m) => m[1]),
      );

      const missing = enKeys.filter((k) => !langKeys.has(k));
      assert.strictEqual(
        missing.length,
        0,
        `Language '${lang}' is missing keys: ${missing.slice(0, 5).join(", ")}`,
      );

      assert.strictEqual(
        langKeys.size,
        enKeys.length,
        `Language '${lang}' should have exact key count ${enKeys.length}, found ${langKeys.size}`,
      );
    }
  });

  it("2. Botanical Green Design Token Conformance in src/styles.css", () => {
    assert.ok(fs.existsSync(stylesPath), "src/styles.css must exist");
    const cssContent = fs.readFileSync(stylesPath, "utf-8");

    const requiredTokens = [
      "#D2DFCC", // Main Canvas / Sage Green
      "#E3EBDD", // Card / Form Surface
      "#B7C9AE", // Secondary Soft Surface
      "#89A383", // Botanical Accent / Leaf
      "#426B50", // Primary Forest CTA
      "#203E2C", // Deep Forest Heading / Nav
      "#4D6453", // Secondary Text / Subtitle
      "#A9BDA4", // Subtle Border
    ];

    for (const token of requiredTokens) {
      assert.ok(
        cssContent.toLowerCase().includes(token.toLowerCase()),
        `Token '${token}' must be present in src/styles.css`,
      );
    }

    // Typography verification: Anton display font should NOT be used
    assert.ok(
      !cssContent.toLowerCase().includes("font-family: 'anton'"),
      "Anton display font should be replaced with clean legible typography",
    );
  });

  it("3. Authentic Agricultural Image Assets & Licensing Conformance", () => {
    assert.ok(fs.existsSync(licensesPath), "docs/AGRONEX_IMAGE_ASSET_LICENSES.md must exist");
    const licensesContent = fs.readFileSync(licensesPath, "utf-8");

    const requiredAssets = [
      "public/images/hero/agricultural-landscape.svg",
      "public/images/dashboard/farmer-field-banner.svg",
      "public/images/agriculture/mandi-procurement.svg",
      "public/images/agriculture/enterprise-sourcing.svg",
      "public/images/crops/wheat-harvest.svg",
      "public/images/crops/paddy-rice.svg",
      "public/images/crops/pulses-chana.svg",
      "public/images/crops/oilseeds-mustard.svg",
      "public/images/crops/vegetables-fresh.svg",
      "public/images/auth/farm-sunset.svg",
    ];

    for (const relPath of requiredAssets) {
      const fullPath = path.join(rootDir, relPath);
      assert.ok(fs.existsSync(fullPath), `Asset '${relPath}' must exist on disk`);
      const stat = fs.statSync(fullPath);
      assert.ok(stat.size > 200, `Asset '${relPath}' must not be empty (size: ${stat.size} bytes)`);

      // Verify asset basename is documented in licenses file
      const basename = path.basename(relPath);
      assert.ok(
        licensesContent.includes(basename),
        `Asset '${basename}' must be documented in docs/AGRONEX_IMAGE_ASSET_LICENSES.md`,
      );
    }
  });

  it("4. Collapsible Deep Forest Navigation Shell Conformance", () => {
    const shellPath = path.join(rootDir, "src/components/AppShell.tsx");
    assert.ok(fs.existsSync(shellPath), "src/components/AppShell.tsx must exist");
    const shellContent = fs.readFileSync(shellPath, "utf-8");

    // Verify deep forest navigation styling #203E2C
    assert.ok(
      shellContent.includes("#203E2C"),
      "AppShell sidebar must use Deep Forest Green #203E2C",
    );
    // Verify collapsed state persistence in localStorage
    assert.ok(
      shellContent.includes("agronex_sidebar_collapsed"),
      "Sidebar state must persist in localStorage via agronex_sidebar_collapsed",
    );
    // Verify role-based navigation links
    assert.ok(shellContent.includes("/farmer"), "Sidebar must link to /farmer");
    assert.ok(shellContent.includes("/marketplace"), "Sidebar must link to /marketplace");
    assert.ok(shellContent.includes("/queue"), "Sidebar must link to /queue");
  });

  it("5. Live Token Desk & 3-Day Reset Anti-Overlap Verification", () => {
    const homePath = path.join(rootDir, "src/routes/index.tsx");
    assert.ok(fs.existsSync(homePath), "src/routes/index.tsx must exist");
    const homeContent = fs.readFileSync(homePath, "utf-8");

    // Verify Live Token Desk is rendered as compact table preventing text overlap
    assert.ok(
      homeContent.includes("<table") ||
        homeContent.includes("table-auto") ||
        homeContent.includes("min-w-"),
      "Live Token Desk must use a tabular/structured layout with min-widths to prevent overlap",
    );
    // Verify 3-day cycle countdown / reset presence
    assert.ok(
      homeContent.includes("Asia/Kolkata"),
      "Queue cycle calculation must explicitly target Asia/Kolkata timezone",
    );
  });
});
