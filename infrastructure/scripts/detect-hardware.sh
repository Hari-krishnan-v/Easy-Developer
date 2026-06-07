#!/bin/bash
# Detect hardware capabilities and recommend model tier

set -e

echo "=== Easy Developer Hardware Detection ==="
echo ""

# OS Detection
OS=$(uname -s)
ARCH=$(uname -m)
echo "Platform: $OS ($ARCH)"

# RAM Detection
if [[ "$OS" == "Darwin" ]]; then
  TOTAL_RAM_BYTES=$(sysctl -n hw.memsize)
  TOTAL_RAM_GB=$((TOTAL_RAM_BYTES / 1073741824))
  CPU_CORES=$(sysctl -n hw.ncpu)

  # Check for Apple Silicon GPU
  if [[ "$ARCH" == "arm64" ]]; then
    # Unified memory acts as VRAM on Apple Silicon
    GPU_VRAM_GB=$TOTAL_RAM_GB
    GPU_NAME="Apple Silicon (Unified Memory)"
  else
    GPU_VRAM_GB=0
    GPU_NAME="None (Intel Mac)"
  fi
elif [[ "$OS" == "Linux" ]]; then
  TOTAL_RAM_KB=$(grep MemTotal /proc/meminfo | awk '{print $2}')
  TOTAL_RAM_GB=$((TOTAL_RAM_KB / 1048576))
  CPU_CORES=$(nproc)

  # Check for NVIDIA GPU
  if command -v nvidia-smi &> /dev/null; then
    GPU_VRAM_MB=$(nvidia-smi --query-gpu=memory.total --format=csv,noheader,nounits 2>/dev/null | head -1)
    GPU_VRAM_GB=$((GPU_VRAM_MB / 1024))
    GPU_NAME=$(nvidia-smi --query-gpu=name --format=csv,noheader 2>/dev/null | head -1)
  else
    GPU_VRAM_GB=0
    GPU_NAME="None"
  fi
else
  TOTAL_RAM_GB=16
  CPU_CORES=4
  GPU_VRAM_GB=0
  GPU_NAME="Unknown"
fi

echo "RAM: ${TOTAL_RAM_GB} GB"
echo "CPU Cores: ${CPU_CORES}"
echo "GPU: ${GPU_NAME}"
echo "GPU VRAM: ${GPU_VRAM_GB} GB"
echo ""

# Determine tier
if [[ $TOTAL_RAM_GB -ge 64 ]] && [[ $GPU_VRAM_GB -ge 24 ]]; then
  TIER=3
  TIER_NAME="Power"
elif [[ $TOTAL_RAM_GB -ge 32 ]] && [[ $GPU_VRAM_GB -ge 8 ]]; then
  TIER=2
  TIER_NAME="Recommended"
else
  TIER=1
  TIER_NAME="Minimum"
fi

echo "=== Recommended Tier: $TIER ($TIER_NAME) ==="
echo ""

# Model recommendations
case $TIER in
  1)
    echo "Code Model: deepseek-coder-v2-lite-instruct (~4 GB)"
    echo "General Model: phi3.5 (~2.4 GB)"
    echo "Embedding Model: nomic-embed-text (~270 MB)"
    echo ""
    echo "To install models:"
    echo "  ollama pull deepseek-coder-v2-lite-instruct"
    echo "  ollama pull phi3.5"
    echo "  ollama pull nomic-embed-text"
    ;;
  2)
    echo "Code Model: deepseek-coder-v2:16b (~12 GB)"
    echo "General Model: mistral-nemo (~8.5 GB)"
    echo "Embedding Model: nomic-embed-text (~270 MB)"
    echo ""
    echo "To install models:"
    echo "  ollama pull deepseek-coder-v2:16b"
    echo "  ollama pull mistral-nemo"
    echo "  ollama pull nomic-embed-text"
    ;;
  3)
    echo "Code Model: qwen2.5-coder:32b (~23 GB)"
    echo "General Model: llama3.1:70b (~40 GB)"
    echo "Embedding Model: nomic-embed-text (~270 MB)"
    echo ""
    echo "To install models:"
    echo "  ollama pull qwen2.5-coder:32b"
    echo "  ollama pull llama3.1:70b"
    echo "  ollama pull nomic-embed-text"
    ;;
esac

echo ""
echo "Total estimated model storage: ~$((TIER * 15)) GB"

# Output as JSON for programmatic use
cat << ENDJSON > /tmp/easy-developer-hardware.json
{
  "tier": $TIER,
  "tierName": "$TIER_NAME",
  "totalRamGb": $TOTAL_RAM_GB,
  "cpuCores": $CPU_CORES,
  "gpuVramGb": $GPU_VRAM_GB,
  "gpuName": "$GPU_NAME",
  "platform": "$OS",
  "arch": "$ARCH"
}
ENDJSON

echo ""
echo "Hardware info saved to /tmp/easy-developer-hardware.json"
