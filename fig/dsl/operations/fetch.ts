import * as crypto from 'node:crypto';
import * as http from 'node:http';
import * as https from 'node:https';
import {join} from 'node:path';

import ErrorWithMetadata from '../../ErrorWithMetadata.ts';
import {log} from '../../console.ts';
import {createWriteStream, promises} from '../../fs.ts';
import tempdir from '../../fs/tempdir.ts';
import file from './file.ts';

import type {Mode} from '../../types/Mode.ts';
import type {OperationResult} from '../../types/OperationResult.ts';

const DIGEST_PREFIX = 'sha256:';

const REDIRECT_STATUS_CODES = new Set([301, 302, 303, 307, 308]);

export default async function fetch({
  dest,
  checksum,
  encoding,
  group,
  mode,
  notify,
  owner,
  timeout,
  url,
  sudo,
}: {
  dest: string;
  checksum?: string;
  encoding?: BufferEncoding | null;
  group?: string;
  mode?: Mode;
  notify?: Array<string> | string;
  owner?: string;
  sudo?: boolean;
  /** Socket-inactivity timeout in ms; also covers initial connection. */
  timeout?: number;
  url: string;
}): Promise<OperationResult> {
  await log.debug(`Download \`${url}\` to \`${dest}\``);

  if (checksum && !checksum.startsWith(DIGEST_PREFIX)) {
    throw new Error(`digests must start with "${DIGEST_PREFIX}" prefix`);
  }
  const sha256 = checksum?.slice(DIGEST_PREFIX.length);

  let get: typeof https.get | typeof http.get;

  if (url.startsWith('https:')) {
    get = https.get;
  } else if (url.startsWith('http:')) {
    get = http.get;
  } else {
    throw new Error(`Invalid URL: ${url}`);
  }

  const dir = await tempdir('fetch');
  const download = join(dir, 'download');

  const stream = createWriteStream(download, 'utf8');

  const requestedURLs: Array<string> = [];

  function go(url: string): Promise<OperationResult> {
    requestedURLs.push(url);
    return new Promise((resolve, reject) => {
      const request = get(url, {timeout}, (response) => {
        const status = response.statusCode;

        if (status !== undefined && REDIRECT_STATUS_CODES.has(status)) {
          response.resume();
          if (requestedURLs.length > 10) {
            reject(
              new Error(
                `fetch(): Too many redirects: ${requestedURLs.join(' → ')}`,
              ),
            );
          } else {
            const location = response.headers.location;
            if (location) {
              go(location).then(resolve, reject);
            } else {
              reject(new Error('fetch(): Cannot redirect without Location'));
            }
          }
        } else if (status === undefined || status < 200 || status > 299) {
          response.resume();
          reject(new Error(`fetch(): Unexpected status code ${status}`));
        } else {
          response.pipe(stream);

          stream.on('finish', async () => {
            stream.close();

            try {
              const contents = await promises.readFile(
                download,
                encoding === undefined ? 'utf8' : null,
              );

              if (sha256) {
                const hash = crypto.createHash('sha256');
                hash.update(contents);
                const digest = hash.digest('hex');
                if (digest !== sha256) {
                  reject(`digest ${digest} does not match expected ${sha256}`);
                }
              }

              const result = await file({
                contents,
                encoding,
                group,
                mode,
                notify,
                owner,
                path: dest,
                state: 'file',
                sudo,
              });

              resolve(result);
            } catch (error) {
              reject(error);
            }
          });
        }
      });

      request.on('error', (error) => {
        reject(error);
      });

      if (timeout !== undefined) {
        request.on('timeout', () => {
          request.destroy(
            new Error(`fetch(): Timed out after ${timeout}ms of inactivity`),
          );
        });
      }
    });
  }

  // Wrap any rejection in an `ErrorWithMetadata` so the surrounding task's
  // failure surfaces with a friendly headline (`fetch \`<url>\` failed`)
  // and the underlying error — typically a Node `AggregateError` from
  // happy-eyeballs DNS/connect retries — preserved as `cause`.
  try {
    return await go(url);
  } catch (error) {
    if (error instanceof ErrorWithMetadata) {
      throw error;
    }
    throw new ErrorWithMetadata(`fetch \`${url}\` failed`, {
      cause: error,
    });
  }
}
