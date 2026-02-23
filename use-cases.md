# Scénarios de test — mcp-npm-check

## 1. Déclenchement explicite

### 1.1 Vérifier un package courant
**Prompt :** "Vérifie le package express sur npm"
**Attendu :** `check_npm_package("express")` → version latest, pas deprecated, date récente.

### 1.2 Vérifier un package déprécié
**Prompt :** "Est-ce que le package request est toujours maintenu ?"
**Attendu :** `check_npm_package("request")` → deprecated avec raison.

### 1.3 Package scoped
**Prompt :** "Quelle est la dernière version de @types/node ?"
**Attendu :** `check_npm_package("@types/node")` → version, pas deprecated.

### 1.4 Package inexistant
**Prompt :** "Installe le package xxxinexistantxxx"
**Attendu :** `check_npm_package("xxxinexistantxxx")` → erreur "not found".

## 2. Déclenchement proactif

### 2.1 Analyse du package.json du projet
**Prompt :** "Analyse les dépendances de ce projet"
**Attendu :** `check_npm_dependencies` avec le package.json du projet → summary avec total/outdated/deprecated.

### 2.2 Suggestion d'installation
**Prompt :** "J'ai besoin d'un ORM pour PostgreSQL, utilise Sequelize"
**Attendu :** `check_npm_package("sequelize")` appelé avant de suggérer l'installation.

## 3. Historique de versions

### 3.1 Versions récentes
**Prompt :** "Montre-moi les 10 dernières versions de react"
**Attendu :** `get_npm_versions("react", 10)` → liste avec dates et statut deprecated.

### 3.2 Choix de version
**Prompt :** "Je ne sais pas quelle version de typescript utiliser"
**Attendu :** `get_npm_versions("typescript")` → 5 dernières versions par défaut.

## 4. Détection de conflits

### 4.1 Conflit de peer dependencies
**Prompt :** "Ajoute react-dom@18 à mon projet qui a react@17"
**Attendu :** `check_conflicts("react-dom", package.json)` → incompatibilité détectée sur react.

### 4.2 Pas de conflit
**Prompt :** "Ajoute lodash à mon projet"
**Attendu :** `check_conflicts("lodash", package.json)` → pas de peer dependencies.

### 4.3 Peer dependency manquante
**Prompt :** "Ajoute @testing-library/react à un projet sans react"
**Attendu :** `check_conflicts` → peer missing pour react et react-dom.

## 5. Cas limites

### 5.1 Package.json vide
**Prompt :** Fournir un package.json sans dependencies
**Attendu :** `check_npm_dependencies` → "No dependencies found".

### 5.2 JSON malformé
**Prompt :** Fournir un JSON invalide
**Attendu :** Erreur claire "Invalid JSON provided for package.json".

### 5.3 Erreur réseau
**Prompt :** Tester sans connexion internet
**Attendu :** Erreur réseau propagée proprement via isError: true.
