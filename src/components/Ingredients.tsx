import { ingredientList } from '../lib/text';

// The ingredients as a neat list in two columns.
export function Ingredients({ title, text }: { title: string; text: string }) {
  const items = ingredientList(text);
  if (!items.length) return null;
  return (
    <section className="mt-6">
      <h2 className="mb-2 font-extrabold">{title}</h2>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
        {items.map((item) => (
          <li
            key={item}
            // A long one gets the whole line.
            className={`flex min-w-0 gap-2.5 ${item.length > 24 ? 'col-span-2' : ''}`}
          >
            <span className="mt-2 size-2 shrink-0 rounded-full bg-coral" aria-hidden="true" />
            <span className="min-w-0 wrap-break-word">{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
