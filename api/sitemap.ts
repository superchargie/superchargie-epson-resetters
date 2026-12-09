import fs from 'fs';
import path from 'path';
import {
  buildSitemapXml,
  fetchLiveFirestoreExtraModels,
} from '../src/lib/sitemapGenerator';

interface VercelReq {
  method?: string;
}

interface VercelRes {
  setHeader: (name: string, value: string) => void;
  status: (code: number) => VercelRes;
  send: (body: string) => void;
}

function readFirebaseConfig(): { projectId?: string; firestoreDatabaseId?: string } {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return {};
    return JSON.parse(fs.readFileSync(configPath, 'utf8')) as {
      projectId?: string;
      firestoreDatabaseId?: string;
    };
  } catch {
    return {};
  }
}

export default async function handler(_req: VercelReq, res: VercelRes) {
  const fbConfig = readFirebaseConfig();
  const extraModels = await fetchLiveFirestoreExtraModels(fbConfig);
  const xml = buildSitemapXml(extraModels);

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).send(xml);
}
