import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { fetchPackageInfo } from "./registry.js";
import {
  parsePackageJson,
  extractVersion,
  versionSatisfiesRange,
} from "./utils.js";

export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "npm-check",
    version: "1.0.0",
  });

  // ─── Tool 1: check_npm_package ──────────────────────────────────────

  server.tool(
    "check_npm_package",
    "TOUJOURS appeler cet outil avant d'installer, de suggérer, de modifier ou de mentionner un package npm. Vérifie l'existence du package, sa dernière version, son statut de dépréciation et sa date de dernière publication.",
    { package_name: z.string().describe("Nom du package npm à vérifier") },
    async ({ package_name }) => {
      try {
        const data = await fetchPackageInfo(package_name);
        const latest = data["dist-tags"].latest;
        const latestInfo = data.versions[latest];
        const publishDate = data.time[latest] ?? "unknown";
        const totalVersions = Object.keys(data.versions).length;

        const result = {
          name: data.name,
          latest_version: latest,
          deprecated: latestInfo?.deprecated
            ? latestInfo.deprecated
            : false,
          last_published: publishDate,
          total_versions: totalVersions,
          npm_url: `https://www.npmjs.com/package/${data.name}`,
        };

        return {
          content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ error: (err as Error).message }),
            },
          ],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 2: check_npm_dependencies ─────────────────────────────────

  server.tool(
    "check_npm_dependencies",
    "TOUJOURS appeler cet outil quand un fichier package.json est présent dans le contexte. Analyse toutes les dépendances pour détecter les packages obsolètes ou dépréciés.",
    {
      package_json: z
        .string()
        .describe("Contenu JSON brut du package.json ou chemin vers le fichier"),
    },
    async ({ package_json }) => {
      try {
        const pkg = parsePackageJson(package_json);
        const allDeps: Record<string, string> = {
          ...pkg.dependencies,
          ...pkg.devDependencies,
        };

        const entries = Object.entries(allDeps);
        if (entries.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify({ message: "No dependencies found" }),
              },
            ],
          };
        }

        const BATCH_SIZE = 8;
        const results: Array<{
          name: string;
          current_range: string;
          current_version: string | null;
          latest_version: string | null;
          outdated: boolean;
          deprecated: string | boolean;
          error?: string;
        }> = [];

        for (let i = 0; i < entries.length; i += BATCH_SIZE) {
          const batch = entries.slice(i, i + BATCH_SIZE);
          const settled = await Promise.allSettled(
            batch.map(async ([name, range]) => {
              const data = await fetchPackageInfo(name);
              const latest = data["dist-tags"].latest;
              const latestInfo = data.versions[latest];
              const currentVersion = extractVersion(range);

              let outdated = false;
              if (currentVersion && latest) {
                outdated = !versionSatisfiesRange(latest, range);
              }

              return {
                name,
                current_range: range,
                current_version: currentVersion,
                latest_version: latest,
                outdated,
                deprecated: latestInfo?.deprecated
                  ? latestInfo.deprecated
                  : false,
              };
            }),
          );

          for (const result of settled) {
            if (result.status === "fulfilled") {
              results.push(result.value);
            } else {
              const failedName = batch[settled.indexOf(result)][0];
              results.push({
                name: failedName,
                current_range: allDeps[failedName],
                current_version: null,
                latest_version: null,
                outdated: false,
                deprecated: false,
                error: result.reason?.message ?? "Unknown error",
              });
            }
          }
        }

        const summary = {
          total: results.length,
          outdated: results.filter((r) => r.outdated).length,
          deprecated: results.filter((r) => r.deprecated !== false).length,
          ok: results.filter(
            (r) => !r.outdated && r.deprecated === false && !r.error,
          ).length,
          errors: results.filter((r) => r.error).length,
        };

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ summary, packages: results }, null, 2),
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ error: (err as Error).message }),
            },
          ],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 3: get_npm_versions ───────────────────────────────────────

  server.tool(
    "get_npm_versions",
    "Appeler cet outil quand l'utilisateur hésite entre plusieurs versions d'un package ou veut connaître l'historique des versions récentes.",
    {
      package_name: z.string().describe("Nom du package npm"),
      count: z
        .number()
        .default(5)
        .describe("Nombre de versions récentes à retourner (défaut: 5)"),
    },
    async ({ package_name, count }) => {
      try {
        const data = await fetchPackageInfo(package_name);
        const allVersions = Object.keys(data.versions);
        const recentVersions = allVersions.slice(-count).reverse();

        const versions = recentVersions.map((v) => ({
          version: v,
          published: data.time[v] ?? "unknown",
          deprecated: data.versions[v]?.deprecated
            ? data.versions[v].deprecated
            : false,
        }));

        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify(
                { name: data.name, total_versions: allVersions.length, versions },
                null,
                2,
              ),
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ error: (err as Error).message }),
            },
          ],
          isError: true,
        };
      }
    },
  );

  // ─── Tool 4: check_conflicts ────────────────────────────────────────

  server.tool(
    "check_conflicts",
    "Appeler cet outil systématiquement avant d'ajouter une nouvelle dépendance à un projet. Vérifie les peerDependencies du package candidat par rapport aux versions déjà installées dans le projet.",
    {
      package_name: z
        .string()
        .describe("Nom du package npm candidat à l'installation"),
      package_json: z
        .string()
        .describe("Contenu JSON brut du package.json du projet ou chemin vers le fichier"),
    },
    async ({ package_name, package_json }) => {
      try {
        const data = await fetchPackageInfo(package_name);
        const latest = data["dist-tags"].latest;
        const latestInfo = data.versions[latest];
        const peerDeps = latestInfo?.peerDependencies ?? {};

        const pkg = parsePackageJson(package_json);
        const projectDeps: Record<string, string> = {
          ...pkg.dependencies,
          ...pkg.devDependencies,
        };

        const peerEntries = Object.entries(peerDeps);

        if (peerEntries.length === 0) {
          return {
            content: [
              {
                type: "text" as const,
                text: JSON.stringify(
                  {
                    package: package_name,
                    version: latest,
                    message: "No peer dependencies declared",
                  },
                  null,
                  2,
                ),
              },
            ],
          };
        }

        const incompatible: Array<{
          peer: string;
          required: string;
          installed: string;
          installed_version: string | null;
        }> = [];
        const compatible: Array<{
          peer: string;
          required: string;
          installed: string;
        }> = [];
        const missing: Array<{ peer: string; required: string }> = [];

        for (const [peer, requiredRange] of peerEntries) {
          const installedRange = projectDeps[peer];

          if (!installedRange) {
            missing.push({ peer, required: requiredRange });
            continue;
          }

          const installedVersion = extractVersion(installedRange);

          if (
            installedVersion &&
            versionSatisfiesRange(installedVersion, requiredRange)
          ) {
            compatible.push({
              peer,
              required: requiredRange,
              installed: installedRange,
            });
          } else {
            incompatible.push({
              peer,
              required: requiredRange,
              installed: installedRange,
              installed_version: installedVersion,
            });
          }
        }

        const result = {
          package: package_name,
          version: latest,
          peer_dependencies_count: peerEntries.length,
          incompatible,
          compatible,
          missing,
          disclaimer:
            "Cette analyse ne couvre que les peerDependencies directes. Les dépendances transitives peuvent introduire des conflits supplémentaires.",
        };

        return {
          content: [
            { type: "text" as const, text: JSON.stringify(result, null, 2) },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: JSON.stringify({ error: (err as Error).message }),
            },
          ],
          isError: true,
        };
      }
    },
  );

  return server;
}
