import { Component, type ReactNode } from 'react';
import { Button } from './Button';
import { Message } from './Message';
import { t } from '../lib/i18n';

// Shows a normal screen instead of an empty page if something unexpected breaks.
export class SafetyNet extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <Message
        tone="peach"
        art="cover"
        title={t('Something went wrong')}
        actions={
          <Button look="main" onClick={() => location.assign('/')}>
            {t('Open PlatePeek again')}
          </Button>
        }
      >
        <p>{t('Your saved menus are still on this phone.')}</p>
      </Message>
    );
  }
}
