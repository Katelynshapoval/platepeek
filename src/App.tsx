import { useState, type ReactNode } from 'react';
import { Route, Switch } from 'wouter';
import { Gone } from './components/Gone';
import { SafetyNet } from './components/SafetyNet';
import { Toast } from './components/Toast';
import { Viewer } from './components/Viewer';
import type { Dish } from './data/db';
import { useDish } from './data/hooks';
import { useLanguage } from './lib/i18n';
import { shouldOfferInstall } from './lib/install';
import { AddDish } from './screens/AddDish';
import { Delivery } from './screens/Delivery';
import { DishGroups } from './screens/DishGroups';
import { DishView } from './screens/DishView';
import { EditDish } from './screens/EditDish';
import { EditGroup } from './screens/EditGroup';
import { EditMenu } from './screens/EditMenu';
import { EditSet } from './screens/EditSet';
import { Favourites } from './screens/Favourites';
import { Home } from './screens/Home';
import { Install } from './screens/Install';
import { MealForm } from './screens/MealForm';
import { Menus } from './screens/Menus';
import { MenuView } from './screens/MenuView';
import { Note } from './screens/Note';
import { OwnMeal } from './screens/OwnMeal';
import { PickLanguage } from './screens/PickLanguage';
import { PickPhoto } from './screens/PickPhoto';
import { PlacePhotos } from './screens/PlacePhotos';
import { Reading } from './screens/Reading';
import { Search } from './screens/Search';
import { Settings } from './screens/Settings';
import { SetView } from './screens/SetView';
import { TypeDish } from './screens/TypeDish';
import { WebLink } from './screens/WebLink';
import { WebsitePhotos } from './screens/WebsitePhotos';

// Loads a dish before showing one of its pages.
function WithDish({ id, children }: { id: string; children: (dish: Dish) => ReactNode }) {
  const dish = useDish(id);
  if (dish === null) return <Gone to="/favourites" />;
  return dish ? children(dish) : null;
}

// The whole app: which address shows which screen.
export function App() {
  const language = useLanguage();
  const [offerInstall, setOfferInstall] = useState(shouldOfferInstall);
  if (!language) return <PickLanguage />;
  // Only the first screen offers to install, so a shared link to a menu opens directly.
  if (offerInstall && location.pathname === '/')
    return <Install onDone={() => setOfferInstall(false)} />;
  return (
    // Another language draws everything again, so no text stays behind in the old one.
    <SafetyNet key={language}>
      <Switch>
        {/* Scanning and saved menus */}
        <Route path="/" component={Home} />
        <Route path="/scan/:id">{({ id }) => <Reading key={id} id={id} />}</Route>
        <Route path="/menus" component={Menus} />
        <Route path="/menu/:id">{({ id }) => <MenuView key={id} id={id} />}</Route>
        <Route path="/menu/:id/edit">{({ id }) => <EditMenu key={id} id={id} />}</Route>
        <Route path="/menu/:id/add">{({ id }) => <AddDish key={id} id={id} />}</Route>
        <Route path="/menu/:id/place">{({ id }) => <PlacePhotos key={id} id={id} />}</Route>
        <Route path="/menu/:id/website">{({ id }) => <WebsitePhotos key={id} id={id} />}</Route>
        <Route path="/set/:id">{({ id }) => <SetView key={id} id={id} />}</Route>
        <Route path="/set/:id/edit">{({ id }) => <EditSet key={id} id={id} />}</Route>
        {/* One dish. Own meals have their own screens. */}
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
        <Route path="/dish/:id/sections">
          {({ id }) => (
            <WithDish key={id} id={id}>
              {(dish) => <DishGroups dish={dish} />}
            </WithDish>
          )}
        </Route>
        {/* Lists and ways to add something */}
        <Route path="/favourites" component={Favourites} />
        <Route path="/section/new">
          <EditGroup />
        </Route>
        <Route path="/section/:id">{({ id }) => <EditGroup key={id} id={id} />}</Route>
        <Route path="/link" component={WebLink} />
        <Route path="/search" component={Search} />
        <Route path="/delivery" component={Delivery} />
        <Route path="/type" component={TypeDish} />
        <Route path="/add">
          <MealForm />
        </Route>
        <Route path="/settings" component={Settings} />
        <Route>
          {/* Any other address goes to the first screen */}
          <Gone to="/" />
        </Route>
      </Switch>
      <Viewer />
      <Toast />
    </SafetyNet>
  );
}
