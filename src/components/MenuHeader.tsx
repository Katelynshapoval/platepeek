import { chooseLayout, useLayout } from '../lib/layout';
import { goBack } from '../lib/navigation';
import { EditPill, RoundButton } from './Button';
import { t } from '../lib/i18n';

type Props = {
  title: string;
  back: string;
  // What the edit button changes, for screen readers.
  edit: string;
  onEdit: () => void;
  // An empty menu has nothing to show in another way.
  empty: boolean;
};

// The top of a menu: all buttons in one line, and the name alone below them.
export function MenuHeader({ title, back, edit, onEdit, empty }: Props) {
  const layout = useLayout();
  const other = layout === 'list' ? 'grid' : 'list';
  return (
    <header className="mb-4">
      <div className="-ml-2.5 flex items-center gap-2">
        <RoundButton icon="back" label={t('Back')} plain onClick={() => goBack(back)} />
        <span className="flex-1" />
        {!empty && (
          <RoundButton
            icon={other}
            label={other === 'grid' ? t('As a grid') : t('As a list')}
            onClick={() => chooseLayout(other)}
          />
        )}
        <EditPill label={edit} onClick={onEdit} />
      </div>
      <h1 className="mt-2 text-[2.125rem] leading-[1.1] sign wrap-break-word">{title}</h1>
    </header>
  );
}
