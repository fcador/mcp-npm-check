import { readFileSync } from "fs";
import semver from "semver";

export interface PackageJson {
  name?: string;
  version?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

export function parsePackageJson(input: string): PackageJson {
  const trimmed = input.trim();

  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed) as PackageJson;
    } catch {
      throw new Error("Invalid JSON provided for package.json");
    }
  }

  try {
    const content = readFileSync(trimmed, "utf-8");
    return JSON.parse(content) as PackageJson;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`File not found: ${trimmed}`);
    }
    throw new Error(`Failed to parse package.json from '${trimmed}': ${err}`);
  }
}

export function extractVersion(range: string): string | null {
  const coerced = semver.coerce(range);
  return coerced ? coerced.version : null;
}

export function versionSatisfiesRange(
  version: string,
  range: string,
): boolean {
  return semver.satisfies(version, range);
}

export function compareVersions(v1: string, v2: string): number {
  return semver.compare(v1, v2);
}
