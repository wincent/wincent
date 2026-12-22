import type {JSONValue} from '@wincent/fig';

const YAML_RESERVED = /^(?:true|false|yes|no|on|off|null|~)$/i;
const YAML_NUMBER = /^[+-]?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/;

function formatScalar(value: boolean | null | number | string): string {
  if (value === null) {
    return 'null';
  }
  if (typeof value === 'boolean' || typeof value === 'number') {
    return String(value);
  }
  if (
    value === '' ||
    value.trim() !== value ||
    YAML_RESERVED.test(value) ||
    YAML_NUMBER.test(value) ||
    /[\n\r\t"'`#[\]{},&*?|>!%@\\]/.test(value) ||
    value.includes(': ') ||
    value.endsWith(':') ||
    value.startsWith('-')
  ) {
    return JSON.stringify(value);
  }
  return value;
}

function formatKey(key: string): string {
  return formatScalar(key);
}

function serialize(value: JSONValue, indent: number): string {
  const pad = ' '.repeat(indent);

  if (
    value === null ||
    typeof value === 'boolean' ||
    typeof value === 'number' ||
    typeof value === 'string'
  ) {
    return formatScalar(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return '[]';
    }
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          const nested = serialize(item, indent + 2);
          if (nested === '{}' || nested === '[]') {
            return `${pad}- ${nested}`;
          }
          return `${pad}-\n${nested}`;
        }
        return `${pad}- ${formatScalar(item)}`;
      })
      .join('\n');
  }

  const keys = Object.keys(value).sort();
  if (keys.length === 0) {
    return '{}';
  }

  return keys
    .map((key) => {
      const entry = value[key];
      const formattedKey = formatKey(key);
      if (entry !== null && typeof entry === 'object') {
        const nested = serialize(entry, indent + 2);
        if (nested === '{}' || nested === '[]') {
          return `${pad}${formattedKey}: ${nested}`;
        }
        return `${pad}${formattedKey}:\n${nested}`;
      }
      return `${pad}${formattedKey}: ${formatScalar(entry)}`;
    })
    .join('\n');
}

/**
 * Serialize a JSON value to YAML with sorted object keys and a trailing
 * newline.
 */
export function toYAML(value: JSONValue): string {
  return `${serialize(value, 0)}\n`;
}
