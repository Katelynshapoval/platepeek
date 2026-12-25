import { BreakfastArt } from '../components/BreakfastArt';
import { Flower, Wave } from '../components/Decoration';
import { Page } from '../components/Page';
import { LANGUAGES, setLanguage, type Language } from '../lib/i18n';

// Each card greets in its own language, so no question is needed.
const CARDS: Record<Language, { hello: string; look: string; flower: 'cream' | 'peach' }> = {
  en: { hello: 'Hello!', look: 'bg-leaf -rotate-2', flower: 'peach' },
  es: { hello: '¡Hola!', look: 'bg-peach rotate-2', flower: 'cream' },
};

// The very first screen, before a language is chosen.
export function PickLanguage() {
  return (
    <Page title="PlatePeek" tone="cream" top="sage">
      <div className="relative min-h-60 flex-1 bg-sage">
        <BreakfastArt className="absolute inset-x-0 top-5 bottom-9 mx-auto h-[calc(100%-3.5rem)] w-full" />
        <Wave tone="cream" />
        <Flower color="peach" className="absolute -bottom-0.5 left-6" />
      </div>
      <div className="px-5 pt-5 pb-safe text-center">
        <h1 className="script text-hero text-green">PlatePeek</h1>
        <div className="grid grid-cols-2 gap-4 pt-6 pb-8">
          {LANGUAGES.map(([id, name]) => {
            const { hello, look, flower } = CARDS[id];
            return (
              <button
                key={id}
                type="button"
                lang={id}
                aria-label={name}
                onClick={() => setLanguage(id)}
                className="press"
              >
                <span
                  className={`relative flex flex-col items-center gap-3 rounded-card px-2 pt-7 pb-5 ${look}`}
                >
                  <Flower color={flower} className="absolute -top-3 -right-1.5" />
                  <span className="script text-title">{hello}</span>
                  <span className="rounded-full bg-milk px-4 py-2 font-extrabold">{name}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Page>
  );
}
