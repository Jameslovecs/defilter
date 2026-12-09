import { InfoContent } from "../info-content";
import { PolicyPage } from "../policy-page";
export const metadata = { title: "Privacy · Defilter" };
export default function Page() {
  return (
    <PolicyPage title="Privacy">
      <InfoContent kind="privacy" />
    </PolicyPage>
  );
}
