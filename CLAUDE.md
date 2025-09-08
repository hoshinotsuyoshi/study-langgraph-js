# CLAUDE.md - Project Specification for Claude Code

## Project Overview
Learning repository for LangGraph.js. Collection of packages to study official tutorials step by step.

## Directory Structure
```
packages/
├── 001-langgraph-mapreduce/        # MapReduce pattern (API key required)
├── 002-langgraph-command/          # Command pattern
├── 003-langgraph-persistence/      # Persistence
├── 004-langgraph-history/          # History management
├── 005-langgraph-conversation-summary/ # Conversation summary (API key required)
└── 006-langgraph-user-input/       # User input waiting
```

## Environment Setup

### Packages Requiring API Key
- 001-langgraph-mapreduce
- 005-langgraph-conversation-summary

These packages read `ANTHROPIC_API_KEY` from `.env` file.

### .env File Management
- Place `.env` file in **root directory**
- Each package references it via symlink
- Symlinks are automatically created during `pnpm install`

## Common Commands

### Run Packages
```bash
# Run each package
pnpm --filter langgraph-mapreduce dev
pnpm --filter langgraph-command dev
pnpm --filter langgraph-persistence dev
pnpm --filter langgraph-history dev
pnpm --filter langgraph-conversation-summary dev
pnpm --filter langgraph-user-input dev
```

### Format & Lint
```bash
pnpm fmt        # Format with Biome
pnpm fmt:check  # Format check only
pnpm lint       # Run linter
pnpm lint:fix   # Auto-fix lint issues
```

### Install Dependencies
```bash
pnpm install  # Install all packages dependencies (also creates .env symlinks)
```

## Conventions for Adding New Packages

### Naming Convention
- Format: `packages/XXX-langgraph-feature-name/`
- XXX is sequential number (007, 008...)

### Required Files
1. `package.json` - Must include `dev` script
2. `tsconfig.json` - TypeScript configuration
3. `src/main.ts` - Entry point

### When API Key is Needed
1. Add `dotenv` to dependencies
2. Setup dotenv at the beginning of `main.ts`:
```typescript
import * as path from "node:path"
import { fileURLToPath } from "node:url"
import * as dotenv from "dotenv"

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
dotenv.config({ path: path.resolve(__dirname, "../.env") })
```
3. Add to `PACKAGES_NEEDING_ENV` array in `scripts/setup-env-links.sh`

## Coding Standards

### TypeScript
- Enable strict mode
- Explicitly declare types
- Avoid using `any` type

### Imports
- Use `node:` prefix for Node.js built-in modules
- Use ES Modules (`type: "module"`)

### Comments
- Add Japanese comments for each step/node
- Include demo execution examples

### Error Handling
- Catch errors with try-catch
- Provide clear Japanese error messages

## Biome Configuration
- Indent: 2 spaces
- Quotes: Double quotes
- Semicolons: As needed
- Line width: 80 characters

## Important Notes

### pnpm workspace
This project uses pnpm workspace. Do not use `npm install` in individual package directories.

### Git
- Do not commit `.env` files (already in .gitignore)
- Package `.env` files are symlinks, do not commit them

## Troubleshooting

### API Key Errors
1. Check if `.env` file exists in root directory
2. Verify `ANTHROPIC_API_KEY` is correctly set
3. Run `pnpm install` to recreate symlinks

### Package Won't Run
1. Run `pnpm install`
2. Check for TypeScript build errors
3. Verify all dependencies are installed