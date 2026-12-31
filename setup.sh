#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Check required tools
command -v java >/dev/null 2>&1 || { echo "Java 21+ is required."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Node.js 20+ is required."; exit 1; }
command -v npm  >/dev/null 2>&1 || { echo "npm is required."; exit 1; }

MVN_BIN="$(command -v mvn || echo "$HOME/bin/mvn")"
if [ ! -x "$MVN_BIN" ]; then
  echo "Maven 3.9+ is required (e.g. brew install maven)."
  exit 1
fi

# Install frontend packages
echo "Installing frontend dependencies..."
(cd "$ROOT_DIR/frontend" && npm install)

# Build backend and fetch Maven dependencies
echo "Building Java backend..."
(cd "$ROOT_DIR/backend-java" && "$MVN_BIN" clean package -DskipTests)

# Install optional Python helper/test packages
if command -v pip3 >/dev/null 2>&1; then
  echo "Installing Python packages from requirements.txt..."
  pip3 install -r "$ROOT_DIR/requirements.txt" || echo "Skipped pip install (use a venv if needed)."
fi

echo ""
echo "Setup finished."
echo "Backend:  cd backend-java && SQLITE_DB_PATH=\"../sqlite3.db\" java -jar target/pawhub-backend-1.0.0-SNAPSHOT.jar"
echo "Frontend: cd frontend && npm run dev"
