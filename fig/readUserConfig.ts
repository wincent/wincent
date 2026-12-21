import {join} from 'node:path';
import * as process from 'node:process';

import ErrorWithMetadata from './ErrorWithMetadata.ts';
import {promises as fs} from './fs.ts';
import path from './path.ts';

export type UserConfig = {
  overlays: Array<string>;
};

const ALLOWED_KEYS = new Set(['overlays']);

export function getUserConfigPath(): string {
  const configHome = process.env.XDG_CONFIG_HOME
    ? path(process.env.XDG_CONFIG_HOME).expand.resolve.toString()
    : path('~/.config').expand.resolve.toString();
  return join(configHome, 'fig', 'config.json');
}

export default async function readUserConfig(
  configPath: string = getUserConfigPath(),
): Promise<UserConfig> {
  let raw: string;
  try {
    raw = await fs.readFile(configPath, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return {overlays: []};
    }
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (error) {
    throw new ErrorWithMetadata(
      `Invalid JSON in ${path(configPath).simplify}`,
      {cause: error},
    );
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ErrorWithMetadata(
      `Expected JSON object in ${path(configPath).simplify}`,
    );
  }

  const excessKeys = Object.keys(parsed).filter(
    (key) => !ALLOWED_KEYS.has(key),
  );
  if (excessKeys.length) {
    throw new ErrorWithMetadata(
      `Unrecognized key(s) in ${path(configPath).simplify}: ${
        excessKeys.join(', ')
      }`,
    );
  }

  const record = parsed as Record<string, unknown>;
  const overlays: Array<string> = [];

  if (Object.hasOwn(record, 'overlays')) {
    if (!Array.isArray(record.overlays)) {
      throw new ErrorWithMetadata(
        `"overlays" in ${path(configPath).simplify} must be an array of paths`,
      );
    }

    for (const entry of record.overlays) {
      if (typeof entry !== 'string' || !entry.trim()) {
        throw new ErrorWithMetadata(
          `"overlays" entries in ${
            path(configPath).simplify
          } must be non-empty strings`,
        );
      }
      overlays.push(path(entry.trim()).expand.resolve.toString());
    }
  }

  return {overlays};
}
