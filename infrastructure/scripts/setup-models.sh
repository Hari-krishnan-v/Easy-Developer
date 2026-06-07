#!/bin/bash
# Pull recommended Ollama models based on hardware tier

set -e

TIER=${1:-1}

echo "=== Easy Developer Model Setup (Tier $TIER) ==="
echo ""

# Check Ollama is running
if ! curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then
  echo "Error: Ollama is not running. Start it with: ollama serve"
  exit 1
fi

echo "Ollama is running. Pulling models..."
echo ""

pull_model() {
  local model=$1
  echo "Pulling $model..."
  ollama pull "$model"
  echo "Done: $model"
  echo ""
}

# Always pull embedding model
pull_model "nomic-embed-text"

case $TIER in
  1)
    pull_model "deepseek-coder-v2-lite-instruct"
    pull_model "phi3.5"
    ;;
  2)
    pull_model "deepseek-coder-v2:16b"
    pull_model "mistral-nemo"
    ;;
  3)
    pull_model "qwen2.5-coder:32b"
    pull_model "llama3.1:70b"
    ;;
  *)
    echo "Unknown tier: $TIER. Use 1, 2, or 3."
    exit 1
    ;;
esac

echo "=== All models installed successfully ==="
ollama list
