import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "..");

describe("P1: Package Exports, Types, Source Maps & ESM Consumer Smoke Tests", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(rootDir, "package.json"), "utf8"));

    it("package.json exports ve bin girişlerinin tüm hedefleri dist/ altında mevcut", () => {
        expect(pkg.exports).toBeDefined();
        expect(pkg.exports["."].types).toBe("./dist/index.d.ts");
        expect(pkg.exports["."].import).toBe("./dist/index.js");

        for (const entry of Object.values(pkg.exports)) {
            if (typeof entry === "string") {
                expect(fs.existsSync(path.join(rootDir, entry))).toBe(true);
            } else if (entry && typeof entry === "object") {
                for (const target of Object.values(entry as Record<string, string>)) {
                    expect(fs.existsSync(path.join(rootDir, target))).toBe(true);
                }
            }
        }

        for (const binPath of Object.values(pkg.bin as Record<string, string>)) {
            expect(fs.existsSync(path.join(rootDir, binPath))).toBe(true);
        }
    });

    it("sourceMap (.js.map) ve declarationMap (.d.ts.map) dosyaları üretilmiş olmalı", () => {
        expect(fs.existsSync(path.join(rootDir, "dist/index.js.map"))).toBe(true);
        expect(fs.existsSync(path.join(rootDir, "dist/index.d.ts.map"))).toBe(true);
        expect(fs.existsSync(path.join(rootDir, "dist/client.js.map"))).toBe(true);
    });

    it("derlenmiş dist/index.js ESM olarak içe aktarılabilir ve temel API sembollerini dışa aktarır", async () => {
        const distIndexUrl = pathToFileURL(path.join(rootDir, "dist/index.js")).href;
        const mod = await import(distIndexUrl);

        expect(typeof mod.IzmirAPI).toBe("function");
        expect(typeof mod.IzmirClient).toBe("function");
        expect(typeof mod.ApiError).toBe("function");
        expect(typeof mod.TimeoutError).toBe("function");
        expect(typeof mod.createMockClient).toBe("function");
        expect(typeof mod.paginatePackages).toBe("function");
        expect(typeof mod.paginateDatastore).toBe("function");
        expect(typeof mod.normalizeDate).toBe("function");
        expect(typeof mod.normalizeCoordinate).toBe("function");
        expect(typeof mod.createObjectValidator).toBe("function");
    });

    it("release-please extra-files listesi mevcut, marker içeriyor ve package.json sürümüyle uyumlu", () => {
        const config = JSON.parse(fs.readFileSync(path.join(rootDir, "release-please-config.json"), "utf8"));
        const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, ".release-please-manifest.json"), "utf8"));

        expect(manifest["."]).toBe(pkg.version);
        const extraFiles: string[] = config.packages["."]["extra-files"];
        expect(Array.isArray(extraFiles)).toBe(true);
        expect(extraFiles.length).toBeGreaterThan(0);

        for (const relPath of extraFiles) {
            const fullPath = path.join(rootDir, relPath);
            expect(fs.existsSync(fullPath), `Missing extra-file: ${relPath}`).toBe(true);
            const content = fs.readFileSync(fullPath, "utf8");
            expect(
                content.includes("x-release-please-version") || content.includes("x-release-please-start-version"),
                `Missing release-please marker in ${relPath}`,
            ).toBe(true);
            expect(content, `Version ${pkg.version} not found in ${relPath}`).toContain(pkg.version);
        }
    });
});
