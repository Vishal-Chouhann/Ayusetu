#!/usr/bin/env bash
set -e

DIR="$( cd "$( dirname "${BASH_SOURCE[0]}" )" >/dev/null 2>&1 && pwd )"
cd "$DIR"

# Prepend local node binary if exists
if [ -d "$DIR/tools/node-v20.18.0-linux-x64/bin" ]; then
    export PATH="$DIR/tools/node-v20.18.0-linux-x64/bin:$PATH"
fi

echo "=========================================================="
echo " Starting MediVault — Unified Medical History Platform    "
echo "=========================================================="

# Check and run database seed if not already present
if [ ! -f "medivault.db" ]; then
    echo "[+] Initializing and seeding database..."
    PYTHONPATH=. ./venv/bin/python3 backend/seed_data.py
fi

# Ensure frontend is built if dist does not exist
if [ ! -d "frontend/dist" ]; then
    echo "[+] Building frontend bundle..."
    cd frontend && npm run build && cd ..
fi

echo ""
echo "🚀 MediVault application is live!"
echo "👉 Full-Stack Application: http://localhost:8000"
echo "👉 Interactive API Docs:  http://localhost:8000/api/v1/docs"
echo ""
echo "Demo Accounts Available:"
echo " - Patient:        ramesh.kumar@example.com       / Patient@123456"
echo " - Clinician:      dr.sharma@apollohyderabad.org   / Doctor@123456"
echo " - Hospital Admin: admin@apollohyderabad.org       / Apollo@123456"
echo " - Platform Admin: admin@medivault.gov            / Admin@123456"
echo ""

PYTHONPATH=. ./venv/bin/uvicorn backend.app.main:app --host 0.0.0.0 --port 8000
