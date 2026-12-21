import * as assert from 'node:assert';

import type {Aspect} from './types/Project.ts';
import type {Variables} from './types/Variables.ts';

export type VariablesCallback = (
  variables: Variables,
) => Variables | Promise<Variables>;

/**
 * Manages variables within the precedence system laid out in "fig/README.md";
 * the system consists of the following types, from lowest to highest
 * precedence:
 *
 * 1. Base variables (eg. "profile")
 * 2. Attributes
 * 3. Top-level defaults (from "fig.config.ts")
 * 4. Profile-level variables (also from "fig.config.ts")
 * 5. Platform-level variables (also from "fig.config.ts")
 * 6. Dynamic variables (computed in the top-level "variables.ts" file)
 * 7. Aspect-level static variables (from "aspect.json" or "aspect.ts")
 * 8. Aspect-level derived variables (via `variables()` DSL calls in "index.ts")
 *
 * Within that system, `VariableRegistry` manages three kinds of variables:
 *
 * - "Global" variables: These correspond to variables which apply everywhere
 *   and are not aspect-specific. That is, levels 1 through 6. To manage these,
 *   the class provides a once-only `registerGlobalVariables()` method that is
 *   called during start-up from "main.ts", before any tasks actually run.
 * - "Derived" variables: These are the optional aspect-specific variables
 *   defined at level 8. Aspects which use the `variables()` DSL register their
 *   callbacks using the `registerVariablesCallback()` method.
 *   `Context.deriveVariables()` calls the callback with levels 1 through 7,
 *   exposing that same input through `variable()`, then merges the result.
 * - "Final" variables: Are the composition of all levels 1 through 8.
 *   `Context.execute()` registers these before each task for explicit
 *   aspect-based lookups. It also establishes an async execution scope, which
 *   `Context.currentVariables` uses for implicit lookups in tasks and helpers.
 */
export default class VariableRegistry {
  #callbacks: Map<Aspect, VariablesCallback>;
  #globals?: Variables;
  #variables: Map<Aspect, Variables>;

  constructor() {
    this.#callbacks = new Map();
    this.#variables = new Map();
  }

  /**
   * Returns the final composition of variables from all sources for the given
   * aspect.
   */
  getFinalVariables(aspect: Aspect): Variables {
    const variables = this.#variables.get(aspect);
    assert.ok(variables);
    return variables;
  }

  /**
   * Returns "global" variables that are not specific to any individual aspect.
   */
  getGlobalVariables(): Variables {
    assert.ok(this.#globals);
    return this.#globals;
  }

  /**
   * Returns the optional `variables()` callback registered for this aspect, or
   * a no-op fallback if one was not provided.
   */
  getVariablesCallback(aspect: Aspect): VariablesCallback {
    return this.#callbacks.get(aspect) || (() => ({}));
  }

  /**
   * Registers the final composition of variables from all sources for the given
   * aspect.
   */
  registerFinalVariables(aspect: Aspect, variables: Variables): void {
    // No throw here because this will be called once per task execution.
    this.#variables.set(aspect, variables);
  }

  /**
   * Registers "global" variables that are not specific to any individual
   * aspect.
   */
  registerGlobalVariables(variables: Variables): void {
    if (this.#globals) {
      throw new Error('Global variables have already been registered');
    }
    this.#globals = variables;
  }

  /**
   * Registers the provided `variables()` callback for the given aspect, used to
   * derive additional or final values prior to task execution.
   */
  registerVariablesCallback(aspect: Aspect, callback: VariablesCallback): void {
    if (this.#callbacks.has(aspect)) {
      // We throw here because `variables()` is supposed to be called at most
      // once per aspect.
      throw new Error(
        `Dynamic variables have already been registered for aspect ${aspect}`,
      );
    }

    this.#callbacks.set(aspect, callback);
  }
}
