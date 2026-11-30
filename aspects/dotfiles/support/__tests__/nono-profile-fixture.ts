import {readFileSync} from 'node:fs';

import {compile, fill} from '../../../../fig/template.ts';
import type {AtlassianMetadata} from '../atlassian-metadata.ts';
import type {ProxyConfig} from '../nono-proxy-config.ts';

export const fixtureMetadata = {
  site: 'example.atlassian.net',
  email: 'operator@example.com',
};
export const profileTemplate: string = readFileSync(
  new URL(
    '../../templates/.config/nono/profiles/pi.jsonc.erb',
    import.meta.url,
  ),
  'utf8',
);
export const sandboxProfileTemplate: string = readFileSync(
  new URL(
    '../../templates/.config/nono/profiles/pi-sandbox.jsonc.erb',
    import.meta.url,
  ),
  'utf8',
);

export function renderFixtureSandboxProfile(): string {
  return fill(compile(sandboxProfileTemplate), {
    variables: {
      figManaged: 'Managed by Fig (test fixture)',
    },
  });
}

export function renderFixtureProfile(
  metadata: AtlassianMetadata | null = fixtureMetadata,
  nonoProxyConfig: ProxyConfig = {credentials: {}, capture: {}},
): string {
  return fill(compile(profileTemplate), {
    variables: {
      figManaged: 'Managed by Fig (test fixture)',
      nonoProxyConfig,
      atlassianSite: metadata?.site ?? '',
      atlassianEmail: metadata?.email ?? '',
    },
  });
}
