import type { ReactNode } from 'react';
import { Button, FileButton, WebButton } from '../components/Button';
import { Message } from '../components/Message';
import type { AnyProblem } from '../lib/problems';
import { googleImages } from '../lib/text';

type Props = {
  problem: AnyProblem;
  back: string;
  onRetry?: () => void;
  // Only for photo searches: the dish, and what to do with an own photo.
  dish?: string;
  onOwnPhoto?: (files: File[]) => void;
};

// Explains why something is not possible right now, and what to do instead.
export function Problem({ problem, back, onRetry, dish, onOwnPhoto }: Props) {
  const retry = (main = true): ReactNode =>
    onRetry && (
      <Button look={main ? 'main' : 'soft'} onClick={onRetry}>
        Try again
      </Button>
    );

  switch (problem) {
    // No internet connection.
    case 'offline':
      return (
        <Message
          tone="sage"
          art="cup"
          title="No internet"
          back={back}
          actions={
            <>
              {retry()}
              <Button to="/menus">Open my menus</Button>
            </>
          }
        >
          <p>
            Scanning and finding photos need a connection. Your saved menus and favourites still
            work.
          </p>
        </Message>
      );
    // The money on OpenRouter is used up.
    case 'credit':
      return (
        <Message
          tone="peach"
          art="crumbs"
          title="AI credit is used up"
          back={back}
          actions={
            <>
              <Button look="main" to="/type">
                Type a dish
              </Button>
              <Button to="/settings">See AI cost</Button>
            </>
          }
        >
          <p>
            New menus can’t be read until you add credit on OpenRouter. Everything you saved still
            works, and so does Type a dish.
          </p>
        </Message>
      );
    // The daily limit of the AI key is reached.
    case 'limit':
      return (
        <Message
          tone="sage"
          art="done"
          title="Enough for today"
          back={back}
          actions={
            <>
              <Button look="main" to="/menus">
                Open my menus
              </Button>
              <Button to="/type">Type a dish</Button>
            </>
          }
        >
          <p>
            You’ve reached today’s scanning limit. It protects your AI credit and starts again
            tomorrow. Saved menus still work.
          </p>
        </Message>
      );
    // All photo services are out of free searches.
    case 'searches':
      return (
        <Message
          tone="peach"
          art="cover"
          title="No photo searches left"
          back={back}
          actions={
            <>
              {dish && (
                <WebButton look="main" href={googleImages(dish)}>
                  Search on Google
                </WebButton>
              )}
              {onOwnPhoto && (
                <FileButton icon="camera" onFiles={onOwnPhoto}>
                  Use my own photo
                </FileButton>
              )}
            </>
          }
        >
          <p>
            The free ones are used up for now. Until they’re back, look the dish up on Google
            {onOwnPhoto && ' or add your own photo'}.
          </p>
        </Message>
      );
    // The phone has no room left.
    case 'full':
      return (
        <Message
          tone="peach"
          art="stack"
          title="Your phone is almost full"
          back={back}
          actions={
            <>
              <Button look="main" to="/menus">
                Choose a menu to delete
              </Button>
              {retry(false)}
            </>
          }
        >
          <p>
            There’s no room to save this. Delete a menu you don’t need, or free up space on your
            phone.
          </p>
        </Message>
      );
    // The private link is missing, wrong or was withdrawn.
    case 'no-access':
      return (
        <Message
          tone="sage"
          art="phone"
          title="This phone needs your link"
          back={back}
          actions={
            <>
              <Button look="main" to="/settings">
                Paste my link
              </Button>
              <Button to="/menus">Open my menus</Button>
            </>
          }
        >
          <p>
            Scanning and finding photos only work with your private link. Open it on this phone, or
            paste it in Settings.
          </p>
        </Message>
      );
    // The chosen file is not a picture that can be used.
    case 'picture':
    case 'bad-file':
      return (
        <Message
          tone="peach"
          art="cover"
          title="That picture didn’t open"
          back={back}
          actions={retry()}
        >
          <p>PlatePeek can use JPEG, PNG and WebP pictures. A screenshot of it always works.</p>
        </Message>
      );
    // A key is missing or refused, which only the owner can fix.
    case 'setup':
      return (
        <Message tone="peach" art="cover" title="A key is missing" back={back} actions={retry()}>
          <p>The server has no working key for this yet. Add it in the server’s settings.</p>
        </Message>
      );
    // Everything else, for example a server that does not answer.
    default:
      return (
        <Message
          tone="peach"
          art="cover"
          title="That didn’t work"
          back={back}
          actions={
            <>
              {retry()}
              <Button to="/menus">Open my menus</Button>
            </>
          }
        >
          <p>The server isn’t answering right now. Everything you saved is still there.</p>
        </Message>
      );
  }
}
