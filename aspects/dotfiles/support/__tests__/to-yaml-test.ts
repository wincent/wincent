import * as assert from 'node:assert';
import {describe, it} from 'node:test';

import {toYAML} from '../to-yaml.ts';

describe('toYAML()', () => {
  it('serializes nested maps with sorted keys', () => {
    const result = toYAML({
      models: {
        aliases: {
          sol: 'openai-codex/gpt-6.2-sol',
          deepseek:
            'openrouter-zdr-deepinfra/deepseek/deepseek-v4.1-flash-1017',
          neon:
            'datadog-google/publishers/router/models/google-aidevx-gemini-4-neon',
          grok: 'xai/grok-4.7',
        },
      },
    });

    assert.strictEqual(
      result,
      [
        'models:',
        '  aliases:',
        '    deepseek: openrouter-zdr-deepinfra/deepseek/deepseek-v4.1-flash-1017',
        '    grok: xai/grok-4.7',
        '    neon: datadog-google/publishers/router/models/google-aidevx-gemini-4-neon',
        '    sol: openai-codex/gpt-6.2-sol',
        '',
      ].join('\n'),
    );
  });

  it('quotes ambiguous or special strings and handles arrays/primitives', () => {
    const result = toYAML({
      bool: true,
      empty: '',
      items: ['plain', 'has: colon', 'true', '42'],
      nothing: null,
      num: 7,
      emptyObj: {},
      emptyArr: [],
    });

    assert.strictEqual(
      result,
      [
        'bool: true',
        'empty: ""',
        'emptyArr: []',
        'emptyObj: {}',
        'items:',
        '  - plain',
        '  - "has: colon"',
        '  - "true"',
        '  - "42"',
        'nothing: null',
        'num: 7',
        '',
      ].join('\n'),
    );
  });
});
