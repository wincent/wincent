import UnsupportedValueError from '../UnsupportedValueError.ts';

export type Condition<K extends string> = K | {not: Condition<K>};

export type ConditionList<K extends string> = Array<
  Array<Condition<K>> | Condition<K>
>;

export type Conditions<K extends string> = {
  is: (...conditions: ConditionList<K>) => boolean;
  not: (condition: Condition<K>) => Condition<K>;
  when: (...conditions: ConditionList<K>) => () => true | string;
};

/**
 * Create typed `is()`, `when()`, and `not()` helpers backed by a map of
 * predicate functions.
 *
 * Top-level conditions use AND semantics; nested arrays use OR semantics.
 * `not()` inverts a condition.
 */
export default function createConditions<K extends string>(
  predicates: Record<K, () => boolean>,
): Conditions<K> {
  function checkCondition(condition: Condition<K>): boolean {
    if (typeof condition === 'string') {
      if (Object.hasOwn(predicates, condition)) {
        return predicates[condition]();
      }
      throw new UnsupportedValueError(condition as never);
    } else {
      return !checkCondition(condition.not);
    }
  }

  function toString(condition: Condition<K>): string {
    if (typeof condition === 'string') {
      return condition;
    } else {
      return `NOT ${toString(condition.not)}`;
    }
  }

  function when(...conditions: ConditionList<K>): () => true | string {
    return () => {
      if (
        conditions.every((condition) =>
          Array.isArray(condition)
            ? condition.some(checkCondition)
            : checkCondition(condition)
        )
      ) {
        return true;
      }

      const description = conditions
        .map((condition) => {
          return `(${
            Array.isArray(condition)
              ? condition.map(toString).join(' OR ')
              : toString(condition)
          })`;
        })
        .join(' AND ');

      return `unsatisfied condition: ${description}`;
    };
  }

  function is(...conditions: ConditionList<K>): boolean {
    return when(...conditions)() === true;
  }

  function not(condition: Condition<K>): Condition<K> {
    if (typeof condition === 'string') {
      return {not: condition};
    } else {
      return condition.not;
    }
  }

  return {is, not, when};
}
