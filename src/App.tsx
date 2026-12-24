import { Component, useState, type ReactNode } from 'react';
import { Route, Switch } from 'wouter';
import { Button } from './components/Button';
import { Gone } from './components/Gone';
import { Message } from './components/Message';
import type { Dish } from './data/db';
import { useDish } from './data/hooks';
import { shouldOfferInstall } from './lib/install';
import { Delivery } from './screens/Delivery';
import { DishView } from './screens/DishView';
import { EditDish } from './screens/EditDish';
import { EditMenu } from './screens/EditMenu';
import { Favourites } from './screens/Favourites';
import { Home } from './screens/Home';
import { Install } from './screens/Install';
import { MealForm } from './screens/MealForm';
import { Menus } from './screens/Menus';
import { MenuView } from './screens/MenuView';
import { Note } from './screens/Note';
import { OwnMeal } from './screens/OwnMeal';
import { PickPhoto } from './screens/PickPhoto';
import { Reading } from './screens/Reading';
import { Search } from './screens/Search';
import { Settings } from './screens/Settings';
import { TypeDish } from './screens/TypeDish';

// Loads a dish before showing one of its pages.
function WithDish({ id, children }: { id: string; children: (dish: Dish) => ReactNode }) {
  const dish = useDish(id);
  if (dish === null) return <Gone to="/favourites" />;
  return dish ? children(dish) : null;
}

export function App() {
  const [offerInstall, setOfferInstall] = useState(shouldOfferInstall);
  if (offerInstall && location.pathname === '/')
    return <Install onDone={() => setOfferInstall(false)} />;
  return (
    <SafetyNet>
      <Switch>
        <Route path="/" component={Home} />
        <Route path="/scan/:id">{({ id }) => <Reading key={id} id={id} />}</Route>
        <Route path="/menus" component={Menus} />
        <Route path="/menu/:id">{({ id }) => <MenuView key={id} id={id} />}</Route>
        <Route path="/menu/:id/edit">{({ id }) => <EditMenu key={id} id={id} />}</Route>
        <Route path="/dish/:id">
          {({ id }) => (
            <WithDish key={id} id={id}>
              {(dish) => (dish.own ? <OwnMeal meal={dish} /> : <DishView dish={dish} />)}
            </WithDish>
          )}
        </Route>
        <Route path="/dish/:id/edit">
          {({ id }) => (
            <WithDish key={id} id={id}>
              {(dish) => (dish.own ? <MealForm meal={dish} /> : <EditDish dish={dish} />)}
            </WithDish>
          )}
        </Route>
        <Route path="/dish/:id/photos">
          {({ id }) => (
            <WithDish key={id} id={id}>
              {(dish) => <PickPhoto dish={dish} />}
            </WithDish>
          )}
        </Route>
        <Route path="/dish/:id/note">
          {({ id }) => (
            <WithDish key={id} id={id}>
              {(dish) => <Note dish={dish} />}
            </WithDish>
          )}
        </Route>
        <Route path="/favourites" component={Favourites} />
        <Route path="/search" component={Search} />
        <Route path="/delivery" component={Delivery} />
        <Route path="/type" component={TypeDish} />
        <Route path="/add">
          <MealForm />
        </Route>
        <Route path="/settings" component={Settings} />
        <Route>
          <Gone to="/" />
        </Route>
      </Switch>
    </SafetyNet>
  );
}

// Shows a normal screen instead of an empty page if something unexpected breaks.
class SafetyNet extends Component<{ children: ReactNode }, { broken: boolean }> {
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
