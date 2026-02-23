# mcp-npm-check

Serveur MCP (Model Context Protocol) qui interroge le registry npm pour vérifier les packages avant toute installation ou suggestion.

## Outils disponibles

| Outil | Description |
|-------|-------------|
| `check_npm_package` | Vérifie un package npm : version, dépréciation, date de publication |
| `check_npm_dependencies` | Analyse un package.json pour détecter les dépendances obsolètes ou dépréciées |
| `get_npm_versions` | Liste les N dernières versions d'un package avec dates et statut |
| `check_conflicts` | Vérifie les conflits de peerDependencies avant d'ajouter un package |

## Installation

```bash
npm install
npm run build
```

## Configuration dans Claude Code

Ajouter dans `.mcp.json` à la racine du projet :

```json
{
  "mcpServers": {
    "npm-check": {
      "command": "node",
      "args": ["/chemin/absolu/vers/mcp-npm-check/dist/index.js"]
    }
  }
}
```

Ou dans `~/.claude/claude_desktop_config.json` pour une configuration globale :

```json
{
  "mcpServers": {
    "npm-check": {
      "command": "node",
      "args": ["/chemin/absolu/vers/mcp-npm-check/dist/index.js"]
    }
  }
}
```

## Développement

```bash
npm run dev    # Lancement avec tsx (hot reload)
npm run build  # Compilation TypeScript
npm start      # Lancement du serveur compilé
```

## Test rapide

Après build, vérifier que le serveur démarre sans erreur :

```bash
node dist/index.js
```

Le serveur attend des messages MCP sur stdin. Utiliser Ctrl+C pour quitter.
