import { useEffect, useState } from 'react';

// Gives a picture an address to show it with. The address only lives as long as it is on the screen.
export function usePictureAddress(picture: Blob | null) {
  const [address, setAddress] = useState('');
  useEffect(() => {
    if (!picture) return;
    const url = URL.createObjectURL(picture);
    setAddress(url);
    return () => URL.revokeObjectURL(url);
  }, [picture]);
  return address;
}
