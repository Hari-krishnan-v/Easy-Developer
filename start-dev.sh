#!/bin/bash
# Easy Developer - Start All Services
# Usage: ./start-dev.sh [--stop] [--status] [--setup-voice] [--help]

set -e

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="$ROOT_DIR/.logs"
mkdir -p "$LOG_DIR"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Service definitions: name, directory, port, build command, start command
SERVICES=(
  "gateway|apps/gateway|4000|npx nest build|node dist/main.js"
  "ai-service|services/ai-service|4001|npx nest build|node dist/main.js"
  "docs-service|services/docs-service|4002|npx nest build|node dist/main.js"
  "repo-service|services/repo-service|4003|npx nest build|node dist/main.js"
  "security-service|services/security-service|4004|npx nest build|node dist/main.js"
  "report-service|services/report-service|4005|npx nest build|node dist/main.js"
  "personalization-service|services/personalization-service|4006|npx nest build|node dist/main.js"
  "voice-service|services/voice-service|4007|npx nest build|node dist/main.js"
  "training-service|services/training-service|4008|npx nest build|node dist/main.js"
  "web|apps/web|3000|npx next build|npx next dev --port 3000"
)

kill_port() {
  local port=$1
  local pids=$(lsof -ti:$port 2>/dev/null)
  if [ -n "$pids" ]; then
    echo "$pids" | xargs kill -9 2>/dev/null || true
    sleep 1
  fi
}

stop_all() {
  echo -e "${YELLOW}Stopping all services...${NC}"
  for entry in "${SERVICES[@]}"; do
    IFS='|' read -r name dir port build_cmd start_cmd <<< "$entry"
    kill_port $port
    echo -e "  ${RED}Stopped${NC} $name (port $port)"
  done
  # Stop desktop app (Electron)
  kill_port 5173
  pkill -f "electron-vite" 2>/dev/null || true
  pkill -f "Electron.app" 2>/dev/null || true
  echo -e "  ${RED}Stopped${NC} desktop (Electron)"
  echo -e "${GREEN}All services stopped.${NC}"
}

status_all() {
  echo -e "${BLUE}Service Status:${NC}"
  echo "─────────────────────────────────────────"
  for entry in "${SERVICES[@]}"; do
    IFS='|' read -r name dir port build_cmd start_cmd <<< "$entry"
    if lsof -ti:$port >/dev/null 2>&1; then
      echo -e "  ${GREEN}●${NC} $name\t\tport $port\t${GREEN}RUNNING${NC}"
    else
      echo -e "  ${RED}●${NC} $name\t\tport $port\t${RED}STOPPED${NC}"
    fi
  done
  # Desktop app status
  if lsof -ti:5173 >/dev/null 2>&1; then
    echo -e "  ${GREEN}●${NC} desktop\t\tElectron\t${GREEN}RUNNING${NC}"
  else
    echo -e "  ${RED}●${NC} desktop\t\tElectron\t${RED}STOPPED${NC}"
  fi
  echo "─────────────────────────────────────────"
}

