#!/bin/bash
# Easy Developer - Voice Dependencies Setup (macOS)
# Installs whisper.cpp, Piper TTS, Ollama, and SoX for local voice pipeline

set -e

# Colors (matching detect-hardware.sh / setup-models.sh style)
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m'

VOICE_DIR="$HOME/.easy-developer/voice"
MODELS_DIR="$VOICE_DIR/models"
PIPER_DIR="$VOICE_DIR/piper"
WHISPER_DIR="$VOICE_DIR/whisper"
CONFIG_FILE="$VOICE_DIR/config.json"

# Track status for summary
STATUS_OLLAMA="not installed"
STATUS_WHISPER="not installed"
STATUS_PIPER="not installed"
STATUS_SOX="not installed"

echo -e "${BLUE}╔═══════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║   Easy Developer - Voice Setup (macOS)     ║${NC}"
echo -e "${BLUE}╚═══════════════════════════════════════════╝${NC}"
echo ""

# Check platform
if [[ "$(uname -s)" != "Darwin" ]]; then
  echo -e "${RED}This script currently supports macOS only.${NC}"
  echo "For Linux, install dependencies manually:"
  echo "  - Ollama: https://ollama.ai"
  echo "  - whisper.cpp: https://github.com/ggerganov/whisper.cpp"
  echo "  - Piper: https://github.com/rhasspy/piper"
  echo "  - SoX: apt install sox"
  exit 1
fi

# Check Homebrew
if ! command -v brew &>/dev/null; then
  echo -e "${RED}Homebrew not found. Install from: https://brew.sh${NC}"
  exit 1
fi
echo -e "${GREEN}Homebrew${NC} ✓"
echo ""

# Create directories
echo -e "${YELLOW}[1/5] Creating voice directories...${NC}"
mkdir -p "$MODELS_DIR" "$PIPER_DIR" "$WHISPER_DIR"
echo -e "  ${GREEN}Created${NC} $VOICE_DIR"
echo -e "  ${GREEN}Created${NC} $MODELS_DIR"
echo -e "  ${GREEN}Created${NC} $PIPER_DIR"
echo -e "  ${GREEN}Created${NC} $WHISPER_DIR"
echo ""

# ─────────────────────────────────────────────
# 2. Ollama
# ─────────────────────────────────────────────
echo -e "${YELLOW}[2/5] Installing Ollama...${NC}"
if command -v ollama &>/dev/null; then
  OLLAMA_VERSION=$(ollama --version 2>/dev/null || echo "unknown")
  echo -e "  ${GREEN}Ollama already installed${NC} ($OLLAMA_VERSION)"
else
  echo -e "  Installing via Homebrew..."
  brew install ollama
  echo -e "  ${GREEN}Ollama installed${NC}"
fi

# Configure OLLAMA_HOST for localhost-only binding
export OLLAMA_HOST=127.0.0.1
echo -e "  ${CYAN}OLLAMA_HOST=127.0.0.1${NC} (localhost-only binding)"

# Start Ollama if not running
if ! curl -s http://127.0.0.1:11434/api/tags &>/dev/null; then
  echo -e "  Starting Ollama server..."
  OLLAMA_HOST=127.0.0.1 ollama serve &>/dev/null &
  OLLAMA_PID=$!
  sleep 3
  if curl -s http://127.0.0.1:11434/api/tags &>/dev/null; then
    echo -e "  ${GREEN}Ollama server started${NC} (PID: $OLLAMA_PID)"
  else
    echo -e "  ${YELLOW}Ollama server may still be starting...${NC}"
  fi
else
  echo -e "  ${GREEN}Ollama server already running${NC}"
fi

# Pull voice model
echo -e "  Pulling qwen2.5-coder:1.5b model (for voice assistant)..."
ollama pull qwen2.5-coder:1.5b 2>&1 | tail -1
echo -e "  ${GREEN}Model qwen2.5-coder:1.5b ready${NC}"
STATUS_OLLAMA="installed"
OLLAMA_PATH=$(which ollama)
echo ""

# ─────────────────────────────────────────────
# 3. whisper.cpp
# ─────────────────────────────────────────────
echo -e "${YELLOW}[3/5] Installing whisper.cpp...${NC}"
WHISPER_BIN=""

if command -v whisper-cpp &>/dev/null; then
  WHISPER_BIN=$(which whisper-cpp)
  echo -e "  ${GREEN}whisper-cpp already installed${NC} at $WHISPER_BIN"
elif command -v whisper &>/dev/null; then
  WHISPER_BIN=$(which whisper)
  echo -e "  ${GREEN}whisper already installed${NC} at $WHISPER_BIN"
