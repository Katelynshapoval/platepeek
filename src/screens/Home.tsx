import hero from '../assets/hero.jpg';
import { Button, FileButton, RoundButton } from '../components/Button';
import { Flower, Wave } from '../components/Decoration';
import { BottomMenu, Page, SideBySide } from '../components/Page';
import { go } from '../lib/navigation';
import { useNewMenu } from '../lib/use-new-menu';
import { Problem } from './Problem';

export function Home() {
  const { start, busy, problem, clear } = useNewMenu();
  if (problem) return <Problem problem={problem} back="/" onRetry={clear} />;
  return (
    <Page title="PlatePeek" tone="cream">
      <div className="relative min-h-44 flex-1">
        <img
          src={hero}
          alt="Yoghurt with peach, strawberries and banana"
          className="absolute inset-0 size-full object-cover"
        />
        <RoundButton
          icon="settings"
          label="Settings"
          plain
          className="absolute top-4 right-3.5 bg-cream"
          onClick={() => go('/settings')}
        />
        <Wave tone="cream" />
        <Flower color="peach" className="absolute -bottom-0.5 left-6" />
        <Flower color="peach" className="absolute right-10 bottom-6 size-9" />
      </div>
      <div className="relative flex flex-col gap-2.5 px-5 pt-5 pb-4">
        <Flower color="sage" className="absolute top-5 right-6 size-6" />
        <h1 className="mb-2.5 script text-hero text-green">
          See it before
          <br />
          you order it
        </h1>
        <FileButton look="main" icon="camera" camera disabled={busy} onFiles={start}>
          {busy ? 'Opening your picture' : 'Photograph a menu'}
        </FileButton>
        <SideBySide>
          <FileButton several disabled={busy} onFiles={start}>
            Upload
          </FileButton>
          <Button to="/type">Type a dish</Button>
        </SideBySide>
        <SideBySide>
          <Button to="/delivery">Uber Eats or Glovo</Button>
          <Button to="/add">Add a meal</Button>
        </SideBySide>
      </div>
      <BottomMenu current="/" />
    </Page>
  );
}
