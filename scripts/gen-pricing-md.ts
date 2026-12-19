async function main(): Promise<void> {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const { createServer } = await import("vite");

  const rootDir = path.resolve(import.meta.dirname, "..");
  const vite = await createServer({
    root: rootDir,
    resolve: {
      alias: {
        "@": rootDir,
      },
    },
    server: { middlewareMode: true },
    appType: "custom",
    optimizeDeps: { noDiscovery: true },
  });

  try {
    const mod = (await vite.ssrLoadModule("/lib/pricing-docs.ts")) as {
      generatePricingSourcesMarkdown: () => string;
    };
    const markdown = mod.generatePricingSourcesMarkdown();
    const outPath = path.join(rootDir, "PRICING_SOURCES.md");
    await fs.writeFile(outPath, markdown, "utf8");
    console.log(`Wrote ${outPath}`);
  } finally {
    await vite.close();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
