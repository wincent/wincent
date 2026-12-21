import * as assert from 'node:assert';
import {AsyncLocalStorage} from 'node:async_hooks';
import * as process from 'node:process';

import Attributes from './Attributes.ts';
import Compiler from './Compiler.ts';
import ErrorWithMetadata from './ErrorWithMetadata.ts';
import HandlerRegistry from './HandlerRegistry.ts';
import TaskRegistry from './TaskRegistry.ts';
import VariableRegistry from './VariableRegistry.ts';
import root from './dsl/root.ts';
import getAspectFromCallers from './getAspectFromCallers.ts';
import getCallers from './getCallers.ts';
import merge from './merge.ts';
import prompt from './prompt.ts';
import run from './run.ts';
import * as status from './status.ts';
import {assertAspect} from './types/Project.ts';

import type {Template} from './Compiler.ts';
import type {Metadata} from './ErrorWithMetadata.ts';
import type {Options} from './getOptions.ts';
import type {OperationResult} from './types/OperationResult.ts';
import type {Aspect} from './types/Project.ts';
import type {Variables} from './types/Variables.ts';

type Counts = {
  changed: number;
  failed: number;
  ok: number;
  skipped: number;
};

type ExecutionScope = {
  aspect: Aspect;
  task?: string;
  variables: Variables;
};

/**
 * Try to keep nasty global state all together in one place.
 *
 * Global state helps keep our "aspect" DSL as lightweight/implicit as
 * possible.
 */
class Context {
  #attributes: Attributes;
  #compiler: Compiler;
  #counts: Counts;
  #currentAspect?: Aspect;
  #execution: AsyncLocalStorage<ExecutionScope>;
  #handlers: HandlerRegistry;
  #options?: Options;
  #roots: Array<string>;
  #sudoPassphrase?: Promise<string>;
  #tasks: TaskRegistry;
  #variables: VariableRegistry;

  constructor() {
    this.#attributes = new Attributes();
    this.#compiler = new Compiler();

    this.#counts = {
      changed: 0,
      failed: 0,
      ok: 0,
      skipped: 0,
    };

    this.#execution = new AsyncLocalStorage();
    this.#handlers = new HandlerRegistry();
    this.#roots = [root];
    this.#tasks = new TaskRegistry();
    this.#variables = new VariableRegistry();
  }

  compile(path: string): Promise<Template> {
    return this.#compiler.compile(path);
  }

  async informChanged(
    message: string,
    notify?: Array<string> | string,
  ): Promise<OperationResult> {
    this.#counts.changed++;

    if (notify !== undefined) {
      const aspect = this.currentAspect;
      assertAspect(aspect);

      for (const target of Array.isArray(notify) ? notify : [notify]) {
        this.#handlers.notify(aspect, `${aspect} | ${target}`);
      }
    }

    await status.changed(message);

    return 'changed';
  }

  /**
   * @overload
   */
  informFailed(error: ErrorWithMetadata): never;

  /**
   * @overload
   */
  informFailed(message: string, metadata?: Metadata): never;

  async informFailed(
    errorOrMessage: ErrorWithMetadata | string,
    metadata?: Metadata,
  ): Promise<never> {
    let error: ErrorWithMetadata;

    if (typeof errorOrMessage === 'string') {
      error = new ErrorWithMetadata(errorOrMessage, {metadata});
    } else {
      error = errorOrMessage;
    }

    this.#counts.failed++;

    await status.failed(error.message);

    throw error;
  }

  async informOk(message: string): Promise<OperationResult> {
    this.#counts.ok++;

    await status.ok(message);

    return 'ok';
  }

  async informSkipped(message: string): Promise<OperationResult> {
    this.#counts.skipped++;

    await status.skipped(message);

    return 'skipped';
  }

  /**
   * Run the callbacks registered with the aspect's `variables()` DSL calls
   * (base root first, then overlays in precedence order). Each callback and
   * `variable()` inside it see the accumulated variables from earlier layers,
   * and its returned overrides merge into the inputs for the next layer.
   */
  async deriveVariables(
    aspect: Aspect,
    variables: Variables,
  ): Promise<Variables> {
    let current = variables;
    for (const callback of this.#variables.getVariablesCallbacks(aspect)) {
      const derived = await this.#execution.run(
        {aspect, variables: current},
        () => callback(current),
      );
      current = merge(current, derived);
    }
    return current;
  }

  async execute(
    {
      aspect,
      task,
      variables,
    }: {
      aspect: Aspect;
      task: string;
      variables: Variables;
    },
    callback: () => Promise<void>,
  ): Promise<void> {
    this.#variables.registerFinalVariables(aspect, variables);
    // Scope follows this task's async work, including shared helpers and event
    // callbacks. Concurrent tasks get separate scopes; nested calls restore
    // the outer scope automatically, including when a callback throws.
    await this.#execution.run({aspect, task, variables}, async () => {
      // Centralize failure bookkeeping here so the `failed` count in the final
      // summary is accurate regardless of which operation produced the error.
      // Preserve operation-specific errors, wrapping other failures with the
      // task name and original cause.
      try {
        await callback();
      } catch (error) {
        if (error instanceof ErrorWithMetadata) {
          await this.informFailed(error);
        } else {
          await this.informFailed(
            new ErrorWithMetadata(`task \`${task}\` failed`, {cause: error}),
          );
        }
      }
    });
  }

  get attributes(): Attributes {
    return this.#attributes;
  }

  get counts(): Counts {
    return this.#counts;
  }

  get currentAspect(): Aspect {
    // Runtime identity comes from the execution scope. Stack inference is
    // still useful outside execution, such as during aspect registration.
    const aspect = this.#execution.getStore()?.aspect || this.#currentAspect ||
      getAspectFromCallers(getCallers(), this.#roots);
    assertAspect(aspect);
    return aspect;
  }

  /**
   * For use in tests only; see fig/__tests__/resource-test.ts
   */
  set currentAspect(aspect: Aspect | undefined) {
    this.#currentAspect = aspect;
  }

  get currentTask(): string {
    const task = this.#execution.getStore()?.task;
    assert.ok(task);
    return task;
  }

  get currentVariables(): Variables {
    return this.#execution.getStore()?.variables ??
      this.#variables.getGlobalVariables();
  }

  get handlers(): HandlerRegistry {
    return this.#handlers;
  }

  get options() {
    assert.ok(this.#options);
    return this.#options;
  }

  set options(options: Options) {
    this.#options = options;
  }

  get roots(): ReadonlyArray<string> {
    return this.#roots;
  }

  set roots(roots: Array<string>) {
    this.#roots = roots;
  }

  get sudoPassphrase(): Promise<string> {
    if (!this.#sudoPassphrase) {
      const askPass = process.env['SUDO_ASKPASS'];
      if (askPass) {
        this.#sudoPassphrase = run(askPass, []).then((result) => {
          if (result.status === 0) {
            return result.stdout;
          } else {
            throw new Error(
              `sudoPassphrase(): failed with status ${result.status}, error: ${result.error}`,
            );
          }
        });
      } else {
        this.#sudoPassphrase = prompt(`Password [will not be echoed]: `, {
          private: true,
        });
      }
    }

    return this.#sudoPassphrase;
  }

  // TODO: note that I might be going overboard here with private
  // variables for stuff that I really don't have to worry about getting
  // meddled with
  get tasks(): TaskRegistry {
    return this.#tasks;
  }

  get variables(): VariableRegistry {
    return this.#variables;
  }
}

const context: Context = new Context();

export default context;
