import { useRef } from 'react';
import { t } from '../lib/i18n';
import { ingredientsProblem, tidyIngredients } from '../lib/text';
import { TextArea } from './Form';

type Props = { label: string; value: string; onValue: (value: string) => void; error?: string };

// What a dish is made of. Leaving the field writes it as a neat list, so mistakes show at once.
export function IngredientsField({ label, value, onValue, error }: Props) {
  const before = useRef(value);
  return (
    <TextArea
      label={label}
      placeholder={t('Eggs, tomato, onion')}
      hint={t('With commas between them, or one on each line.')}
      small
      maxLength={400}
      value={value}
      onValue={onValue}
      // The message goes away as soon as the text is right.
      error={error && ingredientsProblem(value)}
      onFocus={() => (before.current = value)}
      onBlur={() => {
        // What was not touched stays as it is.
        if (value !== before.current && !ingredientsProblem(value)) onValue(tidyIngredients(value));
      }}
    />
  );
}
