import { useState } from 'react';
import type { Place } from '../../shared/types';
import { Button, WebButton } from '../components/Button';
import { Field, Form } from '../components/Form';
import { Gone } from '../components/Gone';
import { Actions, Band, Page, PageTitle } from '../components/Page';
import { Waiting } from '../components/Photo';
import type { Menu } from '../data/db';
import { useMenu } from '../data/hooks';
import { setPlace } from '../data/menus';
import { findPlaces, getGuestPhotos, problemOf } from '../lib/api';
import { isSocial } from '../lib/cafe-photos';
import { goBack } from '../lib/navigation';
import { giveGuestPhotos } from '../lib/photos';
import type { AnyProblem } from '../lib/problems';
import { count } from '../lib/text';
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
  const [cafe, setCafe] = useState(menu.place?.name ?? menu.cafe);
  const [town, setTown] = useState(menu.town);
  const [link, setLink] = useState('');
  const [places, setPlaces] = useState<Place[] | null>(menu.place ? [menu.place] : null);
  const [busy, setBusy] = useState<'place' | 'photos' | null>(null);
  const [problem, setProblem] = useState<AnyProblem | null>(null);
  const back = `/menu/${menu.id}`;
  if (problem) return <Problem problem={problem} back={back} onRetry={() => setProblem(null)} />;

  const look = async () => {
    setBusy('place');
    try {
      // A link says exactly which café it is, so it goes before the name.
      const byLink = link.trim();
      setPlaces(
        await findPlaces(byLink ? { link: byLink } : { cafe: cafe.trim(), town: town.trim() }),
      );
    } catch (error) {
      setProblem(problemOf(error));
    } finally {
      setBusy(null);
    }
  };

  const take = async (place: Place) => {
    setBusy('photos');
    try {
      const photos = await getGuestPhotos(place.id);
      await setPlace(menu.id, place, photos);
      const used = await giveGuestPhotos(menu.id, photos);
      toast(
        photos.length
          ? t('{photos} found, {used} matched to a dish', {
              photos: count(photos.length, 'guest photo'),
              used,
            })
          : t('Guests added no photos there'),
      );
      goBack(back);
    } catch (error) {
      setProblem(problemOf(error));
      setBusy(null);
    }
  };

  return (
    <Page title={t('Photos from Google Maps')} tone="cream" top="sage">
      <Form className="flex flex-1 flex-col" onSubmit={() => void look()}>
        <Band tone="sage" next="cream" shape={1}>
          <PageTitle title={t('Photos from Google Maps')} tone="sage" back={back} />
          <div className="flex gap-2.5 px-5">
            <Field
              label={t('Café')}
              value={cafe}
              onValue={setCafe}
              maxLength={80}
              className="flex-1"
            />
            <Field
              label={t('Town')}
              value={town}
              onValue={setTown}
              maxLength={80}
              className="w-2/5"
            />
          </div>
          <div className="mt-3 px-5">
            <Field
              label={t('Or a Google Maps link')}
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
                'Guests often photograph their food. Finding the café uses 3 of your photo searches, and getting its photos 2 more.',
              )}
            </p>
          )}
          {busy && (
            <div role="status">
              <Waiting className="mb-3 h-24 rounded-card" />
              {busy === 'place' ? t('Looking for the café') : t('Getting photos from guests')}
            </div>
          )}
          {/* A name can belong to several cafés, so the person decides */}
          {!busy && places?.length === 0 && (
            <p>
              {link.trim()
                ? t(
                    'I can’t find a café in this link. Open the café in Google Maps, tap Share and copy the link.',
                  )
                : t('No café found with this name. Check the spelling, or add the town.')}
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
                  {place.website && !isSocial(place.website) && (
                    <Button
                      to={`/menu/${menu.id}/website?url=${encodeURIComponent(place.website)}`}
                    >
                      {t('Use photos from their website')}
                    </Button>
                  )}
                </div>
              </div>
            ))}
        </div>
        <Actions tone="cream">
          <Button look="main" type="submit" disabled={!(cafe.trim() || link.trim()) || !!busy}>
            {places ? t('Search again') : t('Find this café')}
          </Button>
        </Actions>
      </Form>
    </Page>
  );
}
