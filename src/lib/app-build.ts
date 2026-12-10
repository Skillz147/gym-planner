/** Build id baked into the client at deploy time. */
export function clientBuildId(): string {
  return process.env.NEXT_PUBLIC_APP_BUILD_ID || "dev";
}

/** Server/runtime build id for the current Vercel deployment. */
export function serverBuildId(): string {
  return (
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.VERCEL_DEPLOYMENT_ID ||
    process.env.NEXT_PUBLIC_APP_BUILD_ID ||
    "dev"
  );
}