else
  echo -e "  Installing via Homebrew..."
  if brew install whisper-cpp 2>/dev/null; then
    WHISPER_BIN=$(which whisper-cpp 2>/dev/null || which whisper 2>/dev/null || echo "")
    echo -e "  ${GREEN}whisper-cpp installed${NC}"
  else
    echo -e "  ${YELLOW}Homebrew install failed, building from source...${NC}"
    WHISPER_SRC="$WHISPER_DIR/whisper.cpp"
    if [ ! -d "$WHISPER_SRC" ]; then
      git clone --depth 1 https://github.com/ggerganov/whisper.cpp.git "$WHISPER_SRC"
    fi
    cd "$WHISPER_SRC"
    make -j$(sysctl -n hw.ncpu) 2>&1 | tail -3
    WHISPER_BIN="$WHISPER_SRC/main"
    cd - >/dev/null
    echo -e "  ${GREEN}whisper.cpp built from source${NC}"
  fi
fi

# Download base.en model
WHISPER_MODEL_FILE="$MODELS_DIR/ggml-base.en.bin"
if [ -f "$WHISPER_MODEL_FILE" ]; then
  echo -e "  ${GREEN}Model ggml-base.en.bin already exists${NC}"
else
  echo -e "  Downloading ggml-base.en.bin model..."
  WHISPER_MODEL_URL="https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin"
  curl -L --progress-bar -o "$WHISPER_MODEL_FILE" "$WHISPER_MODEL_URL"
  if [ -f "$WHISPER_MODEL_FILE" ]; then
    MODEL_SIZE=$(du -h "$WHISPER_MODEL_FILE" | cut -f1)
    echo -e "  ${GREEN}Model downloaded${NC} ($MODEL_SIZE)"
  else
    echo -e "  ${RED}Model download failed${NC}"
  fi
fi

if [ -n "$WHISPER_BIN" ] && [ -f "$WHISPER_MODEL_FILE" ]; then
  STATUS_WHISPER="installed"
fi
echo ""

# ─────────────────────────────────────────────
# 4. Piper TTS
# ─────────────────────────────────────────────
echo -e "${YELLOW}[4/5] Installing Piper TTS...${NC}"
PIPER_BIN=""

if command -v piper &>/dev/null; then
  PIPER_BIN=$(which piper)
  echo -e "  ${GREEN}Piper already installed${NC} at $PIPER_BIN"
else
  echo -e "  Downloading Piper binary from GitHub releases..."
  ARCH=$(uname -m)
  if [ "$ARCH" = "arm64" ]; then
    PIPER_RELEASE="piper_macOS_aarch64.tar.gz"
  else
    PIPER_RELEASE="piper_macOS_x64.tar.gz"
  fi
  PIPER_RELEASE_URL="https://github.com/rhasspy/piper/releases/latest/download/$PIPER_RELEASE"
  PIPER_TAR="$PIPER_DIR/$PIPER_RELEASE"

  curl -L --progress-bar -o "$PIPER_TAR" "$PIPER_RELEASE_URL"

  if [ -f "$PIPER_TAR" ]; then
    tar -xzf "$PIPER_TAR" -C "$PIPER_DIR" 2>/dev/null || true
    # Piper extracts into a piper/ subdirectory
    if [ -f "$PIPER_DIR/piper/piper" ]; then
      chmod +x "$PIPER_DIR/piper/piper"
      PIPER_BIN="$PIPER_DIR/piper/piper"
    elif [ -f "$PIPER_DIR/piper" ]; then
      chmod +x "$PIPER_DIR/piper"
      PIPER_BIN="$PIPER_DIR/piper"
    fi
    rm -f "$PIPER_TAR"
    echo -e "  ${GREEN}Piper binary installed${NC}"
  else
    echo -e "  ${RED}Piper download failed${NC}"
  fi
fi

# Download en_US-lessac-medium voice model
PIPER_VOICE_FILE="$MODELS_DIR/en_US-lessac-medium.onnx"
PIPER_VOICE_JSON="$MODELS_DIR/en_US-lessac-medium.onnx.json"
if [ -f "$PIPER_VOICE_FILE" ]; then
  echo -e "  ${GREEN}Voice model en_US-lessac-medium already exists${NC}"
else
  echo -e "  Downloading en_US-lessac-medium voice model..."
  PIPER_VOICE_URL="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx"
  PIPER_VOICE_JSON_URL="https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/en/en_US/lessac/medium/en_US-lessac-medium.onnx.json"
  curl -L --progress-bar -o "$PIPER_VOICE_FILE" "$PIPER_VOICE_URL"
  curl -L --progress-bar -o "$PIPER_VOICE_JSON" "$PIPER_VOICE_JSON_URL"
  if [ -f "$PIPER_VOICE_FILE" ]; then
    VOICE_SIZE=$(du -h "$PIPER_VOICE_FILE" | cut -f1)
    echo -e "  ${GREEN}Voice model downloaded${NC} ($VOICE_SIZE)"
  else
    echo -e "  ${RED}Voice model download failed${NC}"
  fi
fi

if [ -n "$PIPER_BIN" ] && [ -f "$PIPER_VOICE_FILE" ]; then
  STATUS_PIPER="installed"
fi
echo ""

# ─────────────────────────────────────────────
# 5. SoX
# ─────────────────────────────────────────────
echo -e "${YELLOW}[5/5] Installing SoX...${NC}"
SOX_BIN=""
if command -v sox &>/dev/null; then
  SOX_VERSION=$(sox --version 2>&1 | head -1)
  SOX_BIN=$(which sox)
  echo -e "  ${GREEN}SoX already installed${NC} ($SOX_VERSION)"
  STATUS_SOX="installed"
