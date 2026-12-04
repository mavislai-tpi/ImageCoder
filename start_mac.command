#!/bin/bash
cd "$(dirname "$0")"

# Check for Node.js
if ! command -v node &> /dev/null; then
    echo "❌ Error: Node.js is not installed."
    echo "Please download and install it from https://nodejs.org/"
    echo "Press any key to exit..."
    read -n 1
    exit 1
fi

echo "✅ Node.js found. Preparing application..."

# Install dependencies if node_modules is missing
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies (this may take a minute)..."
    npm install
else
    echo "📦 Dependencies already installed."
fi

echo "🚀 Starting ImageCoder..."
echo "Opening http://localhost:5173/launch in your browser..."

# Open browser in background
(sleep 3 && open "http://localhost:5173/launch") &

# Start the dev server
npm run dev
