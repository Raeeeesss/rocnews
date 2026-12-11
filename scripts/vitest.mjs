#!/usr/bin/env node
/**
 * Launches Vitest with a normalised working directory.
 *
 * On Windows, terminals (notably VS Code's) can start with a lowercase drive
 * letter (`c:\project`). Vitest normalises its root to `C:/project`, Node's ESM
 * loader treats the two spellings as different files, `vitest` gets loaded
 * twice, and every suite fails at `describe` with "Cannot read properties of
 * undefined (reading 'config')". Upper-casing the drive letter avoids that.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const cwd = process.platform === 'win32' ? process.cwd().replace(/^[a-z]:/, (d) => d.toUpperCase()) : process.cwd();
const bin = path.join(cwd, 'node_modules', 'vitest', 'vitest.mjs');
const result = spawnSync(process.execPath, [bin, ...process.argv.slice(2)], { cwd, stdio: 'inherit' });
process.exit(result.status ?? 1);
