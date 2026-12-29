import ConsentClient from "./ConsentClient";

export default function OAuthAuthorizePage({ searchParams }: { searchParams: { client_id?: string; redirect_uri?: string; scope?: string; state?: string } }) {
  return <ConsentClient clientId={searchParams.client_id ?? ""} redirectUri={searchParams.redirect_uri ?? ""} scope={searchParams.scope ?? "read"} state={searchParams.state ?? ""} />;
}
