import axios from 'axios';
import { startAuthentication } from '@simplewebauthn/browser';
import { BASE_URL } from '@/shared/config/api/URLs';

/** Loyiha egasi (Touch ID) — HST ga istalgan brend sifatida kiriş */
const OWNER_KEY = 'akbw-owner-token';

export interface OwnerBrand {
  id: number;
  name: string;
  logo: string | null;
  legal_type: string | null;
}

/** Touch ID → ega tokeni (sessiya davomida) va faol brendlar röyxati */
export async function ownerTouchId(): Promise<OwnerBrand[]> {
  const opt = (await axios.post(`${BASE_URL}/owner/login/options`)).data;
  if (!opt.ok)
    throw Object.assign(new Error(opt.message), { response: { data: opt } });
  const { options, challenge_id } = opt;
  const response = await startAuthentication({ optionsJSON: options });
  const d = (
    await axios.post(`${BASE_URL}/owner/login/verify`, {
      challenge_id,
      response,
      target: 'factory',
    })
  ).data;
  sessionStorage.setItem(OWNER_KEY, d.owner_token);
  return d.factories;
}

/** Ega tokeni bilan tanlangan brend kabinetiga token */
export async function ownerEnterFactory(factoryId: number) {
  const owner = sessionStorage.getItem(OWNER_KEY);
  if (!owner) throw new Error('OWNER_SESSION');
  return (
    await axios.post(
      `${BASE_URL}/owner/factory-token`,
      { factory_id: factoryId },
      { headers: { Authorization: `Bearer ${owner}` } },
    )
  ).data as { token: string; factory: any };
}

export const hasOwnerSession = () =>
  typeof window !== 'undefined' && !!sessionStorage.getItem(OWNER_KEY);
export const endOwnerSession = () => sessionStorage.removeItem(OWNER_KEY);
