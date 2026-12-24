import type { ReactNode } from 'react';
import { goBack } from '../lib/navigation';
import { Art, type ArtName } from './Art';
import { RoundButton } from './Button';
import { PaperMenu } from './Decoration';
import { Actions, Band, BottomMenu, Page, type Tab } from './Page';
import type { Tone } from './tones';

type Props = {
  tone: Tone;
  art: ArtName | 'menu';
  title: string;
  children: ReactNode;
  actions: ReactNode;
  back?: string;
  tab?: Tab;
};

// A full screen with a drawing, for empty pages and for anything that is not possible right now.
export function Message({ tone, art, title, children, actions, back, tab }: Props) {
  return (
    <Page title={title} tone="cream" top={tone}>
      <Band tone={tone} next="cream" className={tab ? 'pt-6' : 'pt-14'}>
        {back && (
          <RoundButton
            icon="back"
            label="Back"
            plain
            className="absolute top-4 left-3.5 bg-cream"
            onClick={() => goBack(back)}
          />
        )}
        {art === 'menu' ? (
          <div className="flex h-[250px] items-center justify-center">
            <PaperMenu />
          </div>
        ) : (
          <Art name={art} />
        )}
      </Band>
      <div className="px-5 pt-5 pb-4">
        <h1 className="mb-3 script text-title wrap-break-word text-green">{title}</h1>
        {children}
      </div>
      <Actions tone="cream" aboveMenu={!!tab}>
        {actions}
      </Actions>
      {tab && <BottomMenu current={tab} />}
    </Page>
  );
}
