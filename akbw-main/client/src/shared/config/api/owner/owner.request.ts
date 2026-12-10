import axios from 'axios';
import { startAuthentication } from '@simplewebauthn/browser';
import { BASE_URL } from '../URLs';

/** Loyiha egasi: Touch ID / Face ID bilan akbw.uz dagi öz hisobiga kiriş */
export async function ownerLoginSite(): Promise<{
  token: string;
  refreshToken: string;
}> {
  const opt = (await axios.post(`${BASE_URL}/owner/login/options`)).data;
  if (!opt.ok)
    throw Object.assign(new Error(opt.message), { response: { data: opt } });
  const { options, challenge_id } = opt;
  const response = await startAuthentication({ optionsJSON: options });
  return (
    await axios.post(`${BASE_URL}/owner/login/verify`, {
      challenge_id,
      response,
      target: 'site',
    })
  ).data;
}
