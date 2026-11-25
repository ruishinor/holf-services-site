import type { APIRoute } from 'astro';
import tools from '../../../content/powershell-tools.json';
import { bundles, toolkitArtifact } from '../../../lib/powershell-kit.mjs';
export function getStaticPaths() {
  return [...bundles.map(b => b.id + '.zip'), ...tools.map(t => t.id + '.source.txt'), 'SHA256SUMS.txt'].map(artifact => ({params:{artifact}}));
}
export const GET: APIRoute = ({params}) => {
  const {bytes,type} = toolkitArtifact(params.artifact ?? '');
  return new Response(Uint8Array.from(bytes),{headers:{'Content-Type':type}});
};
