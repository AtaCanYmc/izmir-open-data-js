#!/bin/bash

set -euo pipefail

script_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_root="$(cd -- "$script_dir/.." && pwd)"

echo "Proje derleniyor (npm run build)..."
npm --prefix "$repo_root" run build

echo -e "\n----------------------------------------\n"

echo "Örnek 1: Nöbetçi Eczaneler (izmir-cli get nobetcieczaneler)"
node "$repo_root/dist/cli/index.js" get nobetcieczaneler

echo -e "\n----------------------------------------\n"

echo "Örnek 2: Hastaneler (izmir-cli get cbs/hastaneler)"
node "$repo_root/dist/cli/index.js" get cbs/hastaneler

echo -e "\n----------------------------------------\n"

echo "CLI örnekleri tamamlandı."
