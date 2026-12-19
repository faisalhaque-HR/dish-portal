// Office/location choices. Set NEXT_PUBLIC_OFFICE_LOCATIONS (comma separated) in your environment.
// It is read at build time, so redeploy after changing it.
export const LOCATIONS = (process.env.NEXT_PUBLIC_OFFICE_LOCATIONS || 'Head Office,Branch Office')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
