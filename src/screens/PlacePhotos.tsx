import { useEffect, useRef, useState } from 'react';
import type { Place } from '../../shared/types';
import { Button, WebButton } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Gone } from '../components/Gone';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { Waiting } from '../components/Photo';
import { db, type Menu } from '../data/db';
import { useMenu } from '../data/hooks';
import { problemOf } from '../lib/api';
import {
  foundText,
  isMapsLink,
  isSocial,
  linkIn,
  searchPlaces,
  takePlacePhotos,
  type Step,
} from '../lib/cafe-photos';
import { goBack } from '../lib/navigation';
import type { AnyProblem } from '../lib/problems';
import { toast } from '../lib/toast';
import { Problem } from './Problem';
import { t } from '../lib/i18n';

export function PlacePhotos({ id }: { id: string }) {
  const menu = useMenu(id);
  if (menu === null) return <Gone to="/menus" />;
  return menu ? <PlaceSearch menu={menu} /> : null;
}

// Finds the café on Google Maps and takes over the photos of its guests.
function PlaceSearch({ menu }: { menu: Menu }) {
  // The link from before is filled in, so nobody has to look for it again.
  const [link, setLink] = useState(isMapsLink(menu.cafeLink ?? '') ? menu.cafeLink! : '');
  const [places, setPlaces] = useState<Place[] | null>(menu.place ? [menu.place] : null);
  const [busy, setBusy] = useState<'place' | Step | null>(null);
  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => void (here.current = false);
  }, []);
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const back = `/menu/${menu.id}`;
  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  const take = async (place: Place) => {
    setPlaces([place]);
    try {
      const address = linkIn(link);
      if (address && isMapsLink(address)) await db.menus.update(menu.id, { cafeLink: address });
      const result = await takePlacePhotos(menu.id, place, { fresh: true, onStep: setBusy });
      toast(foundText(result) || t('No photos of these dishes there'));
      // This can take a while, and the person may be somewhere else by now.
      if (here.current) goBack(back);
    } catch (error) {
      setProblem(problemOf(error));
      setBusy(null);
    }
  };

  const look = async () => {
    setBusy('place');
    try {
      const found = await searchPlaces(menu.id, link.trim());
      // Most links lead to exactly one café, so there is nothing to ask.
      if (found.length === 1) return void take(found[0]!);
      setPlaces(found);
    } catch (error) {
      setProblem(problemOf(error));
    }
    setBusy(null);
  };

  return (
    <Page title={t('Photos from Google Maps')} tone="cream" top="sage">
      <Form className="flex flex-1 flex-col" onSubmit={() => void look()}>
        <Band tone="sage" next="cream" shape={1}>
          <PageTitle title={t('Photos from Google Maps')} tone="sage" back={back} />
          <div className="px-5">
            <Field
              label={t('Google Maps link')}
              placeholder="maps.app.goo.gl/…"
              hint={t('In Google Maps, open the café, tap Share and copy the link.')}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              maxLength={4000}
              value={link}
              onValue={setLink}
            />
          </div>
        </Band>
        <div className="flex flex-col gap-3 px-5 pt-4 pb-4">
          {!places && !busy && (
            <p>
              {t(
                'I look on their website first, and then at the reviews on Google and their photos. This uses up to 4 of your searches, or 8 once SerpApi runs out.',
              )}
            </p>
          )}
          {busy && (
            <div role="status">
              <Waiting className="mb-3 h-24 rounded-card" />
              {places?.[0] && <p className="font-extrabold">{places[0].name}</p>}
              {busy === 'place' && t('Looking for the café')}
              {busy === 'website' && t('Looking on their website')}
              {busy === 'reviews' && t('Reading the reviews on Google')}
              {busy === 'guests' && t('Matching photos and reviews with the dishes')}
            </div>
          )}
          {/* Some links only hold a name that several cafés share, so the person decides */}
          {!busy && places?.length === 0 && (
            <p>
              {t(
                'I can’t find a café in this link. Open the café in Google Maps, tap Share and copy the link.',
              )}
            </p>
          )}
          {!busy &&
            places?.map((place) => (
              <div key={place.id} className="flex flex-col gap-3 rounded-card bg-milk p-3.5">
                <div>
                  <h2 className="font-extrabold wrap-break-word">{place.name}</h2>
                  <p className="wrap-break-word">{place.address}</p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <Button onClick={() => void take(place)}>
                    {menu.place?.id === place.id ? t('Get newer photos') : t('Yes, this one')}
                  </Button>
                  {place.website && isSocial(place.website) && (
                    <WebButton icon="link" href={place.website}>
                      {t('Their page')}
                    </WebButton>
                  )}
                </div>
              </div>
            ))}
        </div>
        <Actions tone="cream">
          <Button look="main" type="submit" disabled={!link.trim() || !!busy}>
            {t('Find this café')}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