else
  echo -e "  Installing via Homebrew..."
  brew install sox
  SOX_BIN=$(which sox)
  echo -e "  ${GREEN}SoX installed${NC}"
  STATUS_SOX="installed"
fi
echo ""

# ─────────────────────────────────────────────
# Verify installations
# ─────────────────────────────────────────────
echo -e "${BLUE}=== Verification ===${NC}"
echo ""

# Ollama
if command -v ollama &>/dev/null; then
  echo -e "  ${GREEN}✓${NC} Ollama: $(ollama --version 2>/dev/null || echo 'installed')"
else
  echo -e "  ${RED}✗${NC} Ollama: not found"
fi

# whisper.cpp
if [ -n "$WHISPER_BIN" ] && [ -f "$WHISPER_BIN" ]; then
  echo -e "  ${GREEN}✓${NC} whisper.cpp: $WHISPER_BIN"
else
  echo -e "  ${RED}✗${NC} whisper.cpp: not found"
fi

# whisper model
if [ -f "$WHISPER_MODEL_FILE" ]; then
  echo -e "  ${GREEN}✓${NC} Whisper model: $WHISPER_MODEL_FILE"
else
  echo -e "  ${RED}✗${NC} Whisper model: not found"
fi

# Piper
if [ -n "$PIPER_BIN" ] && [ -f "$PIPER_BIN" ]; then
  echo -e "  ${GREEN}✓${NC} Piper TTS: $PIPER_BIN"
else
  echo -e "  ${RED}✗${NC} Piper TTS: not found"
fi

# Piper voice
if [ -f "$PIPER_VOICE_FILE" ]; then
  echo -e "  ${GREEN}✓${NC} Piper voice: $PIPER_VOICE_FILE"
else
  echo -e "  ${RED}✗${NC} Piper voice: not found"
fi

# SoX
if command -v sox &>/dev/null; then
  echo -e "  ${GREEN}✓${NC} SoX: $(which sox)"
else
  echo -e "  ${RED}✗${NC} SoX: not found"
fi

echo ""

# ─────────────────────────────────────────────
# Generate config.json
# ─────────────────────────────────────────────
echo -e "${YELLOW}Generating config...${NC}"
cat > "$CONFIG_FILE" << ENDJSON
{
  "whisper": {
    "binaryPath": "${WHISPER_BIN:-}",
    "modelPath": "${WHISPER_MODEL_FILE}",
    "status": "${STATUS_WHISPER}"
  },
  "piper": {
    "binaryPath": "${PIPER_BIN:-}",
    "voicePath": "${PIPER_VOICE_FILE}",
    "voiceJsonPath": "${PIPER_VOICE_JSON}",
    "status": "${STATUS_PIPER}"
  },
  "ollama": {
    "binaryPath": "${OLLAMA_PATH:-}",
    "host": "127.0.0.1",
    "baseUrl": "http://127.0.0.1:11434",
    "status": "${STATUS_OLLAMA}"
  },
  "sox": {
    "binaryPath": "${SOX_BIN:-}",
    "status": "${STATUS_SOX}"
  }
}
ENDJSON
echo -e "  ${GREEN}Config saved${NC} to $CONFIG_FILE"
echo ""

# ─────────────────────────────────────────────
# Summary
# ─────────────────────────────────────────────
echo -e "${BLUE}╔═══════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║            Setup Summary                   ║${NC}"
echo -e "${BLUE}╚═══════════════════════════════════════════╝${NC}"
echo ""
echo -e "  Ollama:      ${STATUS_OLLAMA == "installed" && echo "${GREEN}✓ installed${NC}" || echo "${RED}✗ not installed${NC}"}"
echo -e "  whisper.cpp: ${STATUS_WHISPER == "installed" && echo "${GREEN}✓ installed${NC}" || echo "${RED}✗ not installed${NC}"}"
echo -e "  Piper TTS:   ${STATUS_PIPER == "installed" && echo "${GREEN}✓ installed${NC}" || echo "${RED}✗ not installed${NC}"}"
echo -e "  SoX:         ${STATUS_SOX == "installed" && echo "${GREEN}✓ installed${NC}" || echo "${RED}✗ not installed${NC}"}"
echo ""
echo -e "  Add these to your ${CYAN}.env${NC} file:"
echo ""
echo -e "    OLLAMA_HOST=127.0.0.1"
[ -n "$WHISPER_BIN" ] && echo -e "    WHISPER_CPP_PATH=$WHISPER_BIN"
[ -f "$WHISPER_MODEL_FILE" ] && echo -e "    WHISPER_MODEL_PATH=$WHISPER_MODEL_FILE"
[ -n "$PIPER_BIN" ] && echo -e "    PIPER_PATH=$PIPER_BIN"
[ -f "$PIPER_VOICE_FILE" ] && echo -e "    PIPER_VOICE_PATH=$PIPER_VOICE_FILE"
echo ""
echo -e "  ${GREEN}Voice setup complete!${NC}"