start_all() {
  echo -e "${BLUE}╔═══════════════════════════════════════╗${NC}"
  echo -e "${BLUE}║     Easy Developer - Dev Startup       ║${NC}"
  echo -e "${BLUE}╚═══════════════════════════════════════╝${NC}"
  echo ""

  # 1. Check prerequisites
  echo -e "${YELLOW}[1/5] Checking prerequisites...${NC}"

  if ! command -v node &>/dev/null; then
    echo -e "${RED}Node.js not found. Please install Node.js 18+.${NC}"
    exit 1
  fi

  if command -v pnpm &>/dev/null; then
    PNPM="pnpm"
  elif npx pnpm --version &>/dev/null; then
    PNPM="npx pnpm"
    echo -e "  ${YELLOW}pnpm not global, using npx pnpm${NC}"
  else
    echo -e "${RED}pnpm not found. Install with: npm install -g pnpm${NC}"
    exit 1
  fi

  # Check PostgreSQL
  if ! pg_isready -q 2>/dev/null; then
    echo -e "${YELLOW}  PostgreSQL not detected. Attempting to start...${NC}"
    if command -v brew &>/dev/null; then
      brew services start postgresql@16 2>/dev/null || brew services start postgresql 2>/dev/null || true
      sleep 2
    fi
    if ! pg_isready -q 2>/dev/null; then
      echo -e "${RED}  PostgreSQL is not running. Please start it manually.${NC}"
      exit 1
    fi
  fi
  echo -e "  ${GREEN}PostgreSQL${NC} ✓"

  # Check Redis (optional — BullMQ needs it but won't block startup)
  if redis-cli ping &>/dev/null 2>&1; then
    echo -e "  ${GREEN}Redis${NC} ✓"
  else
    echo -e "  ${YELLOW}Redis not running (BullMQ queues won't work). Start with: brew services start redis${NC}"
  fi

  # Check Ollama
  if curl -s http://127.0.0.1:11434/api/tags &>/dev/null; then
    echo -e "  ${GREEN}Ollama${NC} ✓"
  elif command -v ollama &>/dev/null; then
    echo -e "  ${YELLOW}Ollama installed but not running. Starting...${NC}"
    OLLAMA_HOST=127.0.0.1 ollama serve &>/dev/null &
    sleep 2
    if curl -s http://127.0.0.1:11434/api/tags &>/dev/null; then
      echo -e "  ${GREEN}Ollama${NC} ✓ (started)"
    else
      echo -e "  ${YELLOW}Ollama may still be starting — LLM features may be delayed${NC}"
    fi
  else
    echo -e "  ${YELLOW}Ollama not installed (LLM features won't work). Run: ./start-dev.sh --setup-voice${NC}"
  fi

  # Check voice dependencies (non-blocking)
  WHISPER_BIN="${WHISPER_CPP_PATH:-}"
  if [ -z "$WHISPER_BIN" ]; then
    for p in /opt/homebrew/bin/whisper-cli /opt/homebrew/bin/whisper-cpp /usr/local/bin/whisper-cli /usr/local/bin/whisper-cpp "$HOME/.easy-developer/voice/whisper/whisper.cpp/main"; do
      [ -f "$p" ] && WHISPER_BIN="$p" && break
    done
  fi
  if [ -n "$WHISPER_BIN" ]; then
    echo -e "  ${GREEN}whisper.cpp${NC} ✓"
  else
    echo -e "  ${YELLOW}whisper.cpp not found (STT via browser fallback). Run: ./start-dev.sh --setup-voice${NC}"
  fi

  PIPER_BIN="${PIPER_PATH:-}"
  if [ -z "$PIPER_BIN" ]; then
    for p in /usr/local/bin/piper /opt/homebrew/bin/piper "$HOME/.easy-developer/voice/piper/piper/piper"; do
      [ -f "$p" ] && PIPER_BIN="$p" && break
    done
  fi
  if [ -n "$PIPER_BIN" ]; then
    echo -e "  ${GREEN}Piper TTS${NC} ✓"
  else
    echo -e "  ${YELLOW}Piper TTS not found (TTS via browser fallback). Run: ./start-dev.sh --setup-voice${NC}"
  fi

  echo ""

  # 2. Install dependencies
  echo -e "${YELLOW}[2/5] Installing dependencies...${NC}"
  cd "$ROOT_DIR"
  $PNPM install --frozen-lockfile 2>/dev/null || $PNPM install
  echo -e "  ${GREEN}Dependencies installed${NC} ✓"
  echo ""

  # 3. Generate Prisma client & push schema
  echo -e "${YELLOW}[3/5] Setting up database...${NC}"
  cd "$ROOT_DIR/packages/db"
  npx prisma migrate deploy
  npx prisma generate 2>/dev/null
  echo -e "  ${GREEN}Database ready${NC} ✓"
  echo ""

  # 4. Build backend services
  echo -e "${YELLOW}[4/5] Building services...${NC}"
  for entry in "${SERVICES[@]}"; do
    IFS='|' read -r name dir port build_cmd start_cmd <<< "$entry"
    if [ "$name" = "web" ]; then
      continue  # Web runs in dev mode, no pre-build needed
    fi
    echo -e "  Building ${BLUE}$name${NC}..."
    cd "$ROOT_DIR/$dir"
    # Clean stale tsbuildinfo and dist
    find . -name "*.tsbuildinfo" -maxdepth 1 -delete 2>/dev/null
    rm -rf dist
    eval "$build_cmd" 2>&1 | tail -2
  done
  echo -e "  ${GREEN}All services built${NC} ✓"
  echo ""

  # 5. Start services
  echo -e "${YELLOW}[5/5] Starting services...${NC}"
  for entry in "${SERVICES[@]}"; do
    IFS='|' read -r name dir port build_cmd start_cmd <<< "$entry"

    # Kill anything on the port first
    kill_port $port

    cd "$ROOT_DIR/$dir"
    eval "$start_cmd" > "$LOG_DIR/$name.log" 2>&1 &
    echo -e "  Starting ${BLUE}$name${NC} on port $port (PID: $!)"
  done

  # Wait for services to boot
  echo ""
  echo -e "${YELLOW}Waiting for services to start...${NC}"
  sleep 6

  echo ""
  status_all

  # 6. Start desktop app (Electron)
  if [ -d "$ROOT_DIR/apps/desktop" ]; then
    echo ""
    echo -e "${YELLOW}Starting desktop app (Electron)...${NC}"
    cd "$ROOT_DIR/apps/desktop"
    npx electron-vite dev > "$LOG_DIR/desktop.log" 2>&1 &
    echo -e "  Starting ${BLUE}desktop${NC} (Electron) (PID: $!)"
  fi

  echo ""
  echo -e "${GREEN}All services started!${NC}"
  echo ""
  echo -e "  Desktop App:           ${BLUE}Electron (JARVIS widget)${NC}"
  echo -e "  Frontend:              ${BLUE}http://localhost:3000${NC}"
  echo -e "  Gateway API:           ${BLUE}http://localhost:4000${NC}"
  echo -e "  AI Service:            ${BLUE}http://localhost:4001${NC}"
  echo -e "  Docs Service:          ${BLUE}http://localhost:4002${NC}"
  echo -e "  Repo Service:          ${BLUE}http://localhost:4003${NC}"
  echo -e "  Security Service:      ${BLUE}http://localhost:4004${NC}"
  echo -e "  Report Service:        ${BLUE}http://localhost:4005${NC}"
  echo -e "  Personalization:       ${BLUE}http://localhost:4006${NC}"
  echo -e "  Voice Service:         ${BLUE}http://localhost:4007${NC}"
  echo -e "  Training Service:      ${BLUE}http://localhost:4008${NC}"
  echo ""
  echo -e "  Logs:          ${BLUE}$LOG_DIR/${NC}"
  echo -e "  Stop all:      ${BLUE}./start-dev.sh --stop${NC}"
  echo -e "  Status:        ${BLUE}./start-dev.sh --status${NC}"
  echo -e "  Setup voice:   ${BLUE}./start-dev.sh --setup-voice${NC}"
  echo -e "  Desktop app:   ${BLUE}cd apps/desktop && pnpm dev${NC}"
  echo ""
  echo -e "  ${YELLOW}Tail logs:${NC} tail -f $LOG_DIR/*.log"
}

# Parse args
case "${1:-}" in
  --stop|-s)
    stop_all
    ;;
  --status|-st)
    status_all
    ;;
  --setup-voice)
    echo -e "${BLUE}Running voice setup...${NC}"
    bash "$ROOT_DIR/infrastructure/scripts/setup-voice.sh"
    ;;
  --help|-h)
    echo "Usage: ./start-dev.sh [OPTION]"
    echo ""
    echo "Options:"
    echo "  (none)          Start all services"
    echo "  --stop, -s      Stop all services"
    echo "  --status, -st   Show service status"
    echo "  --setup-voice   Install voice dependencies (whisper.cpp, Piper, Ollama, SoX)"
    echo "  --help, -h      Show this help"
    echo ""
    echo "Desktop app:  cd apps/desktop && pnpm dev"
    ;;
  *)
    start_all
    ;;
esac
