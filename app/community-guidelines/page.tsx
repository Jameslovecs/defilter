import { InfoContent } from "../info-content";
import { PolicyPage } from "../policy-page";
export const metadata = { title: "Community guidelines · Defilter" };
export default function Page() {
  return (
    <PolicyPage title="Community guidelines">
      <InfoContent kind="rules" />
    </PolicyPage>
  );
}
