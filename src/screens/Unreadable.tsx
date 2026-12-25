import { Button, FileButton, CoverBackButton } from '../components/Button';
import { Flower, PaperMenu } from '../components/Decoration';
import { Icon } from '../components/Icon';
import { Actions, Band, Page } from '../components/Page';
import { t, type Text } from '../lib/i18n';

const TIPS: Text[] = [
  'Photograph one page at a time',
  'Fill the screen with the menu',
  'Move away from shiny lights',
];

type Props = { onFiles: (files: File[]) => void; onLeave: (path: string) => void };

// Shown when no dish could be read, with tips for a better picture.
export function Unreadable({ onFiles, onLeave }: Props) {
  return (
    <Page title={t('I can’t read this one')} tone="cream" top="peach">
      <Band tone="peach" next="cream" className="h-84 overflow-hidden">
        <CoverBackButton onClick={() => onLeave('/')} />
        <div className="absolute top-25 left-1/2 -translate-x-1/2">
          <PaperMenu />
        </div>
        <Flower color="cream" className="absolute top-37 left-10" />
        <Flower color="cream" className="absolute top-58 right-10" />
      </Band>
      <div className="px-5 pt-6 pb-4">
        <h1 className="mb-3 script text-title text-green">{t('I can’t read this one')}</h1>
        <p>{t('The words are too small or blurry. This usually helps:')}</p>
        <ul className="mt-4 flex flex-col gap-3">
          {TIPS.map((tip) => (
            <li key={tip} className="flex items-center gap-3">
              <Icon name="check" className="size-6 text-green" />
              {t(tip)}
            </li>
          ))}
        </ul>
      </div>
      {/* A new picture replaces the old one in the same menu */}
      <Actions tone="cream">
        <FileButton look="main" icon="camera" camera onFiles={onFiles}>
          {t('Take another photo')}
        </FileButton>
        <Button onClick={() => onLeave('/type')}>{t('Type a dish instead')}</Button>
      </Actions>
    </Page>
  );
}
