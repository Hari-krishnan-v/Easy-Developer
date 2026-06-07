#!/bin/bash
# Benchmark installed models with sample prompts

set -e

OLLAMA_URL=${OLLAMA_URL:-http://localhost:11434}

echo "=== Easy Developer Model Benchmark ==="
echo ""

benchmark_model() {
  local model=$1
  local prompt=$2
  local label=$3

  echo "--- $label: $model ---"

  START=$(date +%s%N)

  RESPONSE=$(curl -s "$OLLAMA_URL/api/generate" -d "{
    \"model\": \"$model\",
    \"prompt\": \"$prompt\",
    \"stream\": false,
    \"options\": {\"num_predict\": 256}
  }" 2>/dev/null)

  END=$(date +%s%N)
  ELAPSED=$(( (END - START) / 1000000 ))

  if echo "$RESPONSE" | python3 -c "import sys,json; json.load(sys.stdin)" 2>/dev/null; then
    TOKENS=$(echo "$RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('eval_count', 'N/A'))" 2>/dev/null)
    EVAL_MS=$(echo "$RESPONSE" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('eval_duration', 0) // 1000000)" 2>/dev/null)
    echo "  Time: ${ELAPSED}ms | Tokens: $TOKENS | Eval: ${EVAL_MS}ms"

    PREVIEW=$(echo "$RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin).get('response','')[:100])" 2>/dev/null)
    echo "  Preview: ${PREVIEW}..."
  else
    echo "  Error: Model not available or failed"
  fi
  echo ""
}

# Get list of available models
MODELS=$(curl -s "$OLLAMA_URL/api/tags" | python3 -c "import sys,json; [print(m['name']) for m in json.load(sys.stdin).get('models',[])]" 2>/dev/null)

if [ -z "$MODELS" ]; then
  echo "No models found. Pull models first with: ./setup-models.sh"
  exit 1
fi

echo "Available models: $MODELS"
echo ""

for MODEL in $MODELS; do
  # Code generation test
  benchmark_model "$MODEL" "Write a TypeScript function that checks if a string is a palindrome. Only output the code." "Code Gen"

  # General knowledge test
  benchmark_model "$MODEL" "Explain what a REST API is in 2 sentences." "General"
done

echo "=== Benchmark Complete ==="
