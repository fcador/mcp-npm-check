export interface NpmVersionInfo {
  version: string;
  deprecated?: string;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
  peerDependencies?: Record<string, string>;
}

export interface NpmRegistryResponse {
  name: string;
  "dist-tags": Record<string, string>;
  versions: Record<string, NpmVersionInfo>;
  time: Record<string, string>;
}

function encodePackageName(name: string): string {
  return encodeURIComponent(name).replace("%40", "@");
}

export async function fetchPackageInfo(
  packageName: string,
): Promise<NpmRegistryResponse> {
  const url = `https://registry.npmjs.org/${encodePackageName(packageName)}`;
  const response = await fetch(url);

  if (response.status === 404) {
    throw new Error(`Package '${packageName}' not found on npm registry`);
  }

  if (!response.ok) {
    throw new Error(
      `npm registry returned HTTP ${response.status} for '${packageName}'`,
    );
  }

  return (await response.json()) as NpmRegistryResponse;
}
