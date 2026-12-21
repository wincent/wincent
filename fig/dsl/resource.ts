import {join, relative} from 'node:path';

import Context from '../Context.ts';
import {existsSync, readdirSync, statSync} from '../fs.ts';
import globToRegExp from '../globToRegExp.ts';
import path from '../path.ts';

import type {Dirent} from 'node:fs';

import type {Path} from '../path.ts';

// TODO: think about exporting these separately (from separate files)

/**
 * Given `components` returns an aspect-local path corresponding to the
 * currently active aspect; eg:
 *
 *      aspects/${aspect}/files/${name[0]}/${name[1]}...
 *
 * Searches active overlays from highest precedence to lowest, falling back to
 * the base root relative path when no overlay provides the resource.
 */
export function allFiles(...components: Array<string>): Array<Path> {
  return allResources('files', ...components);
}

export function allTemplates(...components: Array<string>): Array<Path> {
  return allResources('templates', ...components);
}

export function file(...components: Array<string>): Path {
  return resource('files', ...components);
}

export function files(glob: string): Array<Path> {
  return resources('files', glob);
}

export function support(...components: Array<string>): Path {
  return resource('support', ...components);
}

export function template(...components: Array<string>): Path {
  return resource('templates', ...components);
}

export function templates(glob: string): Array<Path> {
  return resources('templates', glob);
}

function allResources(
  subdirectory: string,
  ...components: Array<string>
): Array<Path> {
  const aspect = Context.currentAspect;
  const roots = Context.roots;
  const matches: Array<Path> = [];

  for (let i = 0; i < roots.length; i++) {
    const candidate = i === 0
      ? path('aspects', aspect, subdirectory, ...components)
      : path(roots[i], 'aspects', aspect, subdirectory, ...components);
    if (existsSync(candidate)) {
      matches.push(candidate);
    }
  }

  return matches;
}

function resource(subdirectory: string, ...components: Array<string>): Path {
  const aspect = Context.currentAspect;
  const roots = Context.roots;

  for (let i = roots.length - 1; i >= 1; i--) {
    const candidate = path(
      roots[i],
      'aspects',
      aspect,
      subdirectory,
      ...components,
    );
    if (existsSync(candidate)) {
      return candidate;
    }
  }

  return path('aspects', aspect, subdirectory, ...components);
}

/**
 * Very simple glob-based file search (only supports simple patterns like
 * "*.foo" and "thing/*.bar").
 *
 * Unions matches across all active roots; higher-precedence overlays shadow
 * lower-precedence roots for the same relative path.
 */
function resources(subdirectory: string, glob: string): Array<Path> {
  const aspect = Context.currentAspect;
  const roots = Context.roots;
  const patternComponents = path(glob).components.map((component) =>
    globToRegExp(component)
  );

  function traverse(current: string, components: Array<RegExp>): Array<Path> {
    return readdirSync(current, {withFileTypes: true})
      .filter(
        (entry) =>
          entry.isDirectory() || entry.isFile() || entry.isSymbolicLink(),
      )
      .filter(({name}) => components[0].test(name))
      .flatMap((entry: Dirent) => {
        const next = path(current).join(entry.name);

        if (entry.isSymbolicLink()) {
          const stat = statSync(next);

          if (stat.isDirectory()) {
            return traverse(next, components.slice(1));
          } else if (stat.isFile()) {
            return next;
          } else {
            return [];
          }
        } else if (entry.isDirectory() && components.length > 1) {
          return traverse(next, components.slice(1));
        } else if (components.length === 1) {
          return next;
        } else {
          return [];
        }
      });
  }

  const results = new Map<string, Path>();

  for (let i = 0; i < roots.length; i++) {
    const baseDir = i === 0
      ? join('aspects', aspect, subdirectory)
      : join(roots[i], 'aspects', aspect, subdirectory);

    if (!existsSync(baseDir)) {
      continue;
    }

    for (const matched of traverse(baseDir, patternComponents)) {
      const rel = relative(baseDir, matched.toString());
      results.set(rel, matched);
    }
  }

  return [...results.values()];
}
