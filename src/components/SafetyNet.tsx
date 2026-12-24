import { Component, type ReactNode } from 'react';
import { Button } from './Button';
import { Message } from './Message';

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
        title="Something went wrong"
        actions={
          <Button look="main" onClick={() => location.assign('/')}>
            Open PlatePeek again
          </Button>
        }
      >
        <p>Your saved menus are still on this phone.</p>
      </Message>
    );
  }
}
