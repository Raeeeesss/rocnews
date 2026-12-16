// Which RocNews release is live. Built once per deploy and served as a static
// file, so the Home Screen app can ask often without costing a server call.
export const dynamic = 'force-static';

export function GET() {
  return Response.json({ version: process.env.NEXT_PUBLIC_APP_VERSION || '' });
}
