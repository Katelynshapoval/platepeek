import { Button } from '../components/Button';
import { BreakfastArt } from '../components/BreakfastArt';
import { Wave } from '../components/Decoration';
import { Page } from '../components/Page';
import { LANGUAGES, setLanguage } from '../lib/i18n';

// The very first question. It is asked in both languages, because none is chosen yet.
export function PickLanguage() {
  return (
    <Page title="PlatePeek" tone="cream" top="sage">
      <div className="relative min-h-60 flex-1 bg-sage">
        <BreakfastArt className="absolute inset-x-0 top-5 bottom-9 mx-auto h-[calc(100%-3.5rem)] w-full" />
        <Wave tone="cream" />
      </div>
      <div className="flex flex-col gap-2.5 px-5 pt-5 pb-safe">
        <h1 className="mb-2.5 script text-title text-green">
          Choose your language
          <span lang="es" className="block">
            Elige tu idioma
          </span>
        </h1>
        {LANGUAGES.map(([id, name]) => (
          <Button key={id} onClick={() => setLanguage(id)}>
            {name}
          </Button>
        ))}
      </div>
    </Page>
  );
}
