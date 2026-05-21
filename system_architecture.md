## Formula Front Pro League (FFPL) System Architecture

### 1. Overall System Components
- **Backend**: Go-based HTTP server
- **Frontend**: React/Vite desktop client
- **Parser**: Standalone Go package for save-file parsing
- **Standalone Server**: CGo-free automation server

### 2. Subsystem Breakdown

#### Backend (main.go)
- Routing and application logic
- Match execution engine (`match_runner.go`)
- Rating system implementation
- API endpoints for parsing, match queuing, and commissioner tools

#### Frontend (ffpl-hq/)
- React page components (`src/pages/*`)
- UI for:
  - Leaderboard
  - Hangar (AC management)
  - Profile page
  - Commissioner tools

#### Parser (parser/)
- Save file parsing logic
- ZSTD decompression
- Shift-JIS decoding
- Tamper detection

#### Standalone Server (ffpl-server/)
- CGo-free implementation
- Embedded schema handling
- Cross-platform deployment

### 3. Key Technical Requirements
1. Memory injection for AC loadouts
2. Battle detection via Win32 RAM monitoring
3. Replay capture and PocketBase integration
4. Wails shims for unified codebase
5. PPSSPP match execution support

### 4. Architecture Principles
- Modularity: Clear separation between frontend, backend, and parser
- Cross-platform compatibility: Standalone server for non-Windows deployment
- Performance: Efficient parsing and match execution
- Security: Cryptographic verification of AC units
