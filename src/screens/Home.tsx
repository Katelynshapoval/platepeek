import { BreakfastArt } from '../components/BreakfastArt';
import { Button, FileButton, RoundButton } from '../components/Button';
import { Flower, Wave } from '../components/Decoration';
import { BottomMenu, Page, SideBySide } from '../components/Page';
import { Switch } from '../components/Form';
import { chooseWantsPhotos, useWantsPhotos } from '../lib/photo-choice';
import { go } from '../lib/navigation';
import { useNewMenu } from '../lib/use-new-menu';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

// The first screen: scan a menu, or add something in another way.
export function Home() {
  const { start, busy, problem, clear } = useNewMenu();
  const photos = useWantsPhotos();
  if (problem) return <Problem problem={problem} back="/" onRetry={clear} />;
  return (
    <Page title="PlatePeek" tone="cream">
      {/* The drawing takes the space that is left, so all buttons fit on a small phone */}
      <div className="relative min-h-60 flex-1 bg-sage">
        <BreakfastArt className="absolute inset-x-0 top-5 bottom-9 mx-auto h-[calc(100%-3.5rem)] w-full" />
        <RoundButton
          icon="settings"
          label={t('Settings')}
          plain
          className="absolute top-4 right-3.5 bg-cream"
          onClick={() => go('/settings')}
        />
        <Wave tone="cream" />
        <Flower color="peach" className="absolute -bottom-0.5 left-6" />
      </div>
      <div className="relative flex flex-col gap-2.5 px-5 pt-5 pb-4">
        <Flower color="sage" className="absolute top-5 right-6 size-6" />
        <h1 className="mb-2.5 script text-hero text-green">
          {t('See it before')}
          <br />
          {t('you order it')}
        </h1>
        {/* The main button opens the camera, and Upload opens the gallery */}
        <FileButton look="main" icon="camera" camera disabled={busy} onFiles={start}>
          {busy ? t('Opening your picture') : t('Photograph a menu')}
        </FileButton>
        <SideBySide>
          <FileButton several disabled={busy} onFiles={start}>
            {t('Upload')}
          </FileButton>
          <Button to="/link">{t('Website link')}</Button>
        </SideBySide>
        <SideBySide>
          <Button to="/type">{t('Type a dish')}</Button>
          <Button to="/add">{t('Add a meal')}</Button>
        </SideBySide>
        <SideBySide>
          <Button to="/delivery">{t('Uber Eats or Glovo')}</Button>
        </SideBySide>
        {/* Without photos a menu is only text, and uses no photo searches */}
        <Switch label={t('Suggest photos of dishes')} on={photos} onChange={chooseWantsPhotos} />
      </div>
      <BottomMenu current="/" />
    </Page>
  );
}
