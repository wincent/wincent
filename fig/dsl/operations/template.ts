import Context from '../../Context.ts';
import {LAQUO, RAQUO} from '../../Unicode.ts';
import {default as toPath} from '../../path.ts';
import file from './file.ts';

import type {Mode} from '../../types/Mode.ts';
import type {OperationResult} from '../../types/OperationResult.ts';
import type {Variables} from '../../types/Variables.ts';

export default async function template({
  force,
  group,
  mode,
  notify,
  owner,
  path,
  src,
  sudo,
  variables,
}: {
  force?: boolean;
  group?: string;
  path: string;
  mode?: Mode;
  notify?: Array<string> | string;
  owner?: string;
  src: string;
  sudo?: boolean;
  variables?: Variables;
}): Promise<OperationResult> {
  const mergedVariables: Variables = {
    ...Context.currentVariables,
    ...variables,
  };
  const {figManaged} = mergedVariables;

  const contents = (await Context.compile(src)).fill({
    variables: {
      ...mergedVariables,
      figManaged: typeof figManaged === 'string'
        ? figManaged.replace(`${LAQUO}file${RAQUO}`, toPath(src).resolve)
        : '',
      figTemplatePath: toPath(src).resolve,
    },
  });

  return await file({
    contents,
    force,
    group,
    mode,
    notify,
    owner,
    path,
    state: 'file',
    sudo,
  });
}
