import { cert, getApps, initializeApp, type ServiceAccount } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import firebaseConfig from '../../firebase-applet-config.json';

if (!getApps().length) {
  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  let initializedWithCert = false;

  if (rawServiceAccount && rawServiceAccount.startsWith('{')) {
    try {
      const parsed = JSON.parse(rawServiceAccount) as Record<string, unknown>;
      const hasRequiredFields =
        typeof (parsed.private_key ?? parsed.privateKey) === 'string' &&
        typeof (parsed.client_email ?? parsed.clientEmail) === 'string';

      if (hasRequiredFields) {
        initializeApp({
          credential: cert(parsed as ServiceAccount),
          projectId: firebaseConfig.projectId,
        });
        initializedWithCert = true;
      } else {
        console.warn('FIREBASE_SERVICE_ACCOUNT_JSON is missing service account fields; falling back to projectId only.');
      }
    } catch {
      console.warn('Ignoring invalid FIREBASE_SERVICE_ACCOUNT_JSON; falling back to projectId only.');
    }
  } else if (rawServiceAccount) {
    console.warn('Ignoring non-JSON FIREBASE_SERVICE_ACCOUNT_JSON; falling back to projectId only.');
  }

  if (!initializedWithCert) {
    initializeApp({
      projectId: firebaseConfig.projectId,
    });
  }
}

export const adminAuth = getAuth();
